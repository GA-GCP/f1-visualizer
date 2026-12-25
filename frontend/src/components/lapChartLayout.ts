/**
 * The measurements the lap chart and its placeholder share, so the one takes the
 * other's place without the page moving.
 */
import { FONT_WEIGHT } from '../theme/tokens';

/** Title on the left, the fastest lap on the right or, on a phone, under it. */
export const chartHeaderSx = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: 2,
    mb: 1.5,
} as const;

/** The drivers and the slow-lap switch. */
export const legendRowSx = {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 1,
    mb: 1.5,
} as const;

/**
 * A grid rather than a wrapping row: how many lines the drivers take then depends
 * on how many there are, and not on the width of their names.
 */
export const legendSx = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(64px, 1fr))',
    gap: 0.75,
    listStyle: 'none',
    m: 0,
    p: 0,
    flex: '1 1 280px',
} as const;

export const legendItemSx = {
    width: '100%',
    justifyContent: 'flex-start',
    gap: 0.75,
    px: 1,
    py: 0.5,
    borderRadius: 1,
    typography: 'caption',
    fontWeight: FONT_WEIGHT.label,
    border: '1px solid',
} as const;

export const plotHeight = { xs: 280, sm: 'clamp(320px, 36vw, 460px)' } as const;

/** The tyres' heading and key, on the plot's left edge. */
export const stintHeaderSx = {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 2,
    mt: 1,
    mb: 0.75,
} as const;

/** One driver's row of tyres, and the bar in it, in pixels. */
export const STINT_ROW = 18;
export const STINT_BAR = 14;
