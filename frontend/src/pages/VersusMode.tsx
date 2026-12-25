import CompareArrowsRoundedIcon from '@mui/icons-material/CompareArrowsRounded';
import { Box, Chip, Grid, Typography, Paper } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import React, { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { queries } from '../api/queries';
import DriverSelector from '../components/selectors/DriverSelector';
import ColourMark from '../components/ui/ColourMark';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import PageHeader from '../components/ui/PageHeader';
import { RADAR_KEY, SOURCE_NOTE, TEAMS_MIN_HEIGHT } from '../components/versus/comparisonLayout';
import ComparisonPlaceholder from '../components/versus/ComparisonPlaceholder';
import RadarChart from '../components/versus/RadarChart';
import StatComparisonBar from '../components/versus/StatComparisonBar';
import { BORDER_SUBTLE } from '../theme/tokens';
import { pairColours } from '../utils/pairColours';
import type { DriverProfile } from '../api/referenceApi';

/**
 * Resolves one slot's driver from the URL parameter.
 *
 * `null` (absent) falls back to the default pairing; an empty string is a
 * deliberate clear and resolves to nothing.
 */
function resolveSlot(
    drivers: DriverProfile[],
    param: string | null,
    fallbackIndex: number,
): DriverProfile | null {
    if (drivers.length === 0) return null;
    if (param === null) return drivers[fallbackIndex] ?? null;
    return drivers.find((d) => String(d.id) === param) ?? null;
}

const VersusMode: React.FC = () => {
    // The pairing lives in the URL, so navigating to another tab and back — or
    // pressing the back button, or sharing the link — restores the comparison
    // instead of resetting it to the first two drivers.
    const [searchParams, setSearchParams] = useSearchParams();

    const driversQuery = useQuery(queries.drivers());
    const drivers = useMemo(() => driversQuery.data ?? [], [driversQuery.data]);

    const baseA = useMemo(
        () => resolveSlot(drivers, searchParams.get('a'), 0),
        [drivers, searchParams],
    );
    const baseB = useMemo(
        () => resolveSlot(drivers, searchParams.get('b'), 1),
        [drivers, searchParams],
    );

    // Query caches per driver id, so re-selecting a driver is instant and the
    // requests for the two slots run in parallel rather than the serial
    // await-then-await the initial load used to do.
    const statsA = useQuery({ ...queries.driverStats(baseA?.id ?? 0), enabled: baseA !== null });
    const statsB = useQuery({ ...queries.driverStats(baseB?.id ?? 0), enabled: baseB !== null });

    const handleDriverSelect = useCallback(
        (driver: DriverProfile | null, slot: 'A' | 'B') => {
            setSearchParams(
                (previous) => {
                    const next = new URLSearchParams(previous);
                    next.set(slot === 'A' ? 'a' : 'b', driver ? String(driver.id) : '');
                    return next;
                    // Picking a driver is not a navigation; it should not add a history
                    // entry the back button has to walk through.
                },
                { replace: true },
            );
        },
        [setSearchParams],
    );

    // Derived, not stored: a selection shows immediately with the roster's
    // static stats and upgrades in place when the dynamic ones land, instead of
    // holding the whole page on a skeleton until both requests resolve.
    const driverA = useMemo(
        () => (baseA ? { ...baseA, stats: statsA.data ?? baseA.stats } : null),
        [baseA, statsA.data],
    );
    const driverB = useMemo(
        () => (baseB ? { ...baseB, stats: statsB.data ?? baseB.stats } : null),
        [baseB, statsB.data],
    );

    // Teammates share a team colour; every series on the page draws with these
    // so the radar, bars, borders and chips stay distinguishable.
    const colours = useMemo(
        () => (driverA && driverB ? pairColours(driverA.teamColor, driverB.teamColor) : null),
        [driverA, driverB],
    );

    const header = (
        <PageHeader
            documentTitle="Head-to-head"
            title="HEAD-TO-HEAD"
            subtitle="Two drivers’ careers, side by side"
            icon={<CompareArrowsRoundedIcon />}
        />
    );

    if (driversQuery.isError) {
        return (
            <>
                {header}
                <ErrorState
                    title="Driver data unavailable"
                    message="The analysis service could not be reached, so the comparison cannot be built."
                    onRetry={() => void driversQuery.refetch()}
                />
            </>
        );
    }

    if (driversQuery.isPending) {
        return (
            <>
                {header}
                <ComparisonPlaceholder />
            </>
        );
    }

    const edge = (colour?: string) => `4px solid ${colour ?? BORDER_SUBTLE}`;

    return (
        <Box sx={{ pb: 4 }}>
            {header}
            <Grid container spacing={4} sx={{ mb: { xs: 3, md: 4 } }}>
                <Grid size={{ xs: 12, md: 6 }}>
                    <Paper
                        sx={{
                            p: 3,
                            borderLeft: edge(colours?.a),
                        }}
                    >
                        <DriverSelector
                            label="Driver A"
                            options={drivers}
                            value={driverA}
                            onChange={(d) => handleDriverSelect(d, 'A')}
                        />
                    </Paper>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                    <Paper
                        sx={{
                            p: 3,
                            borderRight: edge(colours?.b),
                        }}
                    >
                        <DriverSelector
                            label="Driver B"
                            options={drivers}
                            value={driverB}
                            onChange={(d) => handleDriverSelect(d, 'B')}
                        />
                    </Paper>
                </Grid>
            </Grid>

            {driverA && driverB && colours ? (
                <Grid container spacing={4}>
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
                            <Typography variant="h6" component="h2" gutterBottom>
                                Driver attributes
                            </Typography>
                            <RadarChart
                                driverA={driverA}
                                driverB={driverB}
                                colorA={colours.a}
                                colorB={colours.b}
                                dashedB={colours.bAdjusted}
                            />
                            <Box
                                component="ul"
                                aria-label="Legend"
                                sx={{ ...RADAR_KEY, listStyle: 'none' }}
                            >
                                {[
                                    { driver: driverA, colour: colours.a, dashed: false },
                                    {
                                        driver: driverB,
                                        colour: colours.b,
                                        dashed: colours.bAdjusted,
                                    },
                                ].map(({ driver, colour, dashed }) => (
                                    <Box
                                        component="li"
                                        key={driver.id}
                                        sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                                    >
                                        <Box
                                            aria-hidden="true"
                                            sx={{
                                                width: 22,
                                                height: 0,
                                                borderTop: `3px ${dashed ? 'dashed' : 'solid'} ${colour}`,
                                            }}
                                        />
                                        <Typography variant="subtitle1" component="span">
                                            {driver.code}
                                        </Typography>
                                        <Typography variant="body2" color="textSecondary">
                                            {driver.name}
                                        </Typography>
                                    </Box>
                                ))}
                            </Box>
                        </Paper>
                    </Grid>

                    <Grid size={{ xs: 12, md: 7 }}>
                        <Paper sx={{ p: 4, height: '100%' }}>
                            <Typography variant="h6" component="h2" sx={{ mb: 4 }}>
                                Career statistics
                            </Typography>

                            <StatComparisonBar
                                label="Race wins"
                                driverA={driverA}
                                driverB={driverB}
                                colorA={colours.a}
                                colorB={colours.b}
                                metric="wins"
                            />
                            <StatComparisonBar
                                label="Podium finishes"
                                driverA={driverA}
                                driverB={driverB}
                                colorA={colours.a}
                                colorB={colours.b}
                                metric="podiums"
                            />
                            <StatComparisonBar
                                label="Career points"
                                driverA={driverA}
                                driverB={driverB}
                                colorA={colours.a}
                                colorB={colours.b}
                                metric="totalPoints"
                            />
                            <StatComparisonBar
                                label="Races"
                                driverA={driverA}
                                driverB={driverB}
                                colorA={colours.a}
                                colorB={colours.b}
                                metric="totalRaces"
                            />
                            <StatComparisonBar
                                label="Best championship finish"
                                driverA={driverA}
                                driverB={driverB}
                                colorA={colours.a}
                                colorB={colours.b}
                                metric="bestChampionshipFinish"
                                invert
                            />

                            {/* Teams */}
                            <Box sx={{ mt: 4 }}>
                                <Typography
                                    variant="body2"
                                    color="textSecondary"
                                    sx={{ textAlign: 'center', mb: 2 }}
                                >
                                    Teams
                                </Typography>
                                <Grid container spacing={2} sx={{ minHeight: TEAMS_MIN_HEIGHT }}>
                                    <Grid size={{ xs: 6 }}>
                                        <Box
                                            sx={{
                                                display: 'flex',
                                                flexWrap: 'wrap',
                                                gap: 0.75,
                                                justifyContent: 'center',
                                            }}
                                        >
                                            {(driverA.stats.teamsDrivenFor ?? []).map((team) => (
                                                <Chip
                                                    key={team}
                                                    label={team}
                                                    size="small"
                                                    icon={<ColourMark colour={colours.a} />}
                                                />
                                            ))}
                                        </Box>
                                    </Grid>
                                    <Grid size={{ xs: 6 }}>
                                        <Box
                                            sx={{
                                                display: 'flex',
                                                flexWrap: 'wrap',
                                                gap: 0.75,
                                                justifyContent: 'center',
                                            }}
                                        >
                                            {(driverB.stats.teamsDrivenFor ?? []).map((team) => (
                                                <Chip
                                                    key={team}
                                                    label={team}
                                                    size="small"
                                                    icon={<ColourMark colour={colours.b} />}
                                                />
                                            ))}
                                        </Box>
                                    </Grid>
                                </Grid>
                            </Box>

                            {/* A source note, not an alert: the dashed box made it the
                            loudest element under the bars, and the copy named the
                            vendor rather than telling the reader anything. */}
                            <Typography
                                variant="caption"
                                component="p"
                                color="textSecondary"
                                sx={{ mt: 4, pt: 2, borderTop: `1px solid ${BORDER_SUBTLE}` }}
                            >
                                {SOURCE_NOTE}
                            </Typography>
                        </Paper>
                    </Grid>
                </Grid>
            ) : (
                <EmptyState
                    title={drivers.length < 2 ? 'No drivers to compare' : 'Choose two drivers'}
                    message={
                        drivers.length < 2
                            ? 'Drivers appear here once their results have been loaded.'
                            : 'Their attributes and career figures appear here side by side.'
                    }
                />
            )}
        </Box>
    );
};

export default VersusMode;
