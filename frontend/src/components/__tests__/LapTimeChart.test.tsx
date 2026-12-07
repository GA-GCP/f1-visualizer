import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import type { LapDataRecord } from '@/types/telemetry';
import LapTimeChart from '../LapTimeChart';

const laps: LapDataRecord[] = [
    { driverNumber: 1, lapNumber: 1, lapDuration: 92.5, compound: 'SOFT' },
    { driverNumber: 1, lapNumber: 2, lapDuration: 91.3, compound: 'SOFT' },
    { driverNumber: 1, lapNumber: 3, lapDuration: 91.8, compound: 'SOFT' },
    { driverNumber: 1, lapNumber: 4, lapDuration: 118.2, compound: 'MEDIUM', isPitOutLap: true },
    { driverNumber: 16, lapNumber: 1, lapDuration: 93.1, compound: 'MEDIUM' },
    { driverNumber: 16, lapNumber: 2, lapDuration: 92.0, compound: 'MEDIUM' },
    { driverNumber: 16, lapNumber: 3, lapDuration: 92.4, compound: 'MEDIUM' },
    { driverNumber: 16, lapNumber: 4, lapDuration: 92.6, compound: 'MEDIUM' },
];
const labels = { 1: 'VER', 16: 'LEC' };
const colours = { 1: '#3671C6', 16: '#E80020' };

function renderChart(props: Partial<React.ComponentProps<typeof LapTimeChart>> = {}) {
    return render(
        <LapTimeChart data={laps} driverLabelMap={labels} driverColorMap={colours} {...props} />,
    );
}

describe('LapTimeChart', () => {
    it('names the chart by its title', () => {
        renderChart({ title: 'LAP TIMES // 2024 Miami' });
        expect(screen.getByRole('img', { name: 'LAP TIMES // 2024 Miami' })).toBeInTheDocument();
    });

    it('falls back to a default title', () => {
        renderChart();
        expect(screen.getByRole('heading', { name: 'LAP TIME PROGRESSION' })).toBeInTheDocument();
    });

    it('draws one series per driver in its colour, with m:ss axis labels', () => {
        const { getAllByTestId, container } = renderChart();
        const series = getAllByTestId('lap-series');

        expect(series).toHaveLength(2);
        expect(series[0].querySelector('path')).toHaveAttribute('stroke', '#3671C6');
        const axisText = [...container.querySelectorAll('svg text')].map((t) => t.textContent);
        expect(axisText.some((t) => /^1:3\d\.\d$/.test(t ?? ''))).toBe(true);
    });

    it('keeps a slow lap off the scale until asked, and marks where it was', () => {
        const { queryAllByTestId } = renderChart();

        expect(queryAllByTestId('slow-lap-marker')).toHaveLength(1);
        expect(screen.getByText(/off the scale/i)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('switch', { name: /include slow laps \(1\)/i }));

        expect(queryAllByTestId('slow-lap-marker')).toHaveLength(0);
        expect(screen.queryByText(/off the scale/i)).not.toBeInTheDocument();
    });

    it('hides and shows a driver from the legend', () => {
        const { getAllByTestId } = renderChart();
        const legend = screen.getByRole('list', { name: 'Drivers' });
        const lec = within(legend).getByRole('button', { name: 'LEC' });

        expect(lec).toHaveAttribute('aria-pressed', 'true');
        fireEvent.click(lec);

        expect(within(legend).getByRole('button', { name: 'LEC (hidden)' })).toHaveAttribute(
            'aria-pressed',
            'false',
        );
        expect(getAllByTestId('lap-series').map((g) => g.dataset.driver)).toEqual(['1']);

        fireEvent.click(within(legend).getByRole('button', { name: 'LEC (hidden)' }));
        expect(getAllByTestId('lap-series')).toHaveLength(2);
    });

    it('brings a driver forward on hover', () => {
        const { getAllByTestId } = renderChart();

        fireEvent.mouseEnter(screen.getByRole('button', { name: 'VER' }));

        const [ver, lec] = getAllByTestId('lap-series');
        expect(ver).toHaveAttribute('opacity', '1');
        expect(lec).toHaveAttribute('opacity', '0.15');
    });

    it('marks and reports the fastest lap', () => {
        const { getByTestId } = renderChart();

        expect(getByTestId('fastest-lap')).toBeInTheDocument();
        expect(screen.getByText(/VER, lap 2/)).toHaveTextContent(
            'Fastest lap 1:31.300 · VER, lap 2',
        );
    });

    it('steps through laps from the keyboard and announces each', () => {
        renderChart();
        const plot = screen.getByRole('group', { name: 'LAP TIME PROGRESSION' });

        fireEvent.keyDown(plot, { key: 'ArrowRight' });
        expect(screen.getByTestId('crosshair')).toBeInTheDocument();
        expect(screen.getByText('Lap 1: VER 1:32.500, LEC 1:33.100')).toBeInTheDocument();

        fireEvent.keyDown(plot, { key: 'End' });
        const tooltip = screen.getByTestId('lap-tooltip');
        // Sorted fastest first, with the gap and the pit-out flag.
        expect(within(tooltip).getByText('LAP 4')).toBeInTheDocument();
        expect(within(tooltip).getByText('+25.600')).toBeInTheDocument();
        expect(within(tooltip).getByText('pit out')).toBeInTheDocument();

        fireEvent.keyDown(plot, { key: 'Escape' });
        expect(screen.queryByTestId('crosshair')).not.toBeInTheDocument();
    });

    it('offers the data as a table with formatted times', () => {
        renderChart();
        const table = screen.getByRole('table');

        expect(within(table).getByText('1:58.200')).toBeInTheDocument();
        expect(within(table).getAllByText('SOFT')).toHaveLength(3);
    });

    it('renders an empty chart without failing', () => {
        renderChart({ data: [] });
        expect(screen.getByRole('heading', { name: 'LAP TIME PROGRESSION' })).toBeInTheDocument();
        expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });
});
