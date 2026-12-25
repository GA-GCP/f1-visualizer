import { describe } from 'vitest';
import { openPreferences, signIn, startSimulation } from './checks';
import { expect, type Page, platform, test } from './fixtures';

/**
 * Getting from screen to screen: links in the top bar from 900 px up, and below
 * that labelled tabs at the bottom of the screen, where a thumb reaches.
 */

const LABELS = ['Live console', 'Data vault', 'Head-to-head'];

/** The smallest a target may be to the touch, in pixels. */
const TOUCH_TARGET = 44;

/** The narrowest page there is to fit, and the phone's own. */
const PHONES = [
    { width: 320, height: 640 },
    { width: 412, height: 839 },
];

interface Tab {
    text: string;
    href: string;
    top: number;
    bottom: number;
    height: number;
    width: number;
    /** How many lines its label is set on. */
    lines: number;
}

/** Every link in the navigation landmark, as Chrome has laid it out. */
const tabs = (page: Page) =>
    page.evaluate<Tab[]>(String.raw`
        return [...document.querySelectorAll("nav a[href]")].map((link) => {
            const box = link.getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(
                document.createTreeWalker(link, NodeFilter.SHOW_TEXT).nextNode(),
            );
            return {
                text: link.textContent.trim(),
                href: link.getAttribute("href").split("?")[0],
                top: box.top,
                bottom: box.bottom,
                height: box.height,
                width: box.width,
                lines: range.getClientRects().length,
            };
        });
    `);

const sideways = (page: Page) =>
    page.evaluate<number>(
        'return document.documentElement.scrollWidth - document.documentElement.clientWidth',
    );

describe('navigation', () => {
    test.runIf(platform === 'mobile')(
        'is labelled tabs along the bottom of a phone, each a link',
        async ({ page }) => {
            await signIn(page);

            for (const size of PHONES) {
                await page.setViewportSize(size);
                // At the top of the page and at its end alike.
                for (const to of ['0', 'document.documentElement.scrollHeight']) {
                    await page.evaluate(`window.scrollTo(0, ${to})`);
                    const found = await tabs(page);
                    expect(found.map((tab) => tab.text)).toEqual(LABELS);
                    expect(found.map((tab) => tab.href)).toEqual([
                        '/dashboard',
                        '/historical',
                        '/versus',
                    ]);
                    for (const tab of found) {
                        expect(tab.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
                        expect(tab.width).toBeGreaterThanOrEqual(TOUCH_TARGET);
                        expect(tab.lines).toBe(1);
                        expect(Math.abs(tab.bottom - size.height)).toBeLessThanOrEqual(1);
                    }
                }
                expect(await sideways(page)).toBe(0);
            }
        },
    );

    test.runIf(platform === 'mobile')(
        'leaves the end of the page and the timeline clear of the tabs',
        async ({ page }) => {
            await signIn(page);
            await page.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)');
            const top = async () => (await tabs(page))[0].top;
            const footer = await page.locator('footer').boundingBox();
            expect(footer.y + footer.height).toBeLessThanOrEqual((await top()) + 1);

            await startSimulation(page);
            const timeline = page.getByRole('region', { name: 'Simulation timeline' });
            await expect(timeline).toBeVisible({ timeout: 20_000 });
            await page.evaluate('window.scrollTo(0, 0)');
            const gap = async () => {
                await page.still();
                const box = await timeline.boundingBox();
                return (await top()) - (box.y + box.height);
            };
            await expect.poll(gap, { timeout: 5_000 }).toBeGreaterThanOrEqual(0);
            // Resting on them, not floating somewhere above.
            expect(await gap()).toBeLessThan(16);
        },
    );

    test.runIf(platform === 'mobile')(
        'never covers what the focus moves to, upright or sideways',
        async ({ page }) => {
            await signIn(page);
            for (const size of [...PHONES, { width: 839, height: 412 }]) {
                await page.setViewportSize(size);
                await page.evaluate('window.scrollTo(0, 0)');
                const covered = await page.evaluate<string[]>(String.raw`
                    const tabs = document.querySelector("nav").getBoundingClientRect().top;
                    const stops = [...document.querySelectorAll("main input, main button")];
                    return stops
                        .filter((el) => el.tabIndex >= 0 && !el.disabled)
                        .filter((el) => {
                            el.focus();
                            return el.getBoundingClientRect().bottom > tabs + 1;
                        })
                        .map((el) => el.id + " " + el.textContent);
                `);
                expect(covered).toEqual([]);
            }
        },
    );

    test.runIf(platform === 'desktop')('moves to the bottom below 900 px', async ({ page }) => {
        await signIn(page);
        const inBanner = () => page.locator('header nav a[href]').count();

        await page.setViewportSize({ width: 900, height: 800 });
        await expect.poll(inBanner).toBe(3);
        expect(await sideways(page)).toBe(0);

        await page.setViewportSize({ width: 899, height: 800 });
        await expect.poll(inBanner).toBe(0);
        const found = await tabs(page);
        expect(found.map((tab) => tab.text)).toEqual(LABELS);
        expect(found.every((tab) => Math.abs(tab.bottom - 800) <= 1)).toBe(true);
    });

    test('marks the current screen, and only that one', async ({ page }) => {
        await signIn(page);
        await page.locator('nav a[href^="/versus"]').click();
        const current = page.locator('nav a[aria-current="page"]');
        await expect
            .poll(() => current.evaluate<string>('return arguments[0].textContent.trim()'))
            .toBe('Head-to-head');
    });
});

describe('the account controls', () => {
    test('open the preferences, and take the focus back from them', async ({ page }) => {
        await signIn(page);
        await openPreferences(page);
        await expect(page.getByRole('dialog')).toBeVisible();

        await page.getByRole('button', { name: 'Cancel' }).click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect
            .poll(() =>
                page.evaluate<string | null>(
                    'return document.activeElement.getAttribute("aria-label")',
                ),
            )
            .toBe(platform === 'mobile' ? 'Account' : 'User preferences');
    });

    test('sign out', async ({ page }) => {
        await signIn(page);
        if (platform === 'mobile') {
            await page.getByRole('button', { name: 'Account' }).click();
            await page.getByRole('menuitem', { name: 'Log out' }).click();
        } else {
            await page.getByRole('button', { name: 'Log out' }).click();
        }
        await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible({
            timeout: 20_000,
        });
    });
});
