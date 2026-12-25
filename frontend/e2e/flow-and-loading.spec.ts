import { describe } from 'vitest';
import { openPreferences, signIn, startSimulation } from './checks';
import { expect, type Locator, type Page, platform, test } from './fixtures';
import { type Held, holdCookie } from './stand-ins/hold';
import type { Driver as ChromeDriver } from 'selenium-webdriver/chrome';

/**
 * What stands on a screen while its data comes, how the data takes its place,
 * and what moves in between.
 *
 * Sizes are read from the browser, with the stand-ins' answers held back long
 * enough to measure what is shown before them.
 */

/** Long enough to measure a placeholder in, on a slow runner too. */
const HELD_MS = 3_000;

/** A session with a full grid of twenty and their pit stops (e2e/stand-ins/api.ts). */
const FULL_GRID = '/historical?session=8801';

const devTools = (page: Page, command: string, parameters: object) =>
    (page.driver as ChromeDriver).sendDevToolsCommand(command, parameters);

const reduceMotion = (page: Page) =>
    devTools(page, 'Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });

/** Opens `path` signed in, with what the stand-ins hold back held. */
async function openHeld(page: Page, path: string, what: Held, ms = HELD_MS): Promise<void> {
    await page.goto(path);
    await page.evaluate(`document.cookie = '${holdCookie(what)}=${ms}'`);
    await page.getByRole('button', { name: 'Sign in' }).click();
}

/** The text in <main>, what only a screen reader is given included. */
const mainText = (page: Page) =>
    page.evaluate<string>(
        'return document.querySelector("main") ? document.querySelector("main").textContent : ""',
    );

/** Every panel of the page, as `width × height`, in page order. */
const panels = (page: Page) =>
    page.evaluate<string[]>(String.raw`
        return [...document.querySelectorAll('main .MuiPaper-root')].map((panel) => {
            const { width, height } = panel.getBoundingClientRect();
            return Math.round(width) + ' × ' + Math.round(height);
        });
    `);

/** The panels while `loading` is said, and again once `loaded` is on the screen instead. */
async function beforeAndAfter(
    page: Page,
    loading: string,
    loaded: Locator,
): Promise<[string[], string[]]> {
    await expect.poll(() => mainText(page), { timeout: 20_000 }).toContain(loading);
    await page.still();
    const before = await panels(page);
    // Still the placeholder's: the data did not come while it was measured.
    expect(await mainText(page)).toContain(loading);

    await expect(loaded).toBeVisible({ timeout: 20_000 });
    expect(await mainText(page)).not.toContain(loading);
    await page.still();
    return [before, await panels(page)];
}

describe('placeholders', () => {
    test('keep the lap chart’s size until its data comes', async ({ page }) => {
        await openHeld(page, FULL_GRID, 'api');
        const [before, after] = await beforeAndAfter(
            page,
            'Loading lap times',
            page.getByText('View lap times as a table'),
        );
        expect(before).toHaveLength(1);
        expect(after).toEqual(before);
    });

    test('keep the comparison’s size until its data comes', async ({ page }) => {
        await openHeld(page, '/versus', 'api');
        const [before, after] = await beforeAndAfter(
            page,
            'Loading the comparison',
            page.getByText(/^Career figures/),
        );
        expect(before).toHaveLength(4);
        expect(after).toEqual(before);
    });

    test('keep the driver field’s size on the console', async ({ page }) => {
        await openHeld(page, '/dashboard', 'api');
        const [before, after] = await beforeAndAfter(
            page,
            'Loading drivers',
            page.getByLabel('Driver'),
        );
        expect(after).toEqual(before);
    });

    test('keep the console’s panels where they are until the first packet', async ({ page }) => {
        await openHeld(page, '/dashboard', 'feed', 12_000);
        await expect(page.getByRole('main')).toBeVisible({ timeout: 20_000 });
        await startSimulation(page);
        // Once the setup has left the circuit's place.
        await expect.poll(() => mainText(page)).toContain('Loading the circuit');
        const [before, after] = await beforeAndAfter(
            page,
            'Waiting for data from VER',
            page.getByText('km/h'),
        );
        expect(after).toEqual(before);
    });
});

describe('the intro', () => {
    /** Notes, on the page's own clock, when the intro comes on and when it has gone. */
    const watchIntro = (page: Page) =>
        devTools(page, 'Page.addScriptToEvaluateOnNewDocument', {
            source: String.raw`
                window.__intro = {};
                new MutationObserver(() => {
                    const on = document.querySelector('[aria-label="Loading F1 Visualizer"]');
                    if (on) window.__intro.from ??= performance.now();
                    else if (window.__intro.from) window.__intro.to ??= performance.now();
                }).observe(document, { subtree: true, childList: true, attributes: true });
            `,
        });
    const intro = (page: Page) =>
        page.evaluate<{ from?: number; to?: number }>('return window.__intro');

    test('gives way within 1.5 seconds, ready or not, and plays once', async ({ page }) => {
        await watchIntro(page);
        await openHeld(page, '/dashboard', 'api', 6_000);
        await expect
            .poll(async () => (await intro(page)).to ?? 0, { timeout: 20_000 })
            .toBeGreaterThan(0);
        const { from = 0, to = 0 } = await intro(page);
        // A few frames over for a runner that is busy starting the app.
        expect(to - from).toBeLessThan(1_500 + 250);

        // Signed in again on the same device, without having skipped it.
        await page.evaluate(`document.cookie = '${holdCookie('api')}=0'`);
        await signIn(page);
        await expect(page.getByRole('heading', { name: /race engineer/i })).toBeVisible();
        expect((await intro(page)).from).toBeUndefined();
    });
});

describe('motion', () => {
    /** The page's endless animations, by the element each is on. */
    const endless = (page: Page) =>
        page.evaluate<string[]>(String.raw`
            return document.getAnimations()
                .filter((each) => each.effect.getComputedTiming().iterations === Infinity)
                .map((each) => each.effect.target.outerHTML.slice(0, 120));
        `);

    test('runs no endless animation while a page loads, or after', async ({ page }) => {
        await openHeld(page, FULL_GRID, 'api');
        await expect.poll(() => mainText(page), { timeout: 20_000 }).toContain('Loading lap times');
        // The intro's own two end with it, and the placeholder is still there then.
        await expect.poll(() => endless(page), { timeout: 3_000 }).toEqual([]);
        expect(await mainText(page)).toContain('Loading lap times');

        await expect(page.getByRole('heading', { name: /^lap times/i })).toBeVisible({
            timeout: 20_000,
        });
        expect(await endless(page)).toEqual([]);
    });

    test('brings every popup in the same way', async ({ page }) => {
        await signIn(page);
        const entrance = (surface: string) =>
            page
                .locator(surface)
                .evaluate<string>(
                    'const s = getComputedStyle(arguments[0]); return s.animationName + " " + s.animationDuration',
                );

        await page.getByLabel('Session').click();
        const list = await entrance('.MuiAutocomplete-paper');
        expect(list).toMatch(/^f1v-popup-in 0\.15s$/);
        await page.getByRole('option').first().click();

        await openPreferences(page);
        expect(await entrance('.MuiDialog-paper')).toBe(list);
    });

    /**
     * Presses the element `selector` names and lists, for the next half second,
     * every property an animation moves or resizes something by. `watched`, an
     * element whose height counts as well: framer writes that frame by frame,
     * where the browser does not see an animation.
     */
    const movedBy = (page: Page, selector: string, watched = 'body') =>
        page.driver.executeAsyncScript<string[]>(
            String.raw`
                const [selector, watched, done] = arguments;
                const MOVES = /^(transform|translate|scale|rotate|height|width|top|left|margin)/;
                const moved = new Set();
                const heights = new Set();
                const started = performance.now();
                const target = document.querySelector(selector);
                target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
                target.click();
                const look = () => {
                    for (const each of document.getAnimations()) {
                        // React's own, on the empty box that holds the snapshots.
                        if (each.effect.pseudoElement === '::view-transition') continue;
                        for (const frame of each.effect.getKeyframes()) {
                            for (const [name, value] of Object.entries(frame)) {
                                if (MOVES.test(name) && value !== 'none') moved.add(name);
                            }
                        }
                    }
                    const seen = document.querySelector(watched);
                    if (seen) heights.add(Math.round(seen.getBoundingClientRect().height));
                    if (performance.now() - started < 500) return requestAnimationFrame(look);
                    if (heights.size > 2) moved.add(watched + ' unfolds');
                    done([...moved]);
                };
                requestAnimationFrame(look);
            `,
            selector,
            watched,
        );

    /**
     * Once what a navigation set off has ended. The page change is asked after by
     * name: in its first moments it has no animation to count yet.
     */
    const settled = (page: Page) =>
        expect
            .poll(() =>
                page.evaluate<boolean>(
                    'return !document.activeViewTransition && document.getAnimations().length === 0',
                ),
            )
            .toBe(true);

    const OPEN_LIST = '[aria-label="Open"]';
    // On a phone the preferences are the first thing in the account menu.
    const OPEN_SETTINGS =
        platform === 'mobile'
            ? ['button[aria-label="Account"]', '[role="menuitem"]']
            : ['button[aria-label="User preferences"]'];
    const CHANGE_SESSION = 'main header button[aria-expanded]';
    const SETUP = '[data-testid="setup-fold"]';

    test('moves things only where the reader has not asked it not to', async ({ page }) => {
        await signIn(page);
        await startSimulation(page);
        await expect(page.getByText('km/h')).toBeVisible({ timeout: 20_000 });

        // So the watch is known to see what the next part says is not there.
        expect(await movedBy(page, CHANGE_SESSION, SETUP)).toContain(`${SETUP} unfolds`);
        await movedBy(page, CHANGE_SESSION);

        await reduceMotion(page);
        await page.driver.executeScript('scrollTo(0, 0)');
        // Framer reads the preference when a component mounts.
        await page.locator('nav a[href^="/versus"]').click();
        await page.locator('nav a[href^="/historical"]').click();
        await expect(page.getByRole('heading', { name: /^lap times/i })).toBeVisible({
            timeout: 20_000,
        });
        await settled(page);
        expect(await movedBy(page, OPEN_LIST)).toEqual([]);
        await page.getByRole('option').nth(1).click();
        await settled(page);
        for (const press of OPEN_SETTINGS) expect(await movedBy(page, press)).toEqual([]);
        await expect(page.getByRole('dialog')).toBeVisible();
    });

    test('changes a session on the data vault with a fade', async ({ page }) => {
        await signIn(page);
        await page.locator('nav a[href^="/historical"]').click();
        await expect(page.getByRole('heading', { name: /^lap times/i })).toBeVisible({
            timeout: 20_000,
        });
        await settled(page);

        await page.getByLabel('Session').click();
        const seen = await page.driver.executeAsyncScript<string[]>(String.raw`
            const done = arguments[arguments.length - 1];
            const names = new Set();
            const started = performance.now();
            [...document.querySelectorAll('[role=option]')].at(1).click();
            const look = () => {
                for (const each of document.getAnimations()) {
                    // This app's own: the browser gives every transition a few more.
                    if (/^f1v-route/.test(each.animationName)) names.add(each.animationName);
                }
                if (performance.now() - started < 600) requestAnimationFrame(look);
                else done([...names]);
            };
            requestAnimationFrame(look);
        `);
        // The two fades, and not the rise a page comes in with.
        expect(seen.sort()).toEqual(['f1v-route-fade-in', 'f1v-route-fade-out']);
        await expect(page).toHaveURL(/session=8801/);
    });

    test.runIf(platform === 'desktop')('opens the console’s setup once', async ({ page }) => {
        await reduceMotion(page);
        await signIn(page);
        await startSimulation(page);
        await expect(page.getByText('km/h')).toBeVisible({ timeout: 20_000 });
        expect(await movedBy(page, CHANGE_SESSION, SETUP)).not.toContain(`${SETUP} unfolds`);
    });
});
