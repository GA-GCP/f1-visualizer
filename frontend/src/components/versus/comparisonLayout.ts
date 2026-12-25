/** What the comparison and its placeholder share, so nothing moves between them. */
import type { DriverProfile } from '@/api/referenceApi';
import { BORDER_SUBTLE } from '../../theme/tokens';

/** One of the two drivers, and the colour every mark of theirs is drawn in. */
export interface Contender {
    driver: DriverProfile;
    colour: string;
}

/** Both panels: their rows start level, and share the height of the taller. */
export const panelSx = {
    p: 3,
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
} as const;

/** The panel's key. One driver to a line on a phone, whatever their names. */
export const keySx = {
    flexDirection: { xs: 'column', sm: 'row' },
    justifyContent: 'space-between',
    mt: 1,
    mb: 3,
} as const;

/** A panel's rows, spread over what height it has to spare. */
export const rowsSx = {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: 2,
} as const;

/** The dot plot's line, and the room its end marks need on either side of it. */
export const PLOT_HEIGHT = 20;
export const PLOT_INSET = '10px';

export const BAR_HEIGHT = 6;

export const teamsSx = {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 2,
    /** Two rows of small chips, which is what most careers take. */
    minHeight: 54,
} as const;

/** At the foot of its panel. */
export const sourceNoteSx = {
    mt: 2,
    pt: 2,
    borderTop: `1px solid ${BORDER_SUBTLE}`,
} as const;

export const SOURCE_NOTE =
    'Career figures come from the race-results warehouse. Attributes are scored from 0 to 100.';
