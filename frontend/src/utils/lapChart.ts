import * as d3 from 'd3';
import { hasLapDuration, type PlottableLap } from '../api/schemas';
import type { LapDataRecord } from '../types/telemetry';

/**
 * A lap slower than this multiple of the session's median is a pit, safety-car
 * or formation lap rather than a racing lap. With them on the scale, a 2:10 pit
 * lap squeezed every racing lap (all within ~2 s of each other) into the bottom
 * sliver of the chart, which hid exactly the variation the chart exists to show.
 */
export const SLOW_LAP_FACTOR = 1.07;

/** 92.4 → "1:32.4" (axis); with `precise`, "1:32.400" (tooltip, table). */
export function formatLapTime(seconds: number, precise = false): string {
    const digits = precise ? 3 : 1;
    // Round once, on the whole value, so 59.96 s becomes "1:00.0" and never "0:60.0".
    const factor = 10 ** digits;
    const total = Math.round(seconds * factor) / factor;
    const minutes = Math.floor(total / 60);
    const rest = (total - minutes * 60).toFixed(digits).padStart(digits + 3, '0');
    return `${minutes}:${rest}`;
}

/** "+0.412" / "−1.050": the gap to the fastest driver on a lap. */
export function formatDelta(seconds: number): string {
    return `${seconds < 0 ? '−' : '+'}${Math.abs(seconds).toFixed(3)}`;
}

/** The duration above which a lap counts as slow, or Infinity with no laps. */
export function slowLapThreshold(laps: readonly PlottableLap[]): number {
    if (laps.length === 0) return Infinity;
    const median = d3.median(laps, (d) => d.lapDuration) ?? Infinity;
    return median * SLOW_LAP_FACTOR;
}

export interface LapSeries {
    driverNumber: number;
    laps: PlottableLap[];
    /** The driver's own fastest lap, or undefined with no timed laps. */
    fastest: PlottableLap | undefined;
}

/** One series per driver, in first-appearance order, timed laps only, by lap number. */
export function buildLapSeries(data: readonly LapDataRecord[]): LapSeries[] {
    const byDriver = new Map<number, PlottableLap[]>();
    for (const lap of data) {
        if (!hasLapDuration(lap)) continue;
        const list = byDriver.get(lap.driverNumber);
        if (list) list.push(lap);
        else byDriver.set(lap.driverNumber, [lap]);
    }
    return [...byDriver].map(([driverNumber, laps]) => {
        const sorted = [...laps].sort((a, b) => a.lapNumber - b.lapNumber);
        return {
            driverNumber,
            laps: sorted,
            fastest: d3.least(sorted, (d) => d.lapDuration),
        };
    });
}

/**
 * The y domain for the laps on show: a little headroom either side, and never
 * narrower than two seconds, so two near-identical laps do not fill the chart
 * and exaggerate a hundredth into a cliff.
 */
export function lapTimeDomain(durations: readonly number[]): [number, number] {
    const min = d3.min(durations);
    const max = d3.max(durations);
    if (min === undefined || max === undefined) return [0, 1];
    const pad = Math.max((max - min) * 0.08, 0.25);
    let lo = min - pad;
    let hi = max + pad;
    if (hi - lo < 2) {
        const mid = (hi + lo) / 2;
        lo = mid - 1;
        hi = mid + 1;
    }
    return [lo, hi];
}

/** The lap number nearest an x position, clamped to the laps that exist. */
export function nearestLapNumber(lapNumbers: readonly number[], value: number): number | undefined {
    if (lapNumbers.length === 0) return undefined;
    const sorted = [...lapNumbers].sort((a, b) => a - b);
    const i = d3.bisectCenter(sorted, value);
    return sorted[i];
}
