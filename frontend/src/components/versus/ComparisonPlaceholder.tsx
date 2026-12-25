import { Box, Grid, Paper, Skeleton, Typography } from '@mui/material';
import React from 'react';
import { BORDER_SUBTLE } from '../../theme/tokens';
import Placeholder, { PlaceholderText } from '../ui/Placeholder';
import { RADAR_BOX, RADAR_KEY, SOURCE_NOTE, TEAMS_MIN_HEIGHT } from './comparisonLayout';

const STATISTICS = [
    'Race wins',
    'Podiums',
    'Career points',
    'Races',
    'Best championship finish',
] as const;

/** Stands in for the whole comparison, at the size it will have. */
const ComparisonPlaceholder: React.FC = () => (
    <Placeholder label="Loading the comparison">
        <Grid container spacing={4} sx={{ mb: { xs: 3, md: 4 } }}>
            {(['borderLeft', 'borderRight'] as const).map((edge) => (
                <Grid key={edge} size={{ xs: 12, md: 6 }}>
                    <Paper sx={{ p: 3, [edge]: `4px solid ${BORDER_SUBTLE}` }}>
                        <Skeleton variant="rounded" height={56} />
                    </Paper>
                </Grid>
            ))}
        </Grid>
        <Grid container spacing={4} sx={{ pb: 4 }}>
            <Grid size={{ xs: 12, md: 5 }}>
                <Paper
                    sx={{
                        p: 3,
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                    }}
                >
                    <Typography variant="h6" component="p" gutterBottom>
                        <PlaceholderText>Driver attributes</PlaceholderText>
                    </Typography>
                    <Box sx={{ ...RADAR_BOX, display: 'grid', placeItems: 'center' }}>
                        <Skeleton
                            variant="circular"
                            sx={{ width: 'auto', height: '80%', aspectRatio: '1' }}
                        />
                    </Box>
                    <Box sx={RADAR_KEY}>
                        {['VER  Max Verstappen', 'LEC  Charles Leclerc'].map((driver) => (
                            <Typography key={driver} variant="subtitle1" component="span">
                                <PlaceholderText>{driver}</PlaceholderText>
                            </Typography>
                        ))}
                    </Box>
                </Paper>
            </Grid>
            <Grid size={{ xs: 12, md: 7 }}>
                <Paper sx={{ p: 4, height: '100%' }}>
                    <Typography variant="h6" component="p" sx={{ mb: 4 }}>
                        <PlaceholderText>Career statistics</PlaceholderText>
                    </Typography>
                    {STATISTICS.map((label) => (
                        <Box key={label} sx={{ mb: 3 }}>
                            <Box
                                sx={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: 1,
                                    mb: 1,
                                }}
                            >
                                <Typography variant="h6" component="span">
                                    <PlaceholderText>100</PlaceholderText>
                                </Typography>
                                <Typography variant="body2">
                                    <PlaceholderText>{label}</PlaceholderText>
                                </Typography>
                                <Typography variant="h6" component="span">
                                    <PlaceholderText>100</PlaceholderText>
                                </Typography>
                            </Box>
                            <Skeleton variant="rounded" height={10} />
                        </Box>
                    ))}
                    <Box sx={{ mt: 4 }}>
                        <Typography variant="body2" sx={{ mb: 2 }}>
                            <PlaceholderText sx={{ mx: 'auto' }}>Teams</PlaceholderText>
                        </Typography>
                        <Box sx={{ minHeight: TEAMS_MIN_HEIGHT }} />
                    </Box>
                    <Typography
                        variant="caption"
                        component="p"
                        sx={{ mt: 4, pt: 2, borderTop: `1px solid ${BORDER_SUBTLE}` }}
                    >
                        <PlaceholderText>{SOURCE_NOTE}</PlaceholderText>
                    </Typography>
                </Paper>
            </Grid>
        </Grid>
    </Placeholder>
);

export default ComparisonPlaceholder;
