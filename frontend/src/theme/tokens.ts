/**
 * Design tokens.
 *
 * There were 144 hard-coded hex literals across 41 distinct values in src, with
 * the brand red repeated in 16 places outside the theme — so a rebrand meant a
 * find-and-replace across the whole tree, and a missed one failed silently as a
 * slightly-wrong colour rather than as a build error.
 *
 * The canvas is why these are plain constants rather than only theme entries:
 * CircuitTrace draws with `ctx.strokeStyle`, which cannot read a `sx` value.
 */

// ── Brand ──
// Red has three jobs: the mark, the primary action and the current tab. It is
// never a heading or a value, where it read as a warning.
export const BRAND_RED = '#e10600';
/** ~4.9:1 on the dark surfaces, for a brand mark smaller than a heading. */
export const BRAND_RED_LIGHT = '#ff3b36';
/** The primary action, pressed or hovered. Darker, so white text stays readable. */
export const BRAND_RED_DARK = '#b80500';
/** The second stop of SHIMMER_GRADIENT. */
export const BRAND_RED_BRIGHT = '#ff3030';
/** Fill and edge of a mark drawn in brand red on a dark surface. */
export const BRAND_TINT = 'rgba(225,6,0,0.12)';
export const BRAND_TINT_STRONG = 'rgba(225,6,0,0.35)';

// ── Status ──
/** Errors and destructive actions: lighter and pinker than the brand, 5:1 or more on every surface. */
export const ERROR_RED = '#ff7a75';
/** A filled error surface, under white text. */
export const ERROR_RED_DARK = '#b3261e';
/** Reconnecting, and other states that may still right themselves. */
export const WARNING_AMBER = '#ffa726';
/** A filled warning surface, under white text. */
export const WARNING_AMBER_DARK = '#8f4e00';
/** Live, and the throttle trace. */
export const LIVE_GREEN = '#43b02a';
/** The brake trace, beside the throttle's green. */
export const BRAKE_RED = BRAND_RED_LIGHT;

// ── Surfaces ──
// Four that stack, each lighter than the one it sits on, and a well cut into a
// panel. Depth comes from these and from one border, not from shadows, which
// cannot be seen on a page this dark; only overlays cast one.
/** The page. */
export const APP_BG = '#101010';
/** Fields and the circuit canvas, set into a panel. */
export const CANVAS_BG = '#121212';
/** Panels. */
export const PAPER_BG = '#1e1e1e';
/** A control strip or card that stands above the panels beside it. */
export const PAPER_BG_RAISED = '#262626';
/** Menus, popups and dialogs: opaque, and lighter than any panel under them. */
export const OVERLAY_BG = '#2e2e2e';
export const OVERLAY_SHADOW = '0 8px 32px 0 rgba(0,0,0,0.5)';
/** The app bar, which the page scrolls under. */
export const APP_BAR_BG = 'rgba(0,0,0,0.8)';

/** The edge of every surface and field. */
export const BORDER_SUBTLE = '#333333';
/** The same edge hovered or selected. */
export const BORDER_STRONG = '#555555';

/** White washes over any surface: a resting fill, and the same one hovered. */
export const WASH = 'rgba(255,255,255,0.04)';
export const WASH_HOVER = 'rgba(255,255,255,0.08)';
/** The option in use in a list, once the pointer or the keyboard is on it. */
export const WASH_SELECTED = 'rgba(255, 255, 255, 0.16)';

/** The page scrollbar's thumb: 3.7:1 on its track, which is PAPER_BG. */
export const SCROLLBAR_THUMB = '#777777';

/** Corners, in pixels. `borderRadius: 1` in `sx` is the control radius. */
export const RADIUS_CONTROL = 4;
export const RADIUS_PANEL = 8;

// ── Text ──
export const TEXT_PRIMARY = '#ffffff';
export const TEXT_SECONDARY = 'rgba(255,255,255,0.7)';
/** 4.9:1 on OVERLAY_BG, the lightest surface: the floor for anything that is real copy. */
export const TEXT_DISABLED = 'rgba(255,255,255,0.6)';
/** Below 4.5:1: decorative ghost shapes only, never copy. */
export const TEXT_GHOST = 'rgba(255,255,255,0.3)';

// ── Tyre compounds ──
export type TyreCompound = 'SOFT' | 'MEDIUM' | 'HARD' | 'INTERMEDIATE' | 'WET';

export const COMPOUND_COLOURS: Record<TyreCompound, string> = {
    SOFT: BRAND_RED,
    MEDIUM: '#ffd700',
    HARD: '#ffffff',
    INTERMEDIATE: LIVE_GREEN,
    WET: '#2196f3',
};

/** Unknown compounds fall back to the wet blue rather than to nothing. */
export const COMPOUND_FALLBACK = COMPOUND_COLOURS.WET;

/** The colour timing screens use for a session's fastest lap; 5:1 or more on every surface. */
export const FASTEST_LAP_PURPLE = '#cc80ff';

/** Chart gridlines: visible against PAPER_BG without competing with the series. */
export const CHART_GRID = 'rgba(255,255,255,0.08)';
/** The crosshair, and a chart's outer ring or axis. */
export const CHART_GUIDE = 'rgba(255,255,255,0.35)';

/** Every driver on the circuit but the selected one. */
export const TRACE_GHOST_LINE = 'rgba(255, 255, 255, 0.1)';
export const TRACE_GHOST_DOT = 'rgba(255,255,255,0.3)';

/**
 * Used when a session roster carries no team colour. Each is at least 3:1
 * against CANVAS_BG so a chart line stays distinguishable.
 */
export const TEAM_FALLBACK_COLOURS = [
    BRAND_RED,
    '#00D2BE',
    '#3b6bff',
    '#FF8700',
    '#00a08a',
    '#5c8fb8',
    '#B6BABD',
    '#C92D4B',
    '#5E8FAA',
    '#27F4D2',
] as const;

// ── Type ──
export const FONT_FAMILY = '"Titillium Web", "Roboto", "Helvetica", "Arial", sans-serif';

/** Seven sizes: 12, 14, 16, 20, 28, 40 and 64 px. In rem, so they follow the reader's setting. */
export const FONT_SIZE = {
    /** Captions, chips and chart text. */
    xs: '0.75rem',
    /** Secondary copy and buttons. */
    sm: '0.875rem',
    /** Body copy and fields. */
    md: '1rem',
    /** Panel titles and secondary values. */
    lg: '1.25rem',
    /** Page titles. */
    xl: '1.75rem',
    /** The landing title on a phone. */
    xxl: '2.5rem',
    /** The landing title, and the one number a screen is about. */
    display: '4rem',
} as const;

/**
 * One weight per role. main.tsx loads these faces and the bold italic; a weight
 * that is not here has no font file, so the browser would substitute one.
 */
export const FONT_WEIGHT = {
    body: 400,
    /** Titles of panels, labels and buttons. */
    label: 600,
    /** Page titles and the wordmark, in italic, and headline numbers. */
    strong: 700,
} as const;

export const LETTER_SPACING = {
    /** Display sizes. */
    tight: '-0.02em',
    normal: 'normal',
    /** Page titles, the one place set in capitals. */
    wide: '0.05em',
} as const;

// ── Composite values ──
// Written here rather than inline so the brand colours appear once each.

/** Repeats once across a 200%-wide child, so translating -50% loops seamlessly. */
export const SHIMMER_GRADIENT =
    `linear-gradient(90deg, ${BRAND_RED} 0%, ${BRAND_RED_BRIGHT} 25%, ${BRAND_RED} 50%, ` +
    `${BRAND_RED_BRIGHT} 75%, ${BRAND_RED} 100%)`;

/** The wordmark's fill in the app bar. */
export const WORDMARK_GRADIENT = 'linear-gradient(45deg, #ffffff 30%, #999999 90%)';

/**
 * The light that sweeps across the landing page and the intro. Drawn at twice
 * the page in both axes and repeated once per axis, so moving it by exactly
 * -50% loops seamlessly.
 */
export const SWEEP_GRADIENT =
    'linear-gradient(135deg, ' +
    'transparent 0%, transparent 20%, rgba(225,6,0,0.06) 25%, transparent 30%, ' +
    'transparent 70%, rgba(225,6,0,0.06) 75%, transparent 80%, transparent 100%)';

/** The faint red light at the middle of the same two pages. */
export const BACKDROP_GLOW =
    'radial-gradient(circle at 50% 45%, rgba(225,6,0,0.05) 0%, transparent 60%)';

/** The soft red light behind the landing page's sign-in button. */
export const BRAND_GLOW = 'radial-gradient(ellipse, rgba(225,6,0,0.15) 0%, transparent 70%)';

/**
 * One letter's colour in the large wordmark, white fading to light grey across
 * the word. Set per letter, because a gradient clipped to each glyph leaves a
 * visible seam between italic letters.
 */
export function wordmarkLetterColour(index: number, count: number): string {
    const t = count > 1 ? index / (count - 1) : 0;
    const grey = Math.round(255 - t * 100);
    return `rgb(${grey}, ${grey}, ${grey})`;
}
