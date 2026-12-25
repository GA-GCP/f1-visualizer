/** What the comparison and its placeholder share, so nothing moves between them. */

/** The radar's own units. Wider than tall: the side labels need the room. */
export const RADAR_WIDTH = 560;
export const RADAR_HEIGHT = 430;

export const RADAR_BOX = {
    width: '100%',
    aspectRatio: `${RADAR_WIDTH} / ${RADAR_HEIGHT}`,
    maxHeight: 460,
} as const;

/** The radar's key. One driver to a line on a phone, whatever their names. */
export const RADAR_KEY = {
    m: 0,
    mt: 1,
    p: 0,
    display: 'flex',
    flexDirection: { xs: 'column', sm: 'row' },
    flexWrap: { sm: 'wrap' },
    justifyContent: 'center',
    columnGap: 3,
} as const;

/** Two rows of small chips, which is what most careers take. */
export const TEAMS_MIN_HEIGHT = 54;

export const SOURCE_NOTE =
    'Career figures come from the race-results warehouse. Attribute scores on the radar are on a 0–100 scale.';
