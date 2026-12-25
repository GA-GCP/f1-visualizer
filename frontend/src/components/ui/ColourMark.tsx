import { Box } from '@mui/material';
import React from 'react';

interface ColourMarkProps {
    colour: string;
    /** A ring rather than a dot, for the second of two that may share a colour. */
    ring?: boolean;
}

/**
 * A team's or a tyre's colour, as a dot beside the text it belongs to. The text
 * itself stays white: a colour the team chose can fall below the contrast text
 * needs, and how far below changes with every team.
 */
const ColourMark: React.FC<ColourMarkProps> = ({ colour, ring = false, ...chipIconProps }) => (
    <Box
        component="span"
        aria-hidden="true"
        // MUI's Chip places its icon by handing it a class name.
        {...chipIconProps}
        sx={{
            width: 10,
            height: 10,
            flexShrink: 0,
            borderRadius: '50%',
            ...(ring ? { border: '3px solid', borderColor: colour } : { bgcolor: colour }),
        }}
    />
);

export default ColourMark;
