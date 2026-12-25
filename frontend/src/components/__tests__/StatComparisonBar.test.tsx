import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/renderWithProviders';
import StatComparisonBar from '../versus/StatComparisonBar';
import { shareOfA } from '../versus/statShare';

const stats = {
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
};
const a = {
    driver: {
        id: 1,
        code: 'VER',
        name: 'Max Verstappen',
        team: 'Red Bull Racing',
        teamColor: '#3671C6',
        stats,
    },
    colour: '#111111',
};
const b = {
    driver: {
        id: 16,
        code: 'LEC',
        name: 'Charles Leclerc',
        team: 'Ferrari',
        teamColor: '#E80020',
        stats: { ...stats, wins: 6, totalPoints: 1200 },
    },
    colour: '#222222',
};

describe('StatComparisonBar', () => {
    it('reads as the statistic, then each driver’s figure', () => {
        renderWithProviders(<StatComparisonBar label="Race wins" a={a} b={b} metric="wins" />);
        expect(screen.getByTestId('comparison-row')).toHaveTextContent('Race winsVER 54LEC 6');
    });

    it('groups thousands', () => {
        renderWithProviders(<StatComparisonBar label="Points" a={a} b={b} metric="totalPoints" />);
        expect(screen.getByText('2,586')).toBeInTheDocument();
    });

    it('marks each figure in its driver’s colour, and sets the figure in white', () => {
        renderWithProviders(<StatComparisonBar label="Race wins" a={a} b={b} metric="wins" />);
        const markBeside = (figure: string) =>
            screen.getByText(figure).querySelector('[aria-hidden="true"]');

        expect(markBeside('54')).toHaveStyle({ backgroundColor: '#111111' });
        expect(markBeside('6')).toHaveStyle({ borderColor: '#222222' });
        // A team's colour can fall below the contrast text needs.
        expect(screen.getByText('54')).not.toHaveStyle({ color: '#111111' });
    });

    it('shares the bar between the drivers by their figures', () => {
        renderWithProviders(<StatComparisonBar label="Race wins" a={a} b={b} metric="wins" />);
        const [shareA, shareB] = screen.getByTestId('share-bar').children;
        expect(shareA).toHaveStyle({ width: '90%' });
        expect(shareB).toHaveStyle({ left: '90%' });
    });
});

describe('shareOfA', () => {
    it('splits a total in proportion', () => {
        expect(shareOfA(30, 10)).toBeCloseTo(75);
    });

    it('gives an even split when neither side has anything', () => {
        expect(shareOfA(0, 0)).toBe(50);
    });
});
