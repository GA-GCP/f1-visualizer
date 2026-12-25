import CompareArrowsRoundedIcon from '@mui/icons-material/CompareArrowsRounded';
import { Box, Chip, Grid, Typography, Paper } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import React, { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { queries } from '../api/queries';
import ChartKey from '../components/charts/ChartKey';
import DriverSelector from '../components/selectors/DriverSelector';
import ColourMark from '../components/ui/ColourMark';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import PageHeader from '../components/ui/PageHeader';
import AttributeDotPlot from '../components/versus/AttributeDotPlot';
import {
    type Contender,
    keySx,
    panelSx,
    rowsSx,
    SOURCE_NOTE,
    sourceNoteSx,
    teamsSx,
} from '../components/versus/comparisonLayout';
import ComparisonPlaceholder from '../components/versus/ComparisonPlaceholder';
import ComparisonRow, { DriverValue } from '../components/versus/ComparisonRow';
import StatComparisonBar from '../components/versus/StatComparisonBar';
import { BORDER_SUBTLE } from '../theme/tokens';
import { pairColours } from '../utils/pairColours';
import type { DriverProfile } from '../api/referenceApi';

const TOTALS = [
    { metric: 'wins', label: 'Race wins' },
    { metric: 'podiums', label: 'Podium finishes' },
    { metric: 'totalPoints', label: 'Career points' },
    { metric: 'totalRaces', label: 'Races' },
] as const;

/** "P1", or a dash for a driver no championship has placed. */
const finishOf = ({ driver }: Contender) =>
    driver.stats.bestChampionshipFinish > 0 ? `P${driver.stats.bestChampionshipFinish}` : '—';

const keyOf = (a: Contender, b: Contender) =>
    [a, b].map(({ driver, colour }) => ({
        colour,
        ring: driver === b.driver,
        label: driver.code,
        detail: driver.name,
    }));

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

    // Teammates share a team colour; every mark on the page draws with these so
    // the plot, bars, borders and chips stay distinguishable.
    const [a, b] = useMemo((): [Contender, Contender] | [null, null] => {
        if (!driverA || !driverB) return [null, null];
        const colours = pairColours(driverA.teamColor, driverB.teamColor);
        return [
            { driver: driverA, colour: colours.a },
            { driver: driverB, colour: colours.b },
        ];
    }, [driverA, driverB]);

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
                            borderLeft: edge(a?.colour),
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
                            borderRight: edge(b?.colour),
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

            {a && b ? (
                <Grid container spacing={4}>
                    <Grid size={{ xs: 12, md: 5 }}>
                        <Paper sx={panelSx}>
                            <Typography variant="h6" component="h2">
                                Driver attributes
                            </Typography>
                            <ChartKey label="Drivers" entries={keyOf(a, b)} sx={keySx} />
                            <AttributeDotPlot a={a} b={b} />
                        </Paper>
                    </Grid>

                    <Grid size={{ xs: 12, md: 7 }}>
                        <Paper sx={panelSx}>
                            <Typography variant="h6" component="h2">
                                Career statistics
                            </Typography>
                            <ChartKey label="Drivers" entries={keyOf(a, b)} sx={keySx} />

                            <Box sx={rowsSx}>
                                {TOTALS.map(({ metric, label }) => (
                                    <StatComparisonBar
                                        key={metric}
                                        label={label}
                                        a={a}
                                        b={b}
                                        metric={metric}
                                    />
                                ))}
                                <ComparisonRow
                                    large
                                    label="Best championship finish"
                                    a={<DriverValue contender={a}>{finishOf(a)}</DriverValue>}
                                    b={
                                        <DriverValue contender={b} second>
                                            {finishOf(b)}
                                        </DriverValue>
                                    }
                                />
                            </Box>

                            {/* Teams */}
                            <Box sx={{ mt: 3 }}>
                                <Typography
                                    variant="body2"
                                    color="textSecondary"
                                    sx={{ textAlign: 'center', mb: 1 }}
                                >
                                    Teams
                                </Typography>
                                <Box sx={teamsSx}>
                                    {[a, b].map((contender) => (
                                        <Box
                                            key={contender === a ? 'a' : 'b'}
                                            sx={{
                                                display: 'flex',
                                                flexWrap: 'wrap',
                                                alignContent: 'flex-start',
                                                gap: 0.75,
                                                justifyContent:
                                                    contender === a ? 'flex-start' : 'flex-end',
                                            }}
                                        >
                                            {contender.driver.stats.teamsDrivenFor.map((team) => (
                                                <Chip
                                                    key={team}
                                                    label={team}
                                                    size="small"
                                                    icon={
                                                        <ColourMark
                                                            colour={contender.colour}
                                                            ring={contender === b}
                                                        />
                                                    }
                                                />
                                            ))}
                                        </Box>
                                    ))}
                                </Box>
                            </Box>

                            {/* A source note, not an alert: the dashed box made it the
                            loudest element under the bars, and the copy named the
                            vendor rather than telling the reader anything. */}
                            <Typography
                                variant="caption"
                                component="p"
                                color="textSecondary"
                                sx={sourceNoteSx}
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
