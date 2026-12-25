import { describe, expect, it } from 'vitest';
import { COMPOUND_COLOURS, COMPOUND_FALLBACK } from '../../theme/tokens';
import { buildStints, compoundColour } from '../tyres';
import type { LapDataRecord } from '../../types/telemetry';

const lap = (
    lapNumber: number,
    compound?: string,
    rest: Partial<LapDataRecord> = {},
): LapDataRecord => ({ driverNumber: 1, lapNumber, compound, lapDuration: 90, ...rest });

describe('compoundColour', () => {
    it('gives each compound its colour, however it is written', () => {
        expect(compoundColour('SOFT')).toBe(COMPOUND_COLOURS.SOFT);
        expect(compoundColour('hard')).toBe(COMPOUND_COLOURS.HARD);
    });

    it('gives an unknown compound a colour that belongs to none', () => {
        // It used to be the wet tyre's blue, which reads as rain.
        expect(compoundColour(undefined)).toBe(COMPOUND_FALLBACK);
        expect(compoundColour('UNKNOWN')).toBe(COMPOUND_FALLBACK);
        expect(Object.values(COMPOUND_COLOURS)).not.toContain(COMPOUND_FALLBACK);
    });
});

describe('buildStints', () => {
    it('joins the laps in a row on one compound, whatever order they come in', () => {
        const stints = buildStints([lap(3, 'HARD'), lap(1, 'SOFT'), lap(2, 'SOFT')]);
        expect(stints.get(1)).toEqual([
            { compound: 'SOFT', firstLap: 1, lastLap: 2 },
            { compound: 'HARD', firstLap: 3, lastLap: 3 },
        ]);
    });

    it('starts a new stint on a new set of the same compound', () => {
        const stints = buildStints([
            lap(1, 'HARD', { isPitOutLap: true }),
            lap(2, 'HARD'),
            lap(3, 'HARD', { isPitOutLap: true }),
            lap(4, 'HARD'),
        ]);
        expect(stints.get(1)).toEqual([
            { compound: 'HARD', firstLap: 1, lastLap: 2 },
            { compound: 'HARD', firstLap: 3, lastLap: 4 },
        ]);
    });

    it('keeps drivers apart, and counts laps that were not timed', () => {
        const stints = buildStints([
            lap(1, 'SOFT', { lapDuration: undefined }),
            lap(2, 'SOFT'),
            lap(1, 'MEDIUM', { driverNumber: 4 }),
        ]);
        expect(stints.get(1)).toEqual([{ compound: 'SOFT', firstLap: 1, lastLap: 2 }]);
        expect(stints.get(4)).toEqual([{ compound: 'MEDIUM', firstLap: 1, lastLap: 1 }]);
    });

    it('says where the compound was not recorded', () => {
        expect(buildStints([lap(1), lap(2, 'UNKNOWN'), lap(3, 'SOFT')]).get(1)).toEqual([
            { compound: null, firstLap: 1, lastLap: 2 },
            { compound: 'SOFT', firstLap: 3, lastLap: 3 },
        ]);
    });
});
