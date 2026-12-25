import { describe } from 'vitest';
import { signIn } from './checks';
import { expect, type Page, test } from './fixtures';

/**
 * Page-to-page transitions.
 *
 * These ran on framer-motion's AnimatePresence in `popLayout` mode, which kept
 * the outgoing page in <main>, absolutely positioned, beside the incoming one.
 * Measured in a real browser: both pages were in the DOM for the length of
 * the exit, the incoming page sat at the outgoing page's scroll offset, back
 * and forward restored no position, and a second click mid-exit could leave a
 * page stranded until the next navigation. The app now uses the browser's own
 * View Transitions through React's <ViewTransition>, with scroll restoration
 * in useRouteScroll; these are the regressions to keep out.
 */

const nav = (page: Page, href: string) => page.locator(`nav a[href^="${href}"]`);

/** True once no `::view-transition` animation is running. */
const settled = (page: Page) =>
    page.driver.executeScript<boolean>(String.raw`
        return document.getAnimations().every(
            (a) => !String(a.effect && a.effect.pseudoElement || '').startsWith('::view-transition'),
        );
    `);

/** The h1 texts inside <main>, which must be exactly the current page's. */
const headings = (page: Page) =>
    page.driver.executeScript<string[]>(
        'return [...document.querySelectorAll("main h1")].map((h) => h.textContent.trim())',
    );

const scrollY = (page: Page) => page.driver.executeScript<number>('return Math.round(scrollY)');

async function arriveAt(page: Page, heading: string) {
    await expect.poll(() => settled(page), { timeout: 5_000 }).toBe(true);
    await expect.poll(() => headings(page), { timeout: 10_000 }).toEqual([heading]);
}

describe('page transitions', () => {
    test('leave exactly one page in main and move focus to it', async ({ page }) => {
        await signIn(page);
        await arriveAt(page, 'RACE ENGINEER CONSOLE');

        for (const [href, heading] of [
            ['/historical', 'DATA VAULT'],
            ['/versus', 'HEAD-TO-HEAD'],
            ['/dashboard', 'RACE ENGINEER CONSOLE'],
        ] as const) {
            await nav(page, href).click();
            await arriveAt(page, heading);
            // Keyboard and screen-reader users start on the new page, not on
            // the link they pressed.
            expect(
                await page.driver.executeScript<string>(
                    'return document.activeElement && document.activeElement.tagName',
                ),
            ).toBe('MAIN');
        }
    });

    test('start a new page at the top and restore the old position on back', async ({ page }) => {
        await signIn(page);
        await nav(page, '/versus').click();
        await arriveAt(page, 'HEAD-TO-HEAD');
        // The comparison is the tallest page; let its data land before measuring.
        await expect(page.getByText('Career statistics')).toBeVisible({ timeout: 10_000 });

        await page.driver.executeScript('scrollTo(0, document.documentElement.scrollHeight)');
        await expect.poll(() => scrollY(page)).toBeGreaterThan(100);
        const left = await scrollY(page);

        await nav(page, '/historical').click();
        await arriveAt(page, 'DATA VAULT');
        expect(await scrollY(page)).toBe(0);

        await page.driver.executeScript('history.back()');
        await arriveAt(page, 'HEAD-TO-HEAD');
        await expect.poll(() => scrollY(page), { timeout: 5_000 }).toBeGreaterThan(left - 4);
        expect(await scrollY(page)).toBeLessThan(left + 4);
    });

    test('settle on the last page when navigation is interrupted', async ({ page }) => {
        await signIn(page);
        await arriveAt(page, 'RACE ENGINEER CONSOLE');

        // Three navigations inside one transition's length, the first two to
        // pages whose code has not loaded yet. Resolves after the last click,
        // so the checks below cannot pass on an intermediate page.
        await page.driver.executeAsyncScript(String.raw`
            const done = arguments[arguments.length - 1];
            const go = (href) => document.querySelector('nav a[href^="' + href + '"]').click();
            go('/historical');
            setTimeout(() => go('/versus'), 60);
            setTimeout(() => { go('/historical'); done(); }, 120);
        `);

        await arriveAt(page, 'DATA VAULT');
        expect(await page.url()).toMatch(/\/historical(\?|$)/);
    });
});
