import { COMPOUND_COLOURS, COMPOUND_FALLBACK, type TyreCompound } from '../theme/tokens';
import type { LapDataRecord } from '../types/telemetry';

/** A compound the app has a colour for, or null: not recorded, or not a known one. */
export function knownCompound(compound: string | undefined): TyreCompound | null {
    const name = compound?.toUpperCase();
    return name && Object.hasOwn(COMPOUND_COLOURS, name) ? (name as TyreCompound) : null;
}

export function compoundColour(compound: string | null | undefined): string {
    const known = knownCompound(compound ?? undefined);
    return known ? COMPOUND_COLOURS[known] : COMPOUND_FALLBACK;
}

/** The laps a driver did on one set of tyres. */
export interface Stint {
    compound: TyreCompound | null;
    firstLap: number;
    lastLap: number;
}

/**
 * Each driver's stints, in lap order. A stop for the same compound starts a new
 * one too: the lap out of the pits says so where the compound cannot.
 */
export function buildStints(data: readonly LapDataRecord[]): Map<number, Stint[]> {
    const byDriver = new Map<number, Stint[]>();
    for (const lap of [...data].sort((a, b) => a.lapNumber - b.lapNumber)) {
        const compound = knownCompound(lap.compound);
        const stints = byDriver.get(lap.driverNumber) ?? [];
        byDriver.set(lap.driverNumber, stints);
        const current = stints.at(-1);
        if (current?.compound === compound && !lap.isPitOutLap) {
            current.lastLap = lap.lapNumber;
        } else {
            stints.push({ compound, firstLap: lap.lapNumber, lastLap: lap.lapNumber });
        }
    }
    return byDriver;
}
