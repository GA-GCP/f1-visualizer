import { Box, Paper, Skeleton, Typography } from '@mui/material';
import React from 'react';
import { FONT_SIZE } from '../theme/tokens';
import {
    chartHeaderSx,
    legendItemSx,
    legendRowSx,
    legendSx,
    plotHeight,
    STINT_ROW,
    stintHeaderSx,
} from './lapChartLayout';
import Placeholder, { PlaceholderText } from './ui/Placeholder';

interface LapTimeChartPlaceholderProps {
    /** The chart's title, once it is known which session it is for. */
    title?: string;
    /** How many drivers its legend will name. */
    drivers: number;
}

/** Stands in for LapTimeChart, at the size it will have. */
const LapTimeChartPlaceholder: React.FC<LapTimeChartPlaceholderProps> = ({ title, drivers }) => (
    <Placeholder label="Loading lap times">
        <Paper sx={{ p: { xs: 2, md: 3 } }}>
            <Box sx={chartHeaderSx}>
                <Typography variant="h6" component="p">
                    <PlaceholderText>
                        {title ?? 'Lap times, 2025 Australian Grand Prix'}
                    </PlaceholderText>
                </Typography>
                <Typography variant="body2">
                    <PlaceholderText>Fastest lap 1:19.813 · VER, lap 43</PlaceholderText>
                </Typography>
            </Box>
            <Box sx={legendRowSx}>
                <Box sx={legendSx}>
                    {Array.from({ length: drivers }, (_, index) => (
                        <Skeleton
                            key={index}
                            variant="rounded"
                            width="100%"
                            sx={{ ...legendItemSx, borderColor: 'transparent' }}
                        >
                            <span>VER</span>
                        </Skeleton>
                    ))}
                </Box>
                {/* As tall as the switch it stands in for. */}
                <Typography variant="body2" sx={{ pl: 5, height: 24 }}>
                    <PlaceholderText>Include slow laps (40)</PlaceholderText>
                </Typography>
            </Box>
            <Skeleton variant="rounded" sx={{ height: plotHeight }} />
            <Typography variant="body2" component="div" sx={stintHeaderSx}>
                <PlaceholderText>Tyres, soft, medium, hard</PlaceholderText>
            </Typography>
            <Skeleton variant="rounded" height={drivers * STINT_ROW} />
            <Typography variant="caption" component="p" sx={{ mt: 1 }}>
                <PlaceholderText>
                    40 laps more than 7% off the session median (pit stops, safety car) are off the
                    scale and marked ▲ at the top.
                </PlaceholderText>
            </Typography>
            <Box sx={{ mt: 2, fontSize: FONT_SIZE.xs }}>
                <PlaceholderText>Lap times as a table</PlaceholderText>
            </Box>
        </Paper>
    </Placeholder>
);

export default LapTimeChartPlaceholder;
