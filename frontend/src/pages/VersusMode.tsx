import CompareArrowsRoundedIcon from '@mui/icons-material/CompareArrowsRounded';
import { Box, Chip, Grid, Typography, Paper } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import React, { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { queries } from '../api/queries';
import HeadToHeadLoader from '../components/HeadToHeadLoader';
import DriverSelector from '../components/selectors/DriverSelector';
import ErrorState from '../components/ui/ErrorState';
import PageHeader from '../components/ui/PageHeader';
import RadarChart from '../components/versus/RadarChart';
import StatComparisonBar from '../components/versus/StatComparisonBar';
import { BORDER_SUBTLE, PAPER_BG } from '../theme/tokens';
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
            documentTitle="Head-to-Head"
            title="HEAD-TO-HEAD"
            subtitle="Career Comparison Engine"
            icon={<CompareArrowsRoundedIcon />}
        />
    );

    // The header stays put across loading, error and loaded: it used to live
    // in both the ghost loader and the page, centred, so it re-rendered (and
    // the eye re-read it) when the data landed.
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

    if (!driverA || !driverB || !colours) {
        return (
            <>
                {header}
                <HeadToHeadLoader />
            </>
        );
    }

    return (
        <Box sx={{ pb: 4 }}>
            {header}
            <Grid container spacing={4} sx={{ mb: { xs: 3, md: 4 } }}>
                <Grid size={{ xs: 12, md: 6 }}>
                    <Paper
                        sx={{
                            p: 3,
                            bgcolor: PAPER_BG,
                            borderLeft: `4px solid ${colours.a}`,
                        }}
                    >
                        <DriverSelector
                            label="DRIVER A"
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
                            bgcolor: PAPER_BG,
                            borderRight: `4px solid ${colours.b}`,
                        }}
                    >
                        <DriverSelector
                            label="DRIVER B"
                            options={drivers}
                            value={driverB}
                            onChange={(d) => handleDriverSelect(d, 'B')}
                        />
                    </Paper>
                </Grid>
            </Grid>

            <Grid container spacing={4}>
                <Grid size={{ xs: 12, md: 5 }}>
                    <Paper
                        sx={{
                            p: 3,
                            bgcolor: PAPER_BG,
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                        }}
                    >
                        <Typography variant="h6" component="h2" color="text.secondary" gutterBottom>
                            ATTRIBUTE MAPPING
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
                            sx={{
                                listStyle: 'none',
                                m: 0,
                                mt: 1,
                                p: 0,
                                display: 'flex',
                                flexWrap: 'wrap',
                                justifyContent: 'center',
                                gap: 3,
                            }}
                        >
                            {[
                                { driver: driverA, colour: colours.a, dashed: false },
                                { driver: driverB, colour: colours.b, dashed: colours.bAdjusted },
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
                                    <Typography sx={{ color: colour, fontWeight: 'bold' }}>
                                        {driver.code}
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary">
                                        {driver.name}
                                    </Typography>
                                </Box>
                            ))}
                        </Box>
                    </Paper>
                </Grid>

                <Grid size={{ xs: 12, md: 7 }}>
                    <Paper sx={{ p: 4, bgcolor: PAPER_BG, height: '100%' }}>
                        <Typography
                            variant="h6"
                            component="h2"
                            color="text.secondary"
                            gutterBottom
                            sx={{ mb: 4 }}
                        >
                            CAREER STATISTICS
                        </Typography>

                        <StatComparisonBar
                            label="Race Wins"
                            driverA={driverA}
                            driverB={driverB}
                            colorA={colours.a}
                            colorB={colours.b}
                            metric="wins"
                        />
                        <StatComparisonBar
                            label="Podium Finishes"
                            driverA={driverA}
                            driverB={driverB}
                            colorA={colours.a}
                            colorB={colours.b}
                            metric="podiums"
                        />
                        <StatComparisonBar
                            label="Total Career Points"
                            driverA={driverA}
                            driverB={driverB}
                            colorA={colours.a}
                            colorB={colours.b}
                            metric="totalPoints"
                        />
                        <StatComparisonBar
                            label="Total Races"
                            driverA={driverA}
                            driverB={driverB}
                            colorA={colours.a}
                            colorB={colours.b}
                            metric="totalRaces"
                        />
                        <StatComparisonBar
                            label="Best Championship Finish"
                            driverA={driverA}
                            driverB={driverB}
                            colorA={colours.a}
                            colorB={colours.b}
                            metric="bestChampionshipFinish"
                            invert
                        />

                        {/* Teams Driven For */}
                        <Box sx={{ mt: 4 }}>
                            <Typography
                                variant="body2"
                                color="text.secondary"
                                sx={{ textTransform: 'uppercase', textAlign: 'center', mb: 2 }}
                            >
                                Teams Driven For
                            </Typography>
                            <Grid container spacing={2}>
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
                                                sx={{
                                                    bgcolor: 'rgba(255,255,255,0.06)',
                                                    color: colours.a,
                                                    borderColor: colours.a,
                                                    border: '1px solid',
                                                    fontSize: '0.7rem',
                                                }}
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
                                                sx={{
                                                    bgcolor: 'rgba(255,255,255,0.06)',
                                                    color: colours.b,
                                                    borderColor: colours.b,
                                                    border: '1px solid',
                                                    fontSize: '0.7rem',
                                                }}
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
                            color="text.secondary"
                            sx={{ mt: 4, pt: 2, borderTop: `1px solid ${BORDER_SUBTLE}` }}
                        >
                            Career figures come from the race-results warehouse. Attribute scores on
                            the radar are on a 0–100 scale.
                        </Typography>
                    </Paper>
                </Grid>
            </Grid>
        </Box>
    );
};

export default VersusMode;
