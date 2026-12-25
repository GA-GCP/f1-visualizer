import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import type { DriverProfile } from '@/api/referenceApi';
import { renderWithProviders } from '@/test/renderWithProviders';
import AttributeDotPlot from '../versus/AttributeDotPlot';

const career = {
    wins: 0,
    podiums: 0,
    totalPoints: 0,
    bestChampionshipFinish: 0,
    totalRaces: 0,
    teamsDrivenFor: [],
};

const ver: DriverProfile = {
    id: 1,
    code: 'VER',
    name: 'Max Verstappen',
    team: 'Red Bull Racing',
    teamColor: '#3671C6',
    stats: { ...career, speed: 99, consistency: 95, aggression: 98, tireMgmt: 92, experience: 85 },
};
const lec: DriverProfile = {
    id: 16,
    code: 'LEC',
    name: 'Charles Leclerc',
    team: 'Ferrari',
    teamColor: '#E80020',
    stats: { ...career, speed: 96, consistency: 88, aggression: 90, tireMgmt: 85, experience: 80 },
};
const a = { driver: ver, colour: '#111111' };
const b = { driver: lec, colour: '#222222' };

/** Where a mark sits along the axis, read from the shift that puts it there. */
const placeOf = (mark: HTMLElement) =>
    Number(/translateX\((-?[\d.]+)%\)/.exec(mark.style.transform)?.[1] ?? 0);

/** Without the slide into place, which is not what is measured here. */
const withoutMotion = () =>
    vi.spyOn(window, 'matchMedia').mockImplementation(
        (query) =>
            ({
                matches: query.includes('reduce'),
                media: query,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
                addListener: vi.fn(),
                removeListener: vi.fn(),
            }) as unknown as MediaQueryList,
    );

afterEach(() => vi.restoreAllMocks());

describe('AttributeDotPlot', () => {
    it('gives each attribute a row, with both scores as text', () => {
        renderWithProviders(<AttributeDotPlot a={a} b={b} />);

        const rows = screen.getAllByTestId('comparison-row').map((row) => row.textContent);
        expect(rows).toEqual([
            'SpeedVER 99LEC 96',
            'ConsistencyVER 95LEC 88',
            'AggressionVER 98LEC 90',
            'Tyre managementVER 92LEC 85',
            'ExperienceVER 85LEC 80',
        ]);
    });

    it('labels its axis from 0 to 100', () => {
        renderWithProviders(<AttributeDotPlot a={a} b={b} />);
        const axis = screen.getByTestId('score-axis');
        expect([...axis.querySelectorAll('span')].map((tick) => tick.textContent)).toEqual([
            '0',
            '25',
            '50',
            '75',
            '100',
        ]);
    });

    it('puts each score on that axis, and never past its ends', async () => {
        withoutMotion();
        const over = { ...lec, stats: { ...lec.stats, speed: 104 } };
        renderWithProviders(<AttributeDotPlot a={a} b={{ ...b, driver: over }} />);

        await vi.waitFor(() => {
            expect(placeOf(screen.getAllByTestId('dot-a')[0])).toBe(99);
            expect(placeOf(screen.getAllByTestId('dot-b')[0])).toBe(100);
            expect(placeOf(screen.getAllByTestId('dot-b')[1])).toBe(88);
        });
    });

    it('tells the drivers apart by shape as well as by colour', () => {
        renderWithProviders(<AttributeDotPlot a={a} b={b} />);
        const markIn = (id: string) => screen.getAllByTestId(id)[0].firstElementChild;

        // A dot and a ring, so equal scores show both.
        expect(markIn('dot-a')).toHaveStyle({ backgroundColor: '#111111' });
        expect(markIn('dot-b')).toHaveStyle({ borderColor: '#222222' });
        expect(markIn('dot-b')).not.toHaveStyle({ backgroundColor: '#222222' });
    });

    it('has no accessibility violations', async () => {
        const { container } = renderWithProviders(<AttributeDotPlot a={a} b={b} />);
        expect(await axe(container)).toHaveNoViolations();
    });
});
