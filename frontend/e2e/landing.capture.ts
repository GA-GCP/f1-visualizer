import { fileURLToPath } from 'node:url';
import { expect, test } from './fixtures';

const OUT = fileURLToPath(new URL('../../docs/screenshots/landing.png', import.meta.url));

/**
 * The README's picture of the landing page. Apart from the others
 * (e2e/screenshots.capture.ts) because the page shows two of theirs: it is
 * taken from a build made once they are written.
 */
test('landing page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/');
    // The footer is the last thing in.
    await expect
        .poll(
            () =>
                page.evaluate(
                    'return getComputedStyle(document.querySelector("footer > *")).opacity',
                ),
            { timeout: 10_000 },
        )
        .toBe('1');
    await page.still();
    await page.screenshot(OUT);
});
