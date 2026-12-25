export interface Bounds {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
}

/** Bounds nothing has been recorded in. */
export const emptyBounds = (): Bounds => ({
    minX: Infinity,
    maxX: -Infinity,
    minY: Infinity,
    maxY: -Infinity,
});

/**
 * World-to-canvas mapping held as affine constants.
 *
 * The render loop used to build two `d3.scaleLinear` objects per frame and call
 * them through a closure for every point of every driver. The maths is a
 * multiply and an add, so it is computed once when the bounds change and the
 * constants reused — the output is identical to the d3 scales it replaces.
 */
export interface Projection {
    /** Multiply-add constants: canvasX = x * scaleX + offsetX. */
    readonly scaleX: number;
    readonly offsetX: number;
    /** Negative scaleY, because canvas y grows downward and world y grows up. */
    readonly scaleY: number;
    readonly offsetY: number;
}

export const CIRCUIT_ASPECT_RATIO = 1.6;
export const CIRCUIT_PADDING = 40;

/** Fewest points a driver needs before their bounds can frame the circuit. */
export const MIN_FRAME_POINTS = 20;
/** Least the shorter side of the frame may be, as a share of the longer. */
const MIN_FRAME_ASPECT = 0.1;
/** Within this share of the longer side, an eased edge has arrived. */
const EASE_EPSILON = 0.001;
/** Most an eased edge may trail, as a share of the longer side: less than CIRCUIT_PADDING. */
const EASE_MAX_LAG = 0.04;

/**
 * Computes the bounding box of a whole recorded history at once, for a redraw from
 * scratch. The live trace grows its bounds with extendBounds instead.
 */
export function computeBounds(
    history: Record<number, { x: number; y: number }[]>,
    selectedDriverId: number | undefined,
): Bounds {
    const bounds = emptyBounds();

    if (selectedDriverId === undefined) return bounds;

    const driverHistory = history[selectedDriverId];
    if (!driverHistory) return bounds;

    for (const point of driverHistory) {
        bounds.minX = Math.min(bounds.minX, point.x);
        bounds.maxX = Math.max(bounds.maxX, point.x);
        bounds.minY = Math.min(bounds.minY, point.y);
        bounds.maxY = Math.max(bounds.maxY, point.y);
    }

    return bounds;
}

/** The bounds grown to take in a point: the same object if it is already inside. */
export function extendBounds(bounds: Bounds, x: number, y: number): Bounds {
    if (x >= bounds.minX && x <= bounds.maxX && y >= bounds.minY && y <= bounds.maxY) {
        return bounds;
    }
    return {
        minX: Math.min(bounds.minX, x),
        maxX: Math.max(bounds.maxX, x),
        minY: Math.min(bounds.minY, y),
        maxY: Math.max(bounds.maxY, y),
    };
}

/**
 * Whether the bounds say enough about the circuit to point the camera at.
 *
 * A driver's first points are a near-straight line, which any projection blows
 * up into a corner-to-corner diagonal and then rescales with every point that
 * follows. So the camera waits for a number of points and for the track to turn.
 */
export function isFramed(bounds: Bounds, pointCount: number): boolean {
    if (pointCount < MIN_FRAME_POINTS) return false;
    const spanX = bounds.maxX - bounds.minX;
    const spanY = bounds.maxY - bounds.minY;
    const longer = Math.max(spanX, spanY);
    return longer > 0 && Math.min(spanX, spanY) >= longer * MIN_FRAME_ASPECT;
}

/**
 * One frame of the camera's move from `from` towards `to`: an exponential
 * approach, so the pace is the same at any frame rate and a target that moves
 * on the way needs no restart. Returns `to` itself on arrival.
 *
 * The newest point is where the car is, so an edge the target has outgrown
 * trails it by no more than the canvas's padding: the car is always in view.
 */
export function easeBounds(
    from: Bounds,
    to: Bounds,
    elapsedMs: number,
    timeConstantMs: number,
): Bounds {
    const share = 1 - Math.exp(-elapsedMs / timeConstantMs);
    const ease = (a: number, b: number) => a + (b - a) * share;
    const longer = Math.max(to.maxX - to.minX, to.maxY - to.minY);
    const lag = longer * EASE_MAX_LAG;
    const next = {
        minX: ease(Math.min(from.minX, to.minX + lag), to.minX),
        maxX: ease(Math.max(from.maxX, to.maxX - lag), to.maxX),
        minY: ease(Math.min(from.minY, to.minY + lag), to.minY),
        maxY: ease(Math.max(from.maxY, to.maxY - lag), to.maxY),
    };
    const near = longer * EASE_EPSILON;
    const arrived =
        Math.abs(next.minX - to.minX) <= near &&
        Math.abs(next.maxX - to.maxX) <= near &&
        Math.abs(next.minY - to.minY) <= near &&
        Math.abs(next.maxY - to.maxY) <= near;
    return arrived ? to : next;
}

/**
 * Builds the world-to-canvas mapping for a set of bounds and a canvas size.
 *
 * One scale for both axes, the smaller of the two that fit, so a circuit keeps
 * its true shape; the track is centred on the axis with room to spare.
 *
 * Sizes are CSS pixels; the caller applies the devicePixelRatio transform.
 */
export function createProjection(
    bounds: Bounds,
    canvasWidth: number,
    canvasHeight: number,
    padding: number = CIRCUIT_PADDING,
): Projection {
    // A single recorded point gives a zero-width domain; nudge it so the
    // division stays finite.
    const spanX = bounds.maxX - bounds.minX || 0.001;
    const spanY = bounds.maxY - bounds.minY || 0.001;

    const scale = Math.min(
        (canvasWidth - 2 * padding) / spanX,
        (canvasHeight - 2 * padding) / spanY,
    );

    return {
        scaleX: scale,
        offsetX: canvasWidth / 2 - ((bounds.minX + bounds.maxX) / 2) * scale,
        scaleY: -scale,
        offsetY: canvasHeight / 2 + ((bounds.minY + bounds.maxY) / 2) * scale,
    };
}

/** Projects a world-space point to canvas pixels. */
export function projectPoint(
    x: number,
    y: number,
    projection: Projection,
): { sx: number; sy: number } {
    return {
        sx: x * projection.scaleX + projection.offsetX,
        sy: y * projection.scaleY + projection.offsetY,
    };
}
