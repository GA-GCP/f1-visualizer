import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/renderWithProviders';
import FinishedLaps from '../FinishedLaps';
import type { LapDataRecord } from '../../../types/telemetry';

const lapsOf = (driverNumber: number, count: number): LapDataRecord[] =>
    Array.from({ length: count }, (_, i) => ({
        driverNumber,
        lapNumber: i + 1,
        lapDuration: 90 + i + driverNumber / 1000,
        compound: 'SOFT',
    }));

/** The table's rows below its header, each as its cells' text. */
const rows = () =>
    screen
        .getAllByRole('row')
        .slice(1)
        .map((row) =>
            within(row)
                .getAllByRole('cell')
                .map((cell) => cell.textContent),
        );

describe('FinishedLaps', () => {
    it('lists the driver’s finished laps, the latest first', () => {
        renderWithProviders(
            <FinishedLaps laps={[...lapsOf(4, 5), ...lapsOf(1, 5)]} driverId={1} currentLap={3} />,
        );

        expect(rows()).toEqual([
            ['2', '1:31.001', 'SOFT'],
            ['1', '1:30.001', 'SOFT'],
        ]);
    });

    it('stops at ten', () => {
        renderWithProviders(<FinishedLaps laps={lapsOf(1, 30)} driverId={1} currentLap={25} />);

        expect(rows()).toHaveLength(10);
        expect(rows()[0][0]).toBe('24');
        expect(rows()[9][0]).toBe('15');
    });

    it('says when a lap has no time or tyre on record', () => {
        renderWithProviders(
            <FinishedLaps laps={[{ driverNumber: 1, lapNumber: 1 }]} driverId={1} currentLap={2} />,
        );

        expect(rows()).toEqual([['1', 'Not timed', 'Unknown']]);
    });

    it('says so before the first lap is finished', () => {
        renderWithProviders(<FinishedLaps laps={lapsOf(1, 5)} driverId={1} currentLap={null} />);

        expect(screen.getByRole('region', { name: 'Finished laps' })).toHaveTextContent(
            'No lap finished yet',
        );
        expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });
});
