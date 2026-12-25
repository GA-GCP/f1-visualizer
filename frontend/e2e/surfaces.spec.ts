import { describe } from 'vitest';
import { signIn } from './checks';
import { expect, type Locator, platform, test } from './fixtures';

/**
 * The surfaces that open over the page, as Chrome paints them. The unit suite
 * reads the theme; only a browser says what a menu or a dialog ends up with once
 * every style on it has been applied.
 */

/**
 * How opaque an element's background is, from 0 to 1. Read off a pixel painted
 * in the computed colour, so it holds for every way CSS has to write one.
 */
function backgroundOpacity(locator: Locator): Promise<number> {
    return locator.evaluate<number>(String.raw`
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const context = canvas.getContext("2d");
        context.fillStyle = getComputedStyle(arguments[0]).backgroundColor;
        context.fillRect(0, 0, 1, 1);
        return context.getImageData(0, 0, 1, 1).data[3] / 255;
    `);
}

describe('surfaces over the page', () => {
    test('the preferences dialog is opaque, and the whole screen on a phone', async ({ page }) => {
        await signIn(page);
        await page.getByRole('button', { name: 'User preferences' }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();

        expect(await backgroundOpacity(dialog)).toBe(1);

        // Where it comes to rest: it rises into place.
        await expect
            .poll(() => page.evaluate<number>('return document.getAnimations().length'))
            .toBe(0);
        const viewport = await page.viewportSize();
        const box = await dialog.boundingBox();
        if (platform === 'mobile') {
            expect(box).toEqual({ x: 0, y: 0, ...viewport });
        } else {
            // Centred over the page, to the pixel its size may be odd by.
            expect(Math.abs(box.x * 2 + box.width - viewport.width)).toBeLessThanOrEqual(1);
            expect(Math.abs(box.y * 2 + box.height - viewport.height)).toBeLessThanOrEqual(1);
        }
    });

    test('a list of options hides what it opens over', async ({ page }) => {
        await signIn(page);
        await page.getByLabel('Session').click();
        await expect(page.getByRole('option').first()).toBeVisible();

        expect(await backgroundOpacity(page.locator('.MuiAutocomplete-paper'))).toBe(1);
    });

    test('the page always draws its scrollbar track, up to the app bar’s edge', async ({
        page,
    }) => {
        await signIn(page);

        // Where scrollbars take room, a track is drawn in it; where they are
        // overlaid, or hidden as here, the app bar has the whole width.
        const [overflow, gutter, client] = await page.evaluate<[string, string, number]>(
            String.raw`
            const root = document.documentElement;
            const style = getComputedStyle(root);
            return [style.overflowY, style.scrollbarGutter, root.clientWidth];
        `,
        );
        expect(overflow).toBe('scroll');
        expect(gutter).toBe('auto');
        const bar = await page.getByRole('banner').boundingBox();
        expect(bar.x + bar.width).toBe(client);
    });
});
