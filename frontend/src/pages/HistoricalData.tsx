import StorageRoundedIcon from '@mui/icons-material/StorageRounded';
import { Box } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { m, AnimatePresence } from 'framer-motion';
import React, { useCallback, useMemo, ViewTransition } from 'react';
import { queries } from '../api/queries';
import LapTimeChart from '../components/LapTimeChart';
import LapTimeChartPlaceholder from '../components/LapTimeChartPlaceholder';
import SessionPicker from '../components/selectors/SessionPicker';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import PageHeader from '../components/ui/PageHeader';
import { useSelectedSession } from '../hooks/useSelectedSession';
import { DUR, fade } from '../theme/motion';
import { buildDriverColorMap, buildDriverLabelMap } from '../utils/chartScales';

const QUICK = { ...fade.transition, duration: DUR.fast };

/** How many drivers a race has, until its roster says: eleven teams from 2026. */
const gridSize = (year = 2025) => (year >= 2026 ? 22 : 20);

const HistoricalData: React.FC = () => {
    const {
        query: sessionsQuery,
        sessions,
        selected: selectedSession,
        select: setSelectedSession,
    } = useSelectedSession();

    const sessionKey = selectedSession?.sessionKey;
    // Two queries rather than one Promise.all, so each is cached and
    // invalidated on its own key.
    // `?? 0` rather than `!`: the query is disabled when there is no session, so
    // the value is never used — but an assertion here claims a guarantee that
    // only `enabled` provides, two lines apart, and nothing keeps them in step.
    const lapsQuery = useQuery({
        ...queries.sessionLaps(sessionKey ?? 0),
        enabled: sessionKey !== undefined,
    });
    const rosterQuery = useQuery({
        ...queries.sessionDrivers(sessionKey ?? 0),
        enabled: sessionKey !== undefined,
    });

    const laps = useMemo(() => lapsQuery.data ?? [], [lapsQuery.data]);
    const driverColorMap = useMemo(
        () => (rosterQuery.data ? buildDriverColorMap(rosterQuery.data.drivers) : {}),
        [rosterQuery.data],
    );
    const driverLabelMap = useMemo(
        () => (rosterQuery.data ? buildDriverLabelMap(rosterQuery.data.drivers) : {}),
        [rosterQuery.data],
    );

    const hasError = sessionsQuery.isError || lapsQuery.isError || rosterQuery.isError;
    const isLoading =
        sessionsQuery.isPending ||
        (sessionKey !== undefined && (lapsQuery.isPending || rosterQuery.isPending));

    const shown = hasError
        ? 'error'
        : isLoading
          ? 'placeholder'
          : laps.length === 0
            ? 'empty'
            : 'chart';
    const title = selectedSession
        ? `Lap times, ${selectedSession.year} ${selectedSession.meetingName}`
        : undefined;

    const retry = useCallback(() => {
        void sessionsQuery.refetch();
        void lapsQuery.refetch();
        void rosterQuery.refetch();
    }, [sessionsQuery, lapsQuery, rosterQuery]);

    return (
        <>
            <PageHeader
                documentTitle="Data vault"
                title="DATA VAULT"
                subtitle="Lap times from past sessions"
                icon={<StorageRoundedIcon />}
                actions={
                    // A fixed width overflowed a 375px viewport once the heading
                    // was beside it.
                    <Box sx={{ width: { xs: '100%', sm: 460 } }}>
                        <SessionPicker
                            sessions={sessions}
                            value={selectedSession}
                            onChange={setSelectedSession}
                            loading={sessionsQuery.isPending}
                            size="small"
                        />
                    </Box>
                }
            />

            {/* Choosing another session is a navigation, committed inside a
                transition, so the browser fades from what was there to what comes
                (theme/routeTransition.ts). Data arriving is not one, and framer
                fades that. initial={false}: whatever a page or a session opens
                on has been faded in already. */}
            <ViewTransition
                key={sessionKey ?? 'none'}
                enter="session-enter"
                exit="session-exit"
                default="none"
            >
                <div>
                    <AnimatePresence mode="wait" initial={false}>
                        <m.div key={shown} {...fade} transition={QUICK}>
                            {shown === 'error' && (
                                <ErrorState
                                    title="Session data unavailable"
                                    message="The analysis service could not be reached."
                                    onRetry={retry}
                                />
                            )}
                            {shown === 'placeholder' && (
                                <LapTimeChartPlaceholder
                                    title={title}
                                    drivers={
                                        rosterQuery.data?.drivers.length ??
                                        gridSize(selectedSession?.year)
                                    }
                                />
                            )}
                            {shown === 'empty' && (
                                <EmptyState
                                    title="No lap data for this session"
                                    message="Lap timings are only recorded for race sessions that have been ingested."
                                />
                            )}
                            {shown === 'chart' && (
                                <LapTimeChart
                                    data={laps}
                                    title={title}
                                    driverColorMap={driverColorMap}
                                    driverLabelMap={driverLabelMap}
                                />
                            )}
                        </m.div>
                    </AnimatePresence>
                </div>
            </ViewTransition>
        </>
    );
};

export default HistoricalData;
