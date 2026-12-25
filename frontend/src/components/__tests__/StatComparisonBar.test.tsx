import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import StatComparisonBar from '../versus/StatComparisonBar';
import { shareOfA } from '../versus/statShare';

const mockDriverA = {
    id: 1,
    code: 'VER',
    name: 'Max Verstappen',
    team: 'Red Bull Racing',
    teamColor: '#3671C6',
    stats: {
        speed: 99,
        consistency: 95,
        aggression: 98,
        tireMgmt: 92,
        experience: 85,
        wins: 54,
        podiums: 98,
        totalPoints: 2586,
        bestChampionshipFinish: 1,
        totalRaces: 185,
        teamsDrivenFor: ['Red Bull Racing'],
    },
};

const mockDriverB = {
    id: 16,
    code: 'LEC',
    name: 'Charles Leclerc',
    team: 'Ferrari',
    teamColor: '#E80020',
    stats: {
        speed: 96,
        consistency: 88,
        aggression: 90,
        tireMgmt: 85,
        experience: 80,
        wins: 5,
        podiums: 30,
        totalPoints: 1200,
        bestChampionshipFinish: 2,
        totalRaces: 130,
        teamsDrivenFor: ['Ferrari', 'Sauber'],
    },
};

describe('StatComparisonBar', () => {
    it('renders correct stats for both drivers', () => {
        render(
            <StatComparisonBar
                label="Wins"
                driverA={mockDriverA}
                driverB={mockDriverB}
                metric="wins"
            />,
        );

        // Check for displayed numbers
        expect(screen.getByText(mockDriverA.stats.wins.toString())).toBeInTheDocument();
        expect(screen.getByText(mockDriverB.stats.wins.toString())).toBeInTheDocument();
        expect(screen.getByText(/wins/i)).toBeInTheDocument();
    });

    it('marks each side in its team colour, and sets the value in white', () => {
        const props = {
            label: 'Wins',
            driverA: mockDriverA,
            driverB: mockDriverB,
            metric: 'wins',
        } as const;
        const valueA = () => screen.getByText(String(mockDriverA.stats.wins));
        const valueB = () => screen.getByText(String(mockDriverB.stats.wins));
        const markBeside = (value: HTMLElement) => value.querySelector('[aria-hidden="true"]');

        const { rerender } = render(<StatComparisonBar {...props} />);
        expect(markBeside(valueA())).toHaveStyle({ backgroundColor: mockDriverA.teamColor });
        expect(markBeside(valueB())).toHaveStyle({ backgroundColor: mockDriverB.teamColor });
        // A team's colour can fall below the contrast text needs.
        expect(valueA()).not.toHaveStyle({ color: mockDriverA.teamColor });

        rerender(<StatComparisonBar {...props} colorA="#111111" colorB="#222222" />);
        expect(markBeside(valueA())).toHaveStyle({ backgroundColor: '#111111' });
        expect(markBeside(valueB())).toHaveStyle({ backgroundColor: '#222222' });
    });
});

describe('shareOfA', () => {
    it('splits a higher-is-better metric proportionally', () => {
        expect(shareOfA(30, 10, false)).toBeCloseTo(75);
    });

    it('gives an even split when neither side has anything', () => {
        expect(shareOfA(0, 0, false)).toBe(50);
        expect(shareOfA(0, 0, true)).toBe(50);
    });

    it('favours the better rank on an inverted metric', () => {
        // P1 against P2: the champion's side is the larger one.
        expect(shareOfA(1, 2, true)).toBeGreaterThan(50);
    });

    it('treats an unclassified rank (0) as the worse side, not the best', () => {
        // The old formula handed the whole bar to the driver with no finish.
        expect(shareOfA(0, 3, true)).toBe(0);
        expect(shareOfA(3, 0, true)).toBe(100);
    });
});

describe('StatComparisonBar formatting', () => {
    it('groups thousands and shows ranks as positions', () => {
        render(
            <>
                <StatComparisonBar
                    label="Points"
                    driverA={mockDriverA}
                    driverB={mockDriverB}
                    metric="totalPoints"
                />
                <StatComparisonBar
                    label="Best finish"
                    driverA={mockDriverA}
                    driverB={{
                        ...mockDriverB,
                        stats: { ...mockDriverB.stats, bestChampionshipFinish: 0 },
                    }}
                    metric="bestChampionshipFinish"
                    invert
                />
            </>,
        );

        expect(screen.getByText('2,586')).toBeInTheDocument();
        expect(screen.getByText('P1')).toBeInTheDocument();
        expect(screen.getByText('—')).toBeInTheDocument();
    });
});
