import SensorsRoundedIcon from '@mui/icons-material/SensorsRounded';
import { Box, Paper, Grid, Snackbar, Alert, Button, CircularProgress } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { m, AnimatePresence } from 'framer-motion';
import React, { useMemo, useState, useRef, useCallback } from 'react';
import { pauseSimulation } from '../api/ingestionApi';
import { rosterToDriverProfiles } from '../api/mappers';
import { queries } from '../api/queries';
import { retryStompConnection } from '../api/stompClient';
import { useUser } from '../context/UserContext';
import LiveTelemetryPanel from '../features/live/LiveTelemetryPanel';
import { useRaceSession } from '../features/live/useRaceSession';
import { useLocation } from '../hooks/useLocation';
import { createLogger } from '../lib/logger';
import { useConnectionStatus } from '../realtime/useConnectionStatus';
import { DUR, EASE } from '../theme/motion';
import CircuitTrace from './CircuitTrace';
import MediaController from './MediaController';
import DriverSelector from './selectors/DriverSelector';
import SessionControlPanel from './selectors/SessionControlPanel';
import FeedStatus from './ui/FeedStatus';
import PageHeader from './ui/PageHeader';
import type { DriverProfile, RaceEntryRoster, RaceSession } from '../api/referenceApi';
import type { LocationPacket } from '../types/telemetry';

const log = createLogger('race-console');

const RaceSimulator: React.FC = () => {
    /** Only what the user actually picked; the default is derived below. */
    const [chosenDriver, setChosenDriver] = useState<DriverProfile | null>(null);
    // Location data bypasses React state entirely to avoid React 18 batching
    // that would drop intermediate GPS points.  The ref acts as a lock-free
    // queue that useLocation writes to and CircuitTrace drains each frame.
    const locationQueueRef = useRef<LocationPacket[]>([]);
    const [streamError, setStreamError] = useState<string | null>(null);
    const [sessionDrivers, setSessionDrivers] = useState<DriverProfile[]>([]);
    // One state machine rather than four pieces of state kept in step by hand.
    const session = useRaceSession();

    const { userProfile } = useUser();
    // Depend on the primitive, not the profile object: UserProvider hands back a
    // new object on every render, so keying this effect on `userProfile` re-ran
    // the whole driver bootstrap — and reset the selection out from under the
    // user — whenever anything else in the profile changed identity.
    const favouriteDriverCode = userProfile?.preferences?.favoriteDriver;

    const driversQuery = useQuery(queries.drivers());
    const drivers = useMemo(() => driversQuery.data ?? [], [driversQuery.data]);
    const isLoadingDrivers = driversQuery.isPending;

    // Use session-specific drivers when available, otherwise fall back to global drivers
    const displayDrivers = sessionDrivers.length > 0 ? sessionDrivers : drivers;

    // The default is derived, not seeded by an effect: storing it would mean a
    // synchronous setState inside an effect, and a cascading render every time
    // the roster or the favourite changed.
    const defaultDriver = useMemo(
        () =>
            displayDrivers.find((d) => d.code === favouriteDriverCode) ?? displayDrivers[0] ?? null,
        [displayDrivers, favouriteDriverCode],
    );
    const selectedDriver = chosenDriver ?? defaultDriver;

    const sessionKey = session.activeSession?.key;
    const lapsQuery = useQuery({
        ...queries.sessionLaps(sessionKey ?? 0),
        enabled: sessionKey !== undefined,
    });
    const sessionLaps = useMemo(() => lapsQuery.data ?? [], [lapsQuery.data]);

    const handleFirstPacket = session.firstFrame;

    useLocation(locationQueueRef);

    // One status for the whole feed, published by the STOMP client itself.
    const connectionStatus = useConnectionStatus();

    const handleStreamStarted = useCallback(
        (sessionKey: number, mode: 'LIVE' | 'SIMULATION', raceSession: RaceSession) => {
            locationQueueRef.current = [];
            session.start(sessionKey, mode, raceSession);
        },
        [session],
    );

    // Stable so memo() on MediaController actually holds.
    const handleSeek = useCallback(() => {
        locationQueueRef.current = [];
        session.seek();
    }, [session]);

    const handleCancelSimulation = useCallback(async () => {
        try {
            await pauseSimulation();
        } catch (err) {
            log.error('Failed to pause simulation on cancel', err);
        }
        locationQueueRef.current = [];
        session.cancel();
    }, [session]);

    const handleSessionSelected = useCallback((roster: RaceEntryRoster) => {
        // Only record the roster: the selection follows from it by derivation,
        // so a session change cannot strand a driver who is not in the new one.
        setSessionDrivers(rosterToDriverProfiles(roster));
        setChosenDriver(null);
    }, []);

    const dismissStreamError = useCallback(() => setStreamError(null), []);

    // Only complain once a session is running and the client has actually lost
    // the connection — 'idle' and 'connecting' are not failures.
    const feedInterrupted =
        session.isSessionActive &&
        (connectionStatus === 'reconnecting' ||
            connectionStatus === 'circuit-open' ||
            connectionStatus === 'offline' ||
            connectionStatus === 'auth-rejected');

    return (
        // No page-level padding, background or min-height: the layout's <main>
        // already provides them. A second opaque 100vh box here gave this one
        // page different gutters and a different surface from the other two,
        // so the edge of the content jumped on every tab switch.
        <Box>
            <PageHeader
                documentTitle="Live console"
                title="RACE ENGINEER CONSOLE"
                subtitle="Live and simulated session telemetry"
                icon={<SensorsRoundedIcon />}
                // One status, and it says what is actually happening. Two chips
                // driven by independent pollers both showed a red "OFF" for the
                // first seconds of every load, before any attempt had had the
                // chance to fail, and neither could tell "connecting" from "the
                // breaker is open".
                actions={<FeedStatus status={connectionStatus} />}
            />

            <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 4 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <Paper>
                            <SessionControlPanel
                                onStreamStarted={handleStreamStarted}
                                onSessionSelected={handleSessionSelected}
                                onError={setStreamError}
                                isSessionActive={session.isSessionActive}
                                onCancel={() => void handleCancelSimulation()}
                            />
                        </Paper>

                        <AnimatePresence>
                            {session.activeSession?.mode === 'SIMULATION' && (
                                <m.div
                                    key="media-controller"
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    // Same duration and easing as the Cancel
                                    // button's collapse in SessionControlPanel.
                                    // Both animate height, which is not
                                    // compositor-driven, and they fire together
                                    // in one flex column — at 0.35s against
                                    // 0.25s the column was relaying out on two
                                    // overlapping schedules, so everything below
                                    // shifted twice per interaction.
                                    transition={{ duration: DUR.base, ease: EASE.out }}
                                >
                                    <MediaController onSeek={handleSeek} />
                                </m.div>
                            )}
                        </AnimatePresence>

                        <Paper sx={{ p: 2 }}>
                            {isLoadingDrivers ? (
                                <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
                                    <CircularProgress size={28} />
                                </Box>
                            ) : (
                                <DriverSelector
                                    label="Driver"
                                    options={displayDrivers}
                                    value={selectedDriver}
                                    onChange={setChosenDriver}
                                />
                            )}
                        </Paper>

                        <LiveTelemetryPanel
                            selectedDriver={selectedDriver}
                            activeSession={session.activeSession}
                            sessionLaps={sessionLaps}
                            resetKey={session.resetKey}
                            onFirstPacket={handleFirstPacket}
                        />
                    </Box>
                </Grid>

                <Grid size={{ xs: 12, md: 8 }}>
                    <CircuitTrace
                        locationQueueRef={locationQueueRef}
                        selectedDriver={selectedDriver}
                        sessionKey={session.activeSession?.key ?? null}
                        resetKey={session.resetKey}
                        isSessionActive={session.isSessionActive}
                        isInitializing={session.isInitializing}
                        sessionMeta={session.meta}
                        driverCode={selectedDriver?.code ?? null}
                    />
                </Grid>
            </Grid>

            {/* The message used to claim a reconnect was in progress regardless
                of whether the client was still trying. */}
            <Snackbar
                open={feedInterrupted}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
                <Alert
                    severity={connectionStatus === 'reconnecting' ? 'warning' : 'error'}
                    variant="filled"
                    sx={{ width: '100%' }}
                    action={
                        connectionStatus === 'circuit-open' || connectionStatus === 'offline' ? (
                            <Button color="inherit" size="small" onClick={retryStompConnection}>
                                Retry
                            </Button>
                        ) : undefined
                    }
                >
                    {connectionStatus === 'reconnecting' &&
                        'The live feed was interrupted. Reconnecting.'}
                    {connectionStatus === 'circuit-open' &&
                        'The live feed is unavailable after repeated failures.'}
                    {connectionStatus === 'offline' &&
                        'You are offline. The feed will resume when the network returns.'}
                    {connectionStatus === 'auth-rejected' &&
                        'Your sign-in has expired. Sign in again to resume the feed.'}
                </Alert>
            </Snackbar>

            <Snackbar
                open={!!streamError}
                autoHideDuration={8000}
                onClose={dismissStreamError}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
                <Alert
                    severity="error"
                    variant="filled"
                    onClose={dismissStreamError}
                    sx={{ width: '100%' }}
                >
                    {streamError}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default RaceSimulator;
