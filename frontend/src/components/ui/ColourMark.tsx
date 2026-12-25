import { Box } from '@mui/material';
import React from 'react';

/**
 * A team's or a tyre's colour, as a dot beside the text it belongs to. The text
 * itself stays white: a colour the team chose can fall below the contrast text
 * needs, and how far below changes with every team.
 */
const ColourMark: React.FC<{ colour: string }> = ({ colour, ...chipIconProps }) => (
    <Box
        component="span"
        aria-hidden="true"
        // MUI's Chip places its icon by handing it a class name.
        {...chipIconProps}
        sx={{ width: 10, height: 10, flexShrink: 0, borderRadius: '50%', bgcolor: colour }}
    />
);

export default ColourMark;
