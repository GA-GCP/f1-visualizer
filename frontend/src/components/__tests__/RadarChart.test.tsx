import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import type { DriverProfile } from '@/api/referenceApi';
import RadarChart from '../versus/RadarChart';

const stats = {
    wins: 0,
    podiums: 0,
    totalPoints: 0,
    bestChampionshipFinish: 0,
    totalRaces: 0,
    teamsDrivenFor: [],
};

const driverA: DriverProfile = {
    id: 1,
    code: 'VER',
    name: 'Max Verstappen',
    team: 'Red Bull Racing',
    teamColor: '#3671C6',
    stats: { ...stats, speed: 99, consistency: 95, aggression: 98, tireMgmt: 92, experience: 85 },
};

const driverB: DriverProfile = {
    id: 16,
    code: 'LEC',
    name: 'Charles Leclerc',
    team: 'Ferrari',
    teamColor: '#E80020',
    stats: { ...stats, speed: 96, consistency: 88, aggression: 90, tireMgmt: 85, experience: 80 },
};

/** Parses an "M x,y L x,y … Z" path into its vertices. */
function vertices(d: string): [number, number][] {
    return [...d.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map((m) => [
        Number(m[1]),
        Number(m[2]),
    ]);
}

describe('RadarChart', () => {
    it('is a named image with the axis labels a reader expects', () => {
        render(<RadarChart driverA={driverA} driverB={driverB} />);

        expect(
            screen.getByRole('img', {
                name: 'Attribute comparison: Max Verstappen against Charles Leclerc',
            }),
        ).toBeInTheDocument();
        for (const label of ['SPEED', 'CONSISTENCY', 'AGGRESSION', 'TYRE MGMT', 'EXPERIENCE']) {
            expect(screen.getByText(label)).toBeInTheDocument();
        }
    });

    it('draws every ring of the web centred on the axes', () => {
        // The d3 version drew its rings with a template formula that assumed an
        // offset translate the chart never applied, so the web sat in the
        // lower-right quadrant. Each ring's vertices must be equidistant from
        // the centre, with the first on the vertical axis.
        const { getAllByTestId } = render(<RadarChart driverA={driverA} driverB={driverB} />);
        const rings = getAllByTestId('radar-ring');
        expect(rings).toHaveLength(5);

        for (const ring of rings) {
            const points = vertices(ring.getAttribute('d') ?? '');
            expect(points).toHaveLength(5);
            const radii = points.map(([x, y]) => Math.hypot(x, y));
            for (const r of radii) expect(r).toBeCloseTo(radii[0], 1);
            expect(points[0][0]).toBeCloseTo(0, 1);
            expect(points[0][1]).toBeLessThan(0);
        }
    });

    it('labels the web with its scale', () => {
        render(<RadarChart driverA={driverA} driverB={driverB} />);

        for (const value of ['20', '40', '60', '80']) {
            expect(screen.getByText(value)).toBeInTheDocument();
        }
    });

    it('draws one series per driver in the given colours, B dashed when asked', () => {
        const { getAllByTestId } = render(
            <RadarChart
                driverA={driverA}
                driverB={driverB}
                colorA="#111111"
                colorB="#222222"
                dashedB
            />,
        );
        const [a, b] = getAllByTestId('radar-series').map((g) => g.querySelector('path'));

        expect(a).toHaveAttribute('stroke', '#111111');
        expect(a).not.toHaveAttribute('stroke-dasharray');
        expect(b).toHaveAttribute('stroke', '#222222');
        expect(b).toHaveAttribute('stroke-dasharray');
    });

    it('draws each series in its team colour when given no colours', () => {
        const { getAllByTestId } = render(<RadarChart driverA={driverA} driverB={driverB} />);
        const [a, b] = getAllByTestId('radar-series').map((g) => g.querySelector('path'));

        expect(a).toHaveAttribute('stroke', driverA.teamColor);
        expect(b).toHaveAttribute('stroke', driverB.teamColor);
    });

    it('names each data point for pointer users', () => {
        const { container } = render(<RadarChart driverA={driverA} driverB={driverB} />);
        const titles = [...container.querySelectorAll('circle > title')].map((t) => t.textContent);

        expect(titles).toContain('VER · Speed: 99');
        expect(titles).toContain('LEC · Tyre management: 85');
    });

    it('offers the comparison as text', () => {
        render(<RadarChart driverA={driverA} driverB={driverB} />);

        expect(screen.getByText('Max Verstappen 99, Charles Leclerc 96')).toBeInTheDocument();
    });
});
