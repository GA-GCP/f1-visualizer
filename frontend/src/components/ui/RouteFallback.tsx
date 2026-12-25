import { Box, Paper, Skeleton, Typography } from '@mui/material';
import React from 'react';
import { FONT_SIZE } from '../../theme/tokens';
import Placeholder, { PlaceholderText } from './Placeholder';

/**
 * Stands in for a page whose code is still on its way: a PageHeader and the first
 * panel under it. Rarely seen, because the pages are fetched during the intro.
 */
const RouteFallback: React.FC = () => (
    <Placeholder label="Loading">
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: { xs: 3, md: 4 } }}>
            <Skeleton variant="rounded" width={44} height={44} />
            <Box>
                <Typography
                    variant="h4"
                    component="p"
                    sx={{ fontSize: { xs: FONT_SIZE.lg, sm: FONT_SIZE.xl } }}
                >
                    <PlaceholderText>HEAD-TO-HEAD</PlaceholderText>
                </Typography>
                <Typography variant="body2">
                    <PlaceholderText>Lap times from past sessions</PlaceholderText>
                </Typography>
            </Box>
        </Box>
        <Paper sx={{ minHeight: '40vh' }} />
    </Placeholder>
);

export default RouteFallback;
