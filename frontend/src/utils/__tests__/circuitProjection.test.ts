import * as fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import {
    computeBounds,
    createProjection,
    easeBounds,
    emptyBounds,
    extendBounds,
    isFramed,
    projectPoint,
    CIRCUIT_ASPECT_RATIO,
    CIRCUIT_PADDING,
    MIN_FRAME_POINTS,
    type Bounds,
} from '../circuitProjection';

describe('computeBounds', () => {
    it('returns Infinity bounds when history is empty', () => {
        const bounds = computeBounds({}, 1);
        expect(bounds.minX).toBe(Infinity);
        expect(bounds.maxX).toBe(-Infinity);
        expect(bounds.minY).toBe(Infinity);
        expect(bounds.maxY).toBe(-Infinity);
    });

    it('returns Infinity bounds when selectedDriverId is undefined', () => {
        const history = { 1: [{ x: 10, y: 20 }] };
        const bounds = computeBounds(history, undefined);
        expect(bounds.minX).toBe(Infinity);
        expect(bounds.maxX).toBe(-Infinity);
    });

    it('returns correct bounds for a single point', () => {
        const history = { 1: [{ x: 5, y: 10 }] };
        const bounds = computeBounds(history, 1);
        expect(bounds.minX).toBe(5);
        expect(bounds.maxX).toBe(5);
        expect(bounds.minY).toBe(10);
        expect(bounds.maxY).toBe(10);
    });

    it('returns correct bounds for multiple points', () => {
        const history = {
            1: [
                { x: 0, y: 0 },
                { x: 100, y: 200 },
                { x: -50, y: 50 },
            ],
        };
        const bounds = computeBounds(history, 1);
        expect(bounds.minX).toBe(-50);
        expect(bounds.maxX).toBe(100);
        expect(bounds.minY).toBe(0);
        expect(bounds.maxY).toBe(200);
    });

    it('only uses the selected driver, ignoring others', () => {
        const history = {
            1: [
                { x: 0, y: 0 },
                { x: 10, y: 10 },
            ],
            2: [
                { x: -999, y: -999 },
                { x: 999, y: 999 },
            ],
        };
        const bounds = computeBounds(history, 1);
        expect(bounds.minX).toBe(0);
        expect(bounds.maxX).toBe(10);
        expect(bounds.minY).toBe(0);
        expect(bounds.maxY).toBe(10);
    });

    it('returns Infinity bounds when selected driver has no history entry', () => {
        const history = { 1: [{ x: 5, y: 5 }] };
        const bounds = computeBounds(history, 99);
        expect(bounds.minX).toBe(Infinity);
        expect(bounds.maxX).toBe(-Infinity);
    });
});

describe('createProjection', () => {
    it('fills the axis that limits the scale and centres the track on the other', () => {
        const bounds = { minX: 0, maxX: 100, minY: 0, maxY: 50 };
        const canvasWidth = 400;
        const canvasHeight = 300;

        const projection = createProjection(bounds, canvasWidth, canvasHeight);

        // 320 px for 100 units across and 220 px for 50 up: the width limits it.
        // x: [minX, maxX] -> [padding, width - padding]
        expect(projectPoint(0, 0, projection).sx).toBeCloseTo(CIRCUIT_PADDING);
        expect(projectPoint(100, 0, projection).sx).toBeCloseTo(canvasWidth - CIRCUIT_PADDING);
        // y at the same 3.2 px a unit is 160 px tall, with 70 px left above and
        // below. It is flipped: the domain minimum is nearer the bottom.
        expect(projectPoint(0, 0, projection).sy).toBeCloseTo(230);
        expect(projectPoint(0, 50, projection).sy).toBeCloseTo(70);
    });

    it('keeps the shape of any track: one scale, inside the padding, centred', async () => {
        const coordinate = fc.double({ min: -20_000, max: 20_000, noNaN: true });
        const span = fc.double({ min: 1, max: 20_000, noNaN: true });
        await fc.assert(
            fc.property(
                coordinate,
                coordinate,
                span,
                span,
                fc.integer({ min: 200, max: 2000 }),
                (minX, minY, spanX, spanY, width) => {
                    const height = Math.round(width / CIRCUIT_ASPECT_RATIO);
                    const bounds = { minX, maxX: minX + spanX, minY, maxY: minY + spanY };
                    const projection = createProjection(bounds, width, height);
                    expect(projection.scaleY).toBe(-projection.scaleX);

                    const low = projectPoint(bounds.minX, bounds.minY, projection);
                    const high = projectPoint(bounds.maxX, bounds.maxY, projection);
                    expect(low.sx).toBeGreaterThanOrEqual(CIRCUIT_PADDING - 0.01);
                    expect(high.sy).toBeGreaterThanOrEqual(CIRCUIT_PADDING - 0.01);
                    expect((low.sx + high.sx) / 2).toBeCloseTo(width / 2, 3);
                    expect((low.sy + high.sy) / 2).toBeCloseTo(height / 2, 3);
                },
            ),
        );
    });

    it('stays finite when a single point gives a zero-width domain', () => {
        const bounds = { minX: 10, maxX: 10, minY: 0, maxY: 100 };

        const projection = createProjection(bounds, 400, 300);

        expect(Number.isFinite(projectPoint(10, 0, projection).sx)).toBe(true);
    });

    it('stays finite when a single point gives a zero-height domain', () => {
        const bounds = { minX: 0, maxX: 100, minY: 5, maxY: 5 };

        const projection = createProjection(bounds, 400, 300);

        expect(Number.isFinite(projectPoint(0, 5, projection).sy)).toBe(true);
    });

    it('respects a custom padding value', () => {
        const bounds = { minX: 0, maxX: 10, minY: 0, maxY: 10 };
        const customPadding = 10;

        const projection = createProjection(bounds, 200, 200, customPadding);

        expect(projectPoint(0, 0, projection).sx).toBeCloseTo(customPadding);
        expect(projectPoint(10, 0, projection).sx).toBeCloseTo(200 - customPadding);
    });

    it('is a pure affine mapping, so it can be reused across frames', () => {
        // The point of replacing the d3 scales: no per-frame allocation, and the
        // same constants give the same answer every time.
        const bounds = { minX: 0, maxX: 100, minY: 0, maxY: 100 };
        const projection = createProjection(bounds, 500, 500, 0);

        const midpoint = projectPoint(50, 50, projection);
        expect(projectPoint(50, 50, projection)).toEqual(midpoint);
        // Linear: doubling the distance from the origin doubles the offset.
        expect(projectPoint(100, 0, projection).sx - projectPoint(0, 0, projection).sx).toBeCloseTo(
            2 * (projectPoint(50, 0, projection).sx - projectPoint(0, 0, projection).sx),
        );
    });
});

describe('projectPoint', () => {
    it('maps a world-space point to pixel coordinates', () => {
        const bounds: Bounds = { minX: 0, maxX: 100, minY: 0, maxY: 100 };
        const projection = createProjection(bounds, 500, 500, 0);

        const { sx, sy } = projectPoint(50, 50, projection);
        expect(sx).toBeCloseTo(250);
        expect(sy).toBeCloseTo(250);
    });

    it('maps the domain origin to the range start', () => {
        const bounds: Bounds = { minX: 0, maxX: 100, minY: 0, maxY: 100 };
        const projection = createProjection(bounds, 500, 500, 0);

        const { sx, sy } = projectPoint(0, 0, projection);
        expect(sx).toBeCloseTo(0);
        expect(sy).toBeCloseTo(500); // y is inverted
    });

    it('maps the domain maximum to the range end', () => {
        const bounds: Bounds = { minX: 0, maxX: 100, minY: 0, maxY: 100 };
        const projection = createProjection(bounds, 500, 500, 0);

        const { sx, sy } = projectPoint(100, 100, projection);
        expect(sx).toBeCloseTo(500);
        expect(sy).toBeCloseTo(0); // y is inverted
    });
});

describe('isFramed', () => {
    const square: Bounds = { minX: 0, maxX: 100, minY: 0, maxY: 100 };

    it('waits for enough points', () => {
        expect(isFramed(square, MIN_FRAME_POINTS - 1)).toBe(false);
        expect(isFramed(square, MIN_FRAME_POINTS)).toBe(true);
    });

    it('is false for bounds nothing has been recorded in', () => {
        expect(isFramed(emptyBounds(), 1000)).toBe(false);
    });

    it('is false for a car that has not moved, however long it has been recorded', () => {
        expect(isFramed({ minX: 5, maxX: 5, minY: 5, maxY: 5 }, 1000)).toBe(false);
    });

    it('is false for a straight, until the track turns', () => {
        expect(isFramed({ minX: 0, maxX: 1000, minY: 0, maxY: 99 }, 1000)).toBe(false);
        expect(isFramed({ minX: 0, maxX: 1000, minY: 0, maxY: 100 }, 1000)).toBe(true);
        expect(isFramed({ minX: 0, maxX: 100, minY: 0, maxY: 1000 }, 1000)).toBe(true);
    });
});

describe('extendBounds', () => {
    it('grows to take in a point, and only as far as it', () => {
        const first = extendBounds(emptyBounds(), 5, 10);
        expect(first).toEqual({ minX: 5, maxX: 5, minY: 10, maxY: 10 });
        expect(extendBounds(first, -5, 12)).toEqual({ minX: -5, maxX: 5, minY: 10, maxY: 12 });
        // The bounds passed in are left as they were.
        expect(first.maxY).toBe(10);
    });

    it('returns the same object for a point already inside', () => {
        // The camera compares by identity to tell whether it has settled.
        const bounds: Bounds = { minX: 0, maxX: 10, minY: 0, maxY: 10 };
        expect(extendBounds(bounds, 5, 5)).toBe(bounds);
        expect(extendBounds(bounds, 10, 0)).toBe(bounds);
    });
});

describe('easeBounds', () => {
    const from: Bounds = { minX: 0, maxX: 100, minY: 0, maxY: 100 };
    const to: Bounds = { minX: -100, maxX: 300, minY: 0, maxY: 200 };

    it('moves every edge part of the way, never past it', () => {
        const next = easeBounds(from, to, 16, 100);
        expect(next.minX).toBeLessThan(from.minX);
        expect(next.minX).toBeGreaterThan(to.minX);
        expect(next.maxX).toBeGreaterThan(from.maxX);
        expect(next.maxX).toBeLessThan(to.maxX);
        expect(next.minY).toBe(0);
    });

    it('covers the same ground in one long frame as in many short ones', () => {
        let stepped = from;
        for (let i = 0; i < 10; i++) stepped = easeBounds(stepped, to, 10, 100);
        const once = easeBounds(from, to, 100, 100);
        expect(stepped.maxX).toBeCloseTo(once.maxX, 6);
    });

    it('arrives: it returns the target itself once within a thousandth of it', () => {
        let bounds = from;
        let frames = 0;
        while (bounds !== to && frames < 1000) {
            bounds = easeBounds(bounds, to, 16, 100);
            frames++;
        }
        expect(bounds).toBe(to);
        expect(frames).toBeLessThan(60);
    });

    it('keeps a car at the edge of a fast-growing circuit on the canvas', () => {
        // One frame, however short, from far too small a frame.
        const camera = easeBounds(from, to, 0, 100);
        for (const width of [320, 800]) {
            const height = width / CIRCUIT_ASPECT_RATIO;
            const projection = createProjection(camera, width, height);
            const corner = projectPoint(to.maxX, to.minY, projection);
            const opposite = projectPoint(to.minX, to.maxY, projection);
            const dot = 6;
            expect(corner.sx).toBeLessThanOrEqual(width - dot);
            expect(corner.sy).toBeLessThanOrEqual(height - dot);
            expect(opposite.sx).toBeGreaterThanOrEqual(dot);
            expect(opposite.sy).toBeGreaterThanOrEqual(dot);
        }
    });
});
