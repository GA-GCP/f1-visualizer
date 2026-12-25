import { describe, expect, it } from 'vitest';
import { formatLapTime } from '../lapTime';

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
