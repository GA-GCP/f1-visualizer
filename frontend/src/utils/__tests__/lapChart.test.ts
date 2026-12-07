import { describe, expect, it } from 'vitest';
import {
    buildLapSeries,
    formatDelta,
    formatLapTime,
    lapTimeDomain,
    nearestLapNumber,
    slowLapThreshold,
} from '../lapChart';
import type { LapDataRecord } from '../../types/telemetry';

describe('formatLapTime', () => {
    it('formats minutes and seconds for the axis and the tooltip', () => {
        expect(formatLapTime(92.4)).toBe('1:32.4');
        expect(formatLapTime(92.4, true)).toBe('1:32.400');
        expect(formatLapTime(65.04, true)).toBe('1:05.040');
    });

    it('carries a rounded 60 into the minute instead of printing :60', () => {
        expect(formatLapTime(59.96)).toBe('1:00.0');
        expect(formatLapTime(119.9996, true)).toBe('2:00.000');
    });
});

describe('formatDelta', () => {
    it('signs the gap', () => {
        expect(formatDelta(0.4123)).toBe('+0.412');
        expect(formatDelta(-1.05)).toBe('−1.050');
    });
});

describe('slowLapThreshold', () => {
    it('sits 7% above the session median', () => {
        const laps = [90, 91, 92, 150].map((d, i) => ({
            driverNumber: 1,
            lapNumber: i + 1,
            lapDuration: d,
        }));
        expect(slowLapThreshold(laps)).toBeCloseTo(91.5 * 1.07);
    });

    it('treats nothing as slow with no laps', () => {
        expect(slowLapThreshold([])).toBe(Infinity);
    });
});

describe('buildLapSeries', () => {
    it('groups timed laps per driver in lap order and finds each fastest', () => {
        const data: LapDataRecord[] = [
            { driverNumber: 4, lapNumber: 2, lapDuration: 91 },
            { driverNumber: 1, lapNumber: 1, lapDuration: 92 },
            { driverNumber: 4, lapNumber: 1, lapDuration: 93 },
            { driverNumber: 1, lapNumber: 2 }, // untimed
            { driverNumber: 1, lapNumber: 3, lapDuration: 90.5 },
        ];
        const series = buildLapSeries(data);

        expect(series.map((s) => s.driverNumber)).toEqual([4, 1]);
        expect(series[0].laps.map((l) => l.lapNumber)).toEqual([1, 2]);
        expect(series[1].laps.map((l) => l.lapNumber)).toEqual([1, 3]);
        expect(series[1].fastest?.lapDuration).toBe(90.5);
    });
});

describe('lapTimeDomain', () => {
    it('pads the extent', () => {
        const [lo, hi] = lapTimeDomain([90, 100]);
        expect(lo).toBeLessThan(90);
        expect(hi).toBeGreaterThan(100);
    });

    it('never zooms tighter than two seconds', () => {
        const [lo, hi] = lapTimeDomain([90.1, 90.2]);
        expect(hi - lo).toBeCloseTo(2);
        expect((lo + hi) / 2).toBeCloseTo(90.15);
    });
});

describe('nearestLapNumber', () => {
    it('snaps to the closest lap that exists', () => {
        expect(nearestLapNumber([1, 2, 5, 6], 3.4)).toBe(2);
        expect(nearestLapNumber([1, 2, 5, 6], 3.6)).toBe(5);
        expect(nearestLapNumber([1, 2, 5, 6], 99)).toBe(6);
        expect(nearestLapNumber([], 3)).toBeUndefined();
    });
});
