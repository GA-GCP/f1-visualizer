import { lab } from 'd3';
import { describe, expect, it } from 'vitest';
import { pairColours } from '../pairColours';

const deltaE = (x: string, y: string) => {
    const p = lab(x);
    const q = lab(y);
    return Math.hypot(p.l - q.l, p.a - q.a, p.b - q.b);
};

describe('pairColours', () => {
    it('keeps two distinct team colours as they are', () => {
        expect(pairColours('#3671C6', '#E80020')).toEqual({
            a: '#3671C6',
            b: '#E80020',
            bAdjusted: false,
        });
    });

    it('separates teammates who share a colour', () => {
        const { a, b, bAdjusted } = pairColours('#E80020', '#E80020');

        expect(a).toBe('#E80020');
        expect(bAdjusted).toBe(true);
        expect(deltaE(a, b)).toBeGreaterThan(20);
    });

    it('separates a near-white pair by darkening rather than clipping at white', () => {
        const { a, b, bAdjusted } = pairColours('#ffffff', '#f4f4f4');

        expect(bAdjusted).toBe(true);
        expect(deltaE(a, b)).toBeGreaterThan(20);
    });
});
