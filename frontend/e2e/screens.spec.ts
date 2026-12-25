import { describe } from 'vitest';
import { accessibilityViolations, readText, signIn, startSimulation } from './checks';
import { expect, type Page, test } from './fixtures';

/**
 * Every screen, assembled and painted, against the rules the whole interface
 * keeps: axe's WCAG 2.1 AA checks, one type scale, sentence case, and text that
 * can be read. The unit suite runs axe on components in isolation; landmark
 * uniqueness, heading order across components and contrast on the painted
 * background belong to the whole document.
 */

/** theme/tokens.ts names this many font sizes. */
const TYPE_SCALE = 7;

async function expectReadable(page: Page): Promise<void> {
    // Read again until it settles: `still` ends the animations under way, and
    // text whose fade has yet to start is as good as invisible.
    await expect
        .poll(
            async () => {
                await page.still();
                return (await readText(page)).faint;
            },
            { timeout: 10_000 },
        )
        .toEqual([]);
    const { sizes, uppercase } = await readText(page);
    // The sizes themselves, so a failure shows which one does not belong.
    expect(sizes.slice(TYPE_SCALE)).toEqual([]);
    // Capitals are for page titles and data codes; more than a third of the
    // text in them and they mark nothing.
    expect(uppercase).toBeLessThan(1 / 3);
    expect(await accessibilityViolations(page)).toEqual([]);
}

const visit = (page: Page, href: string) => page.locator(`nav a[href^="${href}"]`).click();

describe('every screen is readable and accessible', () => {
    test('landing page', async ({ page }) => {
        await page.goto('/');
        // The footer is the last to fade in, three seconds after the rest.
        await expect
            .poll(
                () =>
                    page.evaluate(
                        'return getComputedStyle(document.querySelector("footer > *")).opacity',
                    ),
                { timeout: 10_000 },
            )
            .toBe('1');
        await expectReadable(page);
    });

    test('idle console', async ({ page }) => {
        await signIn(page);
        await expectReadable(page);
    });

    test('streaming console', async ({ page }) => {
        await signIn(page);
        await startSimulation(page);
        await expect(page.getByText('km/h')).toBeVisible({ timeout: 20_000 });
        // The loader over the circuit goes later than the first speed comes.
        await expect(page.getByText('Following VER')).toBeVisible({ timeout: 20_000 });
        await expectReadable(page);
    });

    test('data vault', async ({ page }) => {
        await signIn(page);
        await visit(page, '/historical');
        await expect(page.getByRole('heading', { name: /^lap times/i })).toBeVisible({
            timeout: 15_000,
        });
        await expectReadable(page);
    });

    test('head-to-head', async ({ page }) => {
        await signIn(page);
        await visit(page, '/versus');
        await expect(page.getByText('Career statistics')).toBeVisible({ timeout: 15_000 });
        await expectReadable(page);
    });

    test('preferences dialog', async ({ page }) => {
        await signIn(page);
        await page.getByRole('button', { name: 'User preferences' }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await expectReadable(page);
    });
});
