/**
 * Motion tokens.
 *
 * There were 14 distinct durations and 8 easings scattered across components,
 * with MUI's own transition system left on its defaults — three uncoordinated
 * timing vocabularies in one app. Both systems are fed from here.
 *
 * Seconds, because that is framer's unit; CSS takes them through `ms`, and MUI's
 * milliseconds are derived in theme.ts, rather than written out a second time.
 *
 * Every duration in the app is one of these: eslint.config.js refuses a number
 * written anywhere else.
 */
export const DUR = {
    /** At once: what an animation takes for a reader who asked for no motion. */
    none: 0,
    /** A live value catching up with its feed; any longer and it would lag it. */
    tick: 0.1,
    fast: 0.15,
    base: 0.25,
    slow: 0.45,
    reveal: 0.6,
} as const;

export const EASE = {
    out: [0.2, 0.65, 0.3, 0.9],
    inOut: [0.4, 0, 0.2, 1],
    in: [0.4, 0, 1, 1],
} as const;

/** One lap of each endless loop the app has. There are no others. */
export const LOOP = {
    /** The backdrop's diagonal sweep, there and then back. */
    sweep: 2.5,
    /** The backdrop's glow. */
    glow: 3,
    /** The dot round the drawn circuit. */
    lap: 2.5,
    /** The glow behind the landing page's one button. */
    invite: 2.5,
    /** "Trying again" on the error screen. */
    retry: 1.5,
} as const;

/** When a drawn circuit starts, and how long it takes to draw. */
export interface CircuitTiming {
    delay: number;
    draw: number;
}

/** When the wordmark starts, and how far apart its letters come. */
export interface WordmarkTiming {
    delay: number;
    stagger: number;
}

/**
 * The intro after signing in. The limits are for all of it, the fade out
 * included; everything in it has come to rest by the minimum.
 */
export const INTRO = {
    /** Over by then if the app under it is ready. */
    minimum: 1.2,
    /** Over by then regardless: each page shows its own loading state. */
    maximum: 1.5,
    /** Over by then without its motion, for a reader who asked for none. */
    still: 0.5,
    exit: DUR.fast,
    circuit: { delay: 0.1, draw: 0.65 },
    wordmark: { delay: 0.2, stagger: 0.03 },
} as const;

/** The landing page's entrance. Its button comes first: it is what the page is for. */
export const LANDING = {
    button: 0.15,
    circuit: { delay: 0.4, draw: 2 },
    wordmark: { delay: 0.5, stagger: 0.06 },
    tagline: 1.5,
    footer: 3,
} as const;

export const SPRING = {
    /** The nav underline's FLIP transition. */
    snappy: { type: 'spring', stiffness: 500, damping: 35 },
} as const;

/** A CSS time, from one of the durations above. */
export const ms = (seconds: number) => `${Math.round(seconds * 1000)}ms`;

/** `cubic-bezier(...)` string for CSS and MUI, from the same array. */
export function cssEase(
    ease: readonly [number, number, number, number] | readonly number[],
): string {
    return `cubic-bezier(${ease.join(', ')})`;
}

// ── Reusable variants ──

export const fadeUp = {
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -12 },
    transition: { duration: DUR.base, ease: EASE.out },
} as const;

export const fade = {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: DUR.base, ease: EASE.out },
} as const;

/** The wordmark's letters, one after the other. */
export const wordmark = ({ delay, stagger }: WordmarkTiming) => ({
    hidden: {},
    visible: { transition: { staggerChildren: stagger, delayChildren: delay } },
});

export const wordmarkLetter = {
    hidden: { opacity: 0, y: 20, filter: 'blur(8px)' },
    visible: {
        opacity: 1,
        y: 0,
        filter: 'blur(0px)',
        transition: { duration: DUR.base, ease: EASE.out },
    },
} as const;

/** Staggered container/child pair for the telemetry readout reveal. */
export const staggerContainer = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.08 } },
} as const;

export const staggerItem = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: DUR.base } },
} as const;
