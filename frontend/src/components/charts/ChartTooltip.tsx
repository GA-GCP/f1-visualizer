import { Box } from '@mui/material';
import React from 'react';
import {
    BORDER_SUBTLE,
    FONT_SIZE,
    FONT_WEIGHT,
    OVERLAY_BG,
    OVERLAY_SHADOW,
} from '../../theme/tokens';

const WIDTH = 220;
/** Between the tooltip and what it is about. */
const GAP = 12;

interface ChartTooltipProps {
    /** What it is about, in pixels from the left of the chart. */
    x: number;
    top: number;
    /** The chart's width, which decides the side with room for it. */
    chartWidth: number;
    title: string;
    children: React.ReactNode;
    'data-testid'?: string;
}

/**
 * The values at one point of a chart, beside that point. Drawn for the eye: a
 * chart says the same to a screen reader in its own words.
 */
const ChartTooltip: React.FC<ChartTooltipProps> = ({
    x,
    top,
    chartWidth,
    title,
    children,
    ...rest
}) => {
    const onLeft = x + GAP + WIDTH > chartWidth;
    return (
        <Box
            {...rest}
            aria-hidden="true"
            sx={{
                position: 'absolute',
                // Over the rows a tall chart has under its plot.
                zIndex: 1,
                top,
                left: onLeft ? x - GAP : x + GAP,
                transform: onLeft ? 'translateX(-100%)' : 'none',
                width: WIDTH,
                pointerEvents: 'none',
                bgcolor: OVERLAY_BG,
                border: `1px solid ${BORDER_SUBTLE}`,
                borderRadius: 1,
                boxShadow: OVERLAY_SHADOW,
                p: 1,
                fontSize: FONT_SIZE.xs,
                fontVariantNumeric: 'tabular-nums',
            }}
        >
            <Box sx={{ color: 'text.secondary', fontWeight: FONT_WEIGHT.label, mb: 0.5 }}>
                {title}
            </Box>
            {children}
        </Box>
    );
};

export default ChartTooltip;
