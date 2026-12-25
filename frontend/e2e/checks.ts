import { AxeBuilder } from '@axe-core/webdriverjs';
import { expect, type Page, platform } from './fixtures';

/** What `readText` finds out about the text on a screen. */
interface TextReport {
    /** Every font size in use, in pixels, smallest first. */
    sizes: number[];
    /** The share of text nodes set in capitals, from 0 to 1. */
    uppercase: number;
    /** Text below WCAG's contrast minimum, with its ratio. */
    faint: string[];
}

/** WCAG 2.1 AA and every level below it. */
const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/** Signs in through the real redirect handshake and lands on the dashboard. */
export async function signIn(page: Page): Promise<void> {
    await page.goto('/');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('main')).toBeVisible({ timeout: 20_000 });
}

/** Opens the preferences dialog, which a phone keeps in the account menu. */
export async function openPreferences(page: Page): Promise<void> {
    if (platform === 'mobile') {
        await page.getByRole('button', { name: 'Account' }).click();
        await page.getByRole('menuitem', { name: 'User preferences' }).click();
    } else {
        await page.getByRole('button', { name: 'User preferences' }).click();
    }
}

/** Starts a simulation of the first session offered, from the console. */
export async function startSimulation(page: Page): Promise<void> {
    await page.getByLabel('Session').click();
    await page.getByRole('option').first().click();
    await page.getByRole('button', { name: 'Start simulation' }).click();
}

/**
 * What axe finds against WCAG 2.1 AA, rule and elements, so a failure names
 * them. Axe runs in the page itself (legacy mode): the app has no frames, so it
 * needs no window of its own to put their results together.
 */
export async function accessibilityViolations(page: Page): Promise<string[]> {
    const { violations } = await new AxeBuilder(page.driver)
        .withTags(WCAG_AA)
        .setLegacyMode(true)
        .analyze();
    return violations.map(
        (found) => `${found.id}: ${found.nodes.map((node) => node.target.join(' ')).join(', ')}`,
    );
}

/**
 * Reads every piece of text on screen, as Chrome has laid it out: its size, its
 * case and its contrast.
 *
 * Contrast is worked out here as well as by axe, which passes over text it
 * cannot be sure of (text near an overlapping element, or in an SVG) without
 * failing. Each text colour is laid over the backgrounds its ancestors paint,
 * down to the page, and in an SVG over the bar it is written on. Text in a disabled control is exempt, as it is in WCAG.
 */
export async function readText(page: Page): Promise<TextReport> {
    return page.evaluate<TextReport>(String.raw`
        const context = document.createElement("canvas").getContext("2d");
        const parse = (css) => {
            context.fillStyle = "#000";
            context.fillStyle = css;
            const value = context.fillStyle;
            if (value.startsWith("#")) {
                return [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)).concat(1);
            }
            const [r, g, b, a = 1] = value.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number);
            return value.startsWith("color(") ? [r * 255, g * 255, b * 255, a] : [r, g, b, a];
        };
        const over = (top, base) => {
            const mix = (i) => top[i] * top[3] + base[i] * (1 - top[3]);
            return [mix(0), mix(1), mix(2), 1];
        };
        const luminance = (colour) => {
            const [r, g, b] = colour.slice(0, 3).map((channel) => {
                const c = channel / 255;
                return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const ratio = (a, b) => {
            const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
            return (light + 0.05) / (dark + 0.05);
        };

        const sizes = new Set();
        const faint = [];
        let count = 0;
        let capitals = 0;

        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const text = node.textContent.trim();
            const element = node.parentElement;
            if (!text || element.closest("script, style, noscript, title")) continue;
            if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            const box = range.getBoundingClientRect();
            const holder = element.getBoundingClientRect();
            if (box.width <= 1 || box.height <= 1 || holder.width <= 1 || holder.height <= 1) continue;

            const style = getComputedStyle(element);
            const size = parseFloat(style.fontSize);
            sizes.add(Math.round(size * 10) / 10);
            count += 1;
            const shouted = text.length > 2 && /[a-z]/i.test(text) && text === text.toUpperCase();
            if (style.textTransform === "uppercase" || shouted) capitals += 1;

            if (element.closest(":disabled, [aria-disabled=true]")) continue;

            // What the text lies on, and how much every ancestor fades it.
            const layers = [];
            let opacity = 1;
            // In an SVG, text written on a bar comes right after it.
            const bar = element instanceof SVGElement ? element.previousElementSibling : null;
            if (bar instanceof SVGRectElement) layers.push(parse(getComputedStyle(bar).fill));
            for (let at = element; at; at = at.parentElement) {
                const painted = getComputedStyle(at);
                opacity *= Number(painted.opacity);
                const colour = parse(painted.backgroundColor);
                if (colour[3] > 0) layers.push(colour);
                if (colour[3] === 1) break;
            }
            const ground = layers.reduceRight((base, layer) => over(layer, base), [0, 0, 0, 1]);

            // A gradient cut to the shape of the letters is judged at each stop.
            const clipped = [...(function* () {
                for (let at = element; at; at = at.parentElement) yield at;
            })()].find((at) => getComputedStyle(at).webkitBackgroundClip === "text");
            const inks = clipped
                ? getComputedStyle(clipped).backgroundImage.match(/(?:rgba?|color)\([^)]*\)/g)
                : [element instanceof SVGElement ? style.fill : style.webkitTextFillColor];

            const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
            const least = Math.min(...inks.map((ink) => {
                const [r, g, b, a] = parse(ink);
                return ratio(over([r, g, b, a * opacity], ground), ground);
            }));
            if (least < (large ? 3 : 4.5)) faint.push(text.slice(0, 40) + ": " + least.toFixed(2));
        }
        return {
            sizes: [...sizes].sort((a, b) => a - b),
            uppercase: count ? capitals / count : 0,
            faint: [...new Set(faint)],
        };
    `);
}
