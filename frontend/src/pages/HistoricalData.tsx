import StorageRoundedIcon from '@mui/icons-material/StorageRounded';
import { Box } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { m, AnimatePresence } from 'framer-motion';
import React, { useCallback, useMemo } from 'react';
import { queries } from '../api/queries';
import DataVaultLoader from '../components/DataVaultLoader';
import LapTimeChart from '../components/LapTimeChart';
import SessionPicker from '../components/selectors/SessionPicker';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import PageHeader from '../components/ui/PageHeader';
import { useSelectedSession } from '../hooks/useSelectedSession';
import { DUR, EASE } from '../theme/motion';
import { buildDriverColorMap, buildDriverLabelMap } from '../utils/chartScales';

const FADE = { duration: DUR.fast, ease: EASE.out };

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

            {/* initial={false}: the route transition already fades the page in,
                so a mount fade here stacked a second, later fade under it and
                the content arrived visibly after the header. Only changes after
                mount (loader → chart, a new session) animate. */}
            <AnimatePresence mode="wait" initial={false}>
                {hasError ? (
                    <m.div
                        key="error"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={FADE}
                    >
                        <ErrorState
                            title="Session data unavailable"
                            message="The analysis service could not be reached."
                            onRetry={retry}
                        />
                    </m.div>
                ) : isLoading ? (
                    <m.div
                        key="loader"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={FADE}
                    >
                        <DataVaultLoader />
                    </m.div>
                ) : (
                    <m.div
                        key="chart"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={FADE}
                    >
                        {laps.length === 0 ? (
                            <EmptyState
                                title="No lap data for this session"
                                message="Lap timings are only recorded for race sessions that have been ingested."
                            />
                        ) : (
                            <LapTimeChart
                                data={laps}
                                title={
                                    selectedSession
                                        ? `Lap times, ${selectedSession.year} ${selectedSession.meetingName}`
                                        : undefined
                                }
                                driverColorMap={driverColorMap}
                                driverLabelMap={driverLabelMap}
                            />
                        )}
                    </m.div>
                )}
            </AnimatePresence>
        </>
    );
};

export default HistoricalData;
