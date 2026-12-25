import { Key } from 'selenium-webdriver';
import { describe } from 'vitest';
import { signIn } from './checks';
import { expect, type Page, platform, test } from './fixtures';
import type { Box } from './page';

/**
 * The charts as the browser draws them: what is joined up, what can be read
 * without a pointer, how large the text comes out and where the marks land.
 */

/** The smallest text a chart may have, in pixels on the screen. */
const SMALLEST_TEXT = 12;

/** A session of twenty drivers who all change tyres once (e2e/stand-ins/api.ts). */
const FULL_GRID = '/historical?session=8801';

async function openLapTimes(page: Page, path = '/historical'): Promise<void> {
    await page.goto(path);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('View lap times as a table')).toBeVisible({ timeout: 20_000 });
    // Nothing behind the intro takes the focus.
    await expect(page.locator('[aria-label="Loading F1 Visualizer"]')).toHaveCount(0);
}

async function openComparison(page: Page): Promise<void> {
    await signIn(page);
    await page.locator('nav a[href^="/versus"]').click();
    await expect(page.getByText('Career statistics')).toBeVisible({ timeout: 20_000 });
}

/**
 * The text in <main> that comes out smaller than it may, with its size. Text in
 * an SVG is measured through the scale the SVG is drawn at, which its font size
 * knows nothing of.
 */
const tooSmall = (page: Page) =>
    page.evaluate<string[]>(
        String.raw`
        const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
        const small = [];
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const element = node.parentElement;
            if (!node.textContent.trim() || element.closest('style, title')) continue;
            const matrix = element instanceof SVGElement ? element.getScreenCTM() : null;
            const scale = matrix ? Math.hypot(matrix.c, matrix.d) : 1;
            const size = parseFloat(getComputedStyle(element).fontSize) * scale;
            if (size < arguments[0] - 0.01) small.push(node.textContent + ' at ' + size);
        }
        return small;
    `,
        SMALLEST_TEXT,
    );

const overflow = (page: Page) =>
    page.evaluate<number>(
        'return document.documentElement.scrollWidth - document.documentElement.clientWidth',
    );

/** The boxes of every element that matches, in page order. */
const boxesOf = (page: Page, selector: string) =>
    page.evaluate<Box[]>(
        String.raw`
        return [...document.querySelectorAll(arguments[0])].map((element) => {
            const { x, y, width, height } = element.getBoundingClientRect();
            return { x, y, width, height };
        });
    `,
        selector,
    );

const byTestId = (id: string) => `[data-testid="${id}"]`;

describe('the lap chart', () => {
    test('joins laps with straight lines', async ({ page }) => {
        await openLapTimes(page);
        const lines = await page.evaluate<string[]>(
            `return [...document.querySelectorAll('${byTestId('lap-series')} path')].map((path) => path.getAttribute('d'))`,
        );
        // Two drivers, a line and its points to each.
        expect(lines).toHaveLength(4);
        for (const line of lines) expect(line).toMatch(/^[MLh\d.,-]+$/);
    });

    test('shows each stint under the laps it lasted, with no pointer on it', async ({ page }) => {
        await openLapTimes(page, FULL_GRID);
        await expect(page.locator(byTestId('lap-tooltip'))).toHaveCount(0);

        const stints = await boxesOf(page, `${byTestId('stint')} rect`);
        expect(stints).toHaveLength(40);
        const letters = await page.evaluate<string[]>(
            `return [...document.querySelectorAll('${byTestId('stint')}')].map((stint) => stint.textContent)`,
        );
        expect(letters.slice(0, 6)).toEqual(['M', 'H', 'M', 'H', 'S', 'H']);

        // Everyone stopped on lap 21, whose slow time is marked at the top.
        const [slow] = await boxesOf(page, byTestId('slow-lap-marker'));
        const [first, second] = stints;
        const lap = (second.x + second.width - first.x) / 50;
        expect(Math.abs(second.x - (slow.x + slow.width / 2 + lap / 2))).toBeLessThan(3);
    });

    test('can be read with the keyboard, and as a table', async ({ page }) => {
        await openLapTimes(page);
        await page.locator('main [role="group"][tabindex="0"]').evaluate('arguments[0].focus()');
        await page.driver.actions().sendKeys(Key.HOME, Key.ARROW_RIGHT).perform();
        const tooltip = page.locator(byTestId('lap-tooltip'));
        await expect(tooltip).toBeVisible();
        expect(await tooltip.evaluate<string>('return arguments[0].textContent')).toContain(
            'Lap 2',
        );

        await page.getByText('View lap times as a table').click();
        await expect(page.locator('main table')).toBeVisible();
    });

    test('keeps its text readable, and the page as wide as the window', async ({ page }) => {
        await openLapTimes(page, FULL_GRID);
        expect(await tooSmall(page)).toEqual([]);
        expect(await overflow(page)).toBe(0);
    });
});

describe('the comparison', () => {
    test('puts each score at its place from 0 to 100', async ({ page }) => {
        await openComparison(page);
        // The marks slide there.
        const places = async (id: string) => {
            const [axis] = await boxesOf(page, `${byTestId('score-line')} > div`);
            const marks = await boxesOf(page, `${byTestId(id)} > *`);
            return marks.map((mark) =>
                Math.round(((mark.x + mark.width / 2 - axis.x) / axis.width) * 100),
            );
        };
        const scores = (side: number) =>
            page.evaluate<number[]>(
                String.raw`
                return [...document.querySelectorAll('[data-testid="comparison-row"]')]
                    .slice(0, 5)
                    .map((row) => Number(row.children[arguments[0]].textContent.replace(/\D/g, '')));
            `,
                side,
            );
        const [a, b] = [await scores(1), await scores(2)];
        expect(a).not.toEqual(b);
        await expect.poll(() => places('dot-a'), { timeout: 5_000 }).toEqual(a);
        await expect.poll(() => places('dot-b'), { timeout: 5_000 }).toEqual(b);
    });

    test('draws bars for totals and none for a rank', async ({ page }) => {
        await openComparison(page);
        const barred = await page.evaluate<string[]>(String.raw`
            return [...document.querySelectorAll('[data-testid="share-bar"]')].map(
                (bar) => bar.closest('[data-testid="comparison-row"]').firstElementChild.textContent,
            );
        `);
        expect(barred).toEqual(['Race wins', 'Podium finishes', 'Career points', 'Races']);
        await expect(page.getByText('Best championship finish')).toBeVisible();
        await expect(page.getByText('P1', { exact: true })).toBeVisible();
    });

    test('ends its two panels level, with nothing left empty', async ({ page }) => {
        await openComparison(page);
        const panels = (await boxesOf(page, 'main .MuiPaper-root')).slice(2);
        expect(panels).toHaveLength(2);
        if (platform === 'mobile') return;

        const foot = ({ y, height }: Box) => Math.round(y + height);
        expect(foot(panels[0])).toBe(foot(panels[1]));
        // What is in them ends level too: the scale, and the note beside it.
        const [axis] = await boxesOf(page, byTestId('score-axis'));
        expect(foot(panels[0]) - foot(axis)).toBeLessThan(32);
    });

    test('keeps its text readable, and the page as wide as the window', async ({ page }) => {
        await openComparison(page);
        expect(await tooSmall(page)).toEqual([]);
        expect(await overflow(page)).toBe(0);
    });
});
