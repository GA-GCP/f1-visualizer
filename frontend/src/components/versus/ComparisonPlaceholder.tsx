import { Box, Grid, Paper, Skeleton, Typography } from '@mui/material';
import React from 'react';
import { BORDER_SUBTLE } from '../../theme/tokens';
import Placeholder, { PlaceholderText } from '../ui/Placeholder';
import {
    BAR_HEIGHT,
    keySx,
    panelSx,
    PLOT_HEIGHT,
    rowsSx,
    SOURCE_NOTE,
    sourceNoteSx,
    teamsSx,
} from './comparisonLayout';
import ComparisonRow from './ComparisonRow';

const ATTRIBUTES = ['Speed', 'Consistency', 'Aggression', 'Tyre management', 'Experience'];
const TOTALS = ['Race wins', 'Podium finishes', 'Career points', 'Races'];

const value = <PlaceholderText>100</PlaceholderText>;

const Heading: React.FC<{ children: string }> = ({ children }) => (
    <>
        <Typography variant="h6" component="p">
            <PlaceholderText>{children}</PlaceholderText>
        </Typography>
        <Box sx={{ ...keySx, display: 'flex' }}>
            {['VER Max Verstappen', 'LEC Charles Leclerc'].map((driver) => (
                <Typography key={driver} variant="body2">
                    <PlaceholderText>{driver}</PlaceholderText>
                </Typography>
            ))}
        </Box>
    </>
);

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
                <Paper sx={panelSx}>
                    <Heading>Driver attributes</Heading>
                    <Box sx={rowsSx}>
                        {ATTRIBUTES.map((label) => (
                            <ComparisonRow
                                key={label}
                                label={<PlaceholderText>{label}</PlaceholderText>}
                                a={value}
                                b={value}
                            >
                                <Skeleton variant="rounded" height={PLOT_HEIGHT} />
                            </ComparisonRow>
                        ))}
                    </Box>
                    <Typography variant="caption" component="p">
                        <PlaceholderText sx={{ width: '100%', maxWidth: 'none' }}>
                            0
                        </PlaceholderText>
                    </Typography>
                </Paper>
            </Grid>
            <Grid size={{ xs: 12, md: 7 }}>
                <Paper sx={panelSx}>
                    <Heading>Career statistics</Heading>
                    <Box sx={rowsSx}>
                        {TOTALS.map((label) => (
                            <ComparisonRow
                                key={label}
                                large
                                label={<PlaceholderText>{label}</PlaceholderText>}
                                a={value}
                                b={value}
                            >
                                <Skeleton variant="rounded" height={BAR_HEIGHT} />
                            </ComparisonRow>
                        ))}
                        <ComparisonRow
                            large
                            label={<PlaceholderText>Best championship finish</PlaceholderText>}
                            a={value}
                            b={value}
                        />
                    </Box>
                    <Box sx={{ mt: 3 }}>
                        <Typography variant="body2" sx={{ mb: 1 }}>
                            <PlaceholderText sx={{ mx: 'auto' }}>Teams</PlaceholderText>
                        </Typography>
                        <Box sx={teamsSx} />
                    </Box>
                    <Typography variant="caption" component="p" sx={sourceNoteSx}>
                        <PlaceholderText>{SOURCE_NOTE}</PlaceholderText>
                    </Typography>
                </Paper>
            </Grid>
        </Grid>
    </Placeholder>
);

export default ComparisonPlaceholder;
