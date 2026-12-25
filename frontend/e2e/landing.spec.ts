import { describe } from 'vitest';
import { expect, type Locator, type Page, platform, test } from './fixtures';

/** The public page, as a visitor first sees it. */

/** The narrowest page there is to fit, then a phone; a laptop on the desktop. */
const SIZES =
    platform === 'mobile'
        ? [
              { width: 320, height: 640 },
              { width: 412, height: 839 },
          ]
        : [
              { width: 1280, height: 720 },
              { width: 1920, height: 1080 },
          ];

/** How many lines an element's own text is set on. */
const lines = (locator: Locator) =>
    locator.evaluate<number>(String.raw`
        const range = document.createRange();
        range.selectNodeContents(arguments[0]);
        return new Set(
            [...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top)),
        ).size;
    `);

interface Picture {
    loaded: boolean;
    source: string;
    width: number;
    height: number;
    naturalWidth: number;
    naturalHeight: number;
    /** The size the page gives for the chosen file, to keep its room. */
    given: [number, number];
    top: number;
}

const picture = (page: Page) =>
    page.locator('img').evaluate<Picture>(String.raw`
        const img = arguments[0];
        const box = img.getBoundingClientRect();
        const chosen = [...img.parentElement.querySelectorAll("source"), img].find(
            (el) => !el.media || matchMedia(el.media).matches,
        );
        return {
            given: [Number(chosen.getAttribute("width")), Number(chosen.getAttribute("height"))],
            loaded: img.complete && img.naturalWidth > 0,
            source: img.currentSrc,
            width: box.width,
            height: box.height,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
            top: box.top,
        };
    `);

describe('the landing page', () => {
    test('sets its button, its sentence and its footer on one line each', async ({ page }) => {
        await page.goto('/');
        const button = page.getByRole('button', { name: 'Sign in' });
        await expect(button).toBeVisible();

        for (const size of SIZES) {
            await page.setViewportSize(size);
            expect(await lines(button)).toBe(1);
            expect(await lines(page.getByText(/lap by lap/))).toBe(1);
            expect(await lines(page.getByText(/^Unofficial/))).toBe(1);
            expect(
                await page.evaluate<number>(
                    'return document.documentElement.scrollWidth - document.documentElement.clientWidth',
                ),
            ).toBe(0);
        }
    });

    test('shows the console, from the app’s own origin', async ({ page }) => {
        await page.goto('/');
        await expect.poll(async () => (await picture(page)).loaded, { timeout: 10_000 }).toBe(true);
        const origin = await page.evaluate<string>('return location.origin');

        for (const size of SIZES) {
            await page.setViewportSize(size);
            await expect.poll(async () => (await picture(page)).loaded).toBe(true);
            await page.still();
            const shown = await picture(page);
            expect(new URL(shown.source).origin).toBe(origin);
            expect(shown.given).toEqual([shown.naturalWidth, shown.naturalHeight]);
            // In proportion, and enough of it on the first screen to be seen.
            expect(shown.width / shown.height).toBeCloseTo(
                shown.naturalWidth / shown.naturalHeight,
                1,
            );
            expect(size.height - shown.top).toBeGreaterThan(size.height / 3);
        }
    });

    test.runIf(platform === 'desktop')(
        'shows a phone’s console on a phone’s width',
        async ({ page }) => {
            await page.goto('/');
            const shape = async () => {
                const { loaded, width, height } = await picture(page);
                return loaded ? width / height : null;
            };
            await expect.poll(shape, { timeout: 10_000 }).toBeGreaterThan(1);
            await page.setViewportSize({ width: 412, height: 839 });
            await expect.poll(shape, { timeout: 10_000 }).toBeLessThan(1);
        },
    );
});
