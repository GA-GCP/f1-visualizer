import { Box, type SxProps, Typography } from '@mui/material';
import React from 'react';
import ColourMark from '../ui/ColourMark';

interface KeyEntry {
    colour: string;
    /** Marked with a ring rather than a dot, as it is in the chart. */
    ring?: boolean;
    label: string;
    detail?: string;
}

interface ChartKeyProps {
    /** What the entries are, such as "Tyres". */
    label: string;
    entries: readonly KeyEntry[];
    sx?: SxProps;
}

/** What each colour in a chart stands for. */
const ChartKey: React.FC<ChartKeyProps> = ({ label, entries, sx }) => (
    <Box
        component="ul"
        aria-label={label}
        sx={{
            display: 'flex',
            flexWrap: 'wrap',
            columnGap: 2,
            m: 0,
            p: 0,
            listStyle: 'none',
            ...(sx as object),
        }}
    >
        {entries.map((entry, index) => (
            <Typography
                key={index}
                component="li"
                variant="body2"
                sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}
            >
                <ColourMark colour={entry.colour} ring={entry.ring} />
                {entry.label}
                {entry.detail && (
                    <Typography component="span" variant="body2" color="textSecondary">
                        {entry.detail}
                    </Typography>
                )}
            </Typography>
        ))}
    </Box>
);

export default ChartKey;
