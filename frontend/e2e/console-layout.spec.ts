import { describe } from 'vitest';
import { signIn, startSimulation } from './checks';
import { expect, type Page, platform, test } from './fixtures';

/**
 * What the console puts on the first screen, and the session it shares with the
 * data vault.
 *
 * Positions are read from the browser, because only a laid-out page has them:
 * the speed used to start 967 px down at every desktop width, below the fold on
 * most laptops, with every unit test passing.
 */

/** Desktop pages from a small laptop to a full HD monitor. */
const DESKTOPS = [
    { width: 1024, height: 768 },
    { width: 1280, height: 720 },
    { width: 1366, height: 768 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
];

const speed = (page: Page) => page.getByText('km/h');
const circuit = (page: Page) => page.locator('canvas').first();
const timeline = (page: Page) => page.getByRole('region', { name: 'Simulation timeline' });
const field = (page: Page, label: string) =>
    page.getByLabel(label).evaluate<string>('return arguments[0].value');

async function stream(page: Page): Promise<void> {
    await startSimulation(page);
    await expect(speed(page)).toBeVisible({ timeout: 20_000 });
    await page.still();
    await page.evaluate('window.scrollTo(0, 0)');
}

async function choose(page: Page, label: string, option: string | RegExp): Promise<void> {
    await page.getByLabel(label).click();
    await page.getByRole('option', { name: option }).click();
}

describe('the live console layout', () => {
    test.runIf(platform === 'desktop')(
        'keeps the speed and the whole circuit on screen while streaming',
        async ({ page }) => {
            await signIn(page);
            await stream(page);

            const hidden: string[] = [];
            for (const size of DESKTOPS) {
                await page.setViewportSize(size);
                await page.still();
                // What the timeline covers is not on screen either.
                const fold = async () => (await timeline(page).boundingBox()).y;
                const bottom = async (of: typeof speed) => {
                    const box = await of(page).boundingBox();
                    return box.y + box.height;
                };
                for (const [name, of] of [
                    ['speed', speed],
                    ['circuit', circuit],
                ] as const) {
                    // The canvas follows the page a frame later.
                    const over = async () => (await bottom(of)) - (await fold());
                    await expect
                        .poll(over, { timeout: 2_000 })
                        .toBeLessThan(0.5)
                        .catch(async () => {
                            hidden.push(
                                `${name} at ${size.width}×${size.height}: ${Math.round(await over())} px under`,
                            );
                        });
                }
            }
            expect(hidden).toEqual([]);
        },
    );

    test.runIf(platform === 'desktop')('ends its panels level', async ({ page }) => {
        // Where the finished laps are taller than the circuit.
        await page.setViewportSize({ width: 1280, height: 720 });
        await signIn(page);
        await stream(page);

        const bottom = (panel: string) =>
            page.evaluate<number>(
                `return document.getElementById('${panel}').parentElement.getBoundingClientRect().bottom`,
            );
        const laps = await bottom('finished-laps-title');
        expect(Math.abs(laps - (await bottom('circuit-trace-caption')))).toBeLessThan(1);
    });

    test.runIf(platform === 'desktop')(
        'adds the finished laps on a wide screen, rather than a bigger circuit',
        async ({ page }) => {
            await signIn(page);
            await stream(page);

            const laps = page.getByRole('region', { name: 'Finished laps' });
            await page.setViewportSize({ width: 1440, height: 900 });
            await expect(laps).toBeVisible();
            await page.setViewportSize({ width: 1024, height: 768 });
            await expect(laps).toHaveCount(0);
        },
    );

    test.runIf(platform === 'mobile')(
        'starts the speed and the circuit within the first screen of a phone',
        async ({ page }) => {
            await signIn(page);
            await stream(page);

            const fold = (await timeline(page).boundingBox()).y;
            const speedBox = await speed(page).boundingBox();
            const circuitBox = await circuit(page).boundingBox();
            expect(speedBox.y + speedBox.height).toBeLessThan(fold);
            expect(circuitBox.y).toBeGreaterThan(speedBox.y);
            expect(circuitBox.y).toBeLessThan(fold);
        },
    );

    test('folds the setup to one line once a session runs', async ({ page }) => {
        await signIn(page);
        if (platform === 'desktop') await page.setViewportSize({ width: 1024, height: 768 });
        await stream(page);

        const middles = [];
        for (const part of [
            page.getByText('2025 Bahrain Grand Prix').first(),
            page.getByRole('button', { name: 'Change session' }),
            page.getByRole('button', { name: 'Cancel simulation' }),
        ]) {
            const box = await part.boundingBox();
            middles.push(box.y + box.height / 2);
        }
        expect(Math.max(...middles) - Math.min(...middles)).toBeLessThan(2);
    });

    test('docks the timeline, with the selected driver’s lap on it', async ({ page }) => {
        await signIn(page);
        await stream(page);

        const viewport = await page.viewportSize();
        const box = await timeline(page).boundingBox();
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
        await expect(timeline(page).getByText('VER, lap 12 of 12')).toBeVisible();
    });

    test('names no driver in the circuit’s caption before a session starts', async ({ page }) => {
        await signIn(page);
        const caption = page.locator('#circuit-trace-caption');
        await expect(caption).toBeVisible();
        const read = () => caption.evaluate<string>('return arguments[0].textContent');
        expect(await read()).not.toMatch(/VER|Following/);

        await stream(page);
        // Only once the camera has enough of the circuit to frame.
        await expect.poll(read, { timeout: 20_000 }).toBe('Following VER');
    });
});

describe('the session shared by the console and the data vault', () => {
    test('stays chosen from one screen to the other', async ({ page }) => {
        await signIn(page);
        await choose(page, 'Session', /australian/i);

        const go = (href: string) => page.locator(`nav a[href^="${href}"]`).click();
        await go('/historical');
        await expect(page).toHaveURL(/\/historical\?session=8801$/);
        await expect.poll(() => field(page, 'Session')).toMatch(/^Australian/);

        await choose(page, 'Season', '2024');
        await expect.poll(() => field(page, 'Session')).toMatch(/^Italian/);

        // By way of a screen that has no session of its own.
        await go('/versus');
        await go('/dashboard');
        await expect(page).toHaveURL(/\/dashboard\?session=8701$/);
        await expect.poll(() => field(page, 'Season')).toBe('2024');
        await expect.poll(() => field(page, 'Session')).toMatch(/^Italian/);
    });

    test('opens from a link that carries it', async ({ page }) => {
        await page.goto('/dashboard?session=8701');
        await page.getByRole('button', { name: 'Sign in' }).click();

        await expect(page).toHaveURL(/\/dashboard\?session=8701$/, { timeout: 20_000 });
        await expect.poll(() => field(page, 'Season'), { timeout: 10_000 }).toBe('2024');
        await expect.poll(() => field(page, 'Session')).toMatch(/^Italian/);
    });
});
