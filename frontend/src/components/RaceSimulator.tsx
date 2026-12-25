import SensorsRoundedIcon from '@mui/icons-material/SensorsRounded';
import {
    Alert,
    Box,
    Button,
    GlobalStyles,
    Paper,
    Snackbar,
    type SxProps,
    type Theme,
} from '@mui/material';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AnimatePresence, m } from 'framer-motion';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { pauseSimulation } from '../api/ingestionApi';
import { rosterToDriverProfiles } from '../api/mappers';
import { queries } from '../api/queries';
import { retryStompConnection } from '../api/stompClient';
import { useUser } from '../context/UserContext';
import FinishedLaps from '../features/live/FinishedLaps';
import LiveTelemetryPanel from '../features/live/LiveTelemetryPanel';
import { useRaceSession } from '../features/live/useRaceSession';
import { useLocation } from '../hooks/useLocation';
import { useSelectedSession } from '../hooks/useSelectedSession';
import { createLogger } from '../lib/logger';
import { useConnectionStatus } from '../realtime/useConnectionStatus';
import { DUR, EASE } from '../theme/motion';
import CircuitTrace from './CircuitTrace';
import { TAB_BAR_INSET } from './layout/tabBar';
import MediaController from './MediaController';
import DriverFieldPlaceholder from './selectors/DriverFieldPlaceholder';
import DriverSelector from './selectors/DriverSelector';
import SessionControlPanel from './selectors/SessionControlPanel';
import SessionSummary from './selectors/SessionSummary';
import FeedStatus from './ui/FeedStatus';
import PageHeader from './ui/PageHeader';
import type { DriverProfile, RaceSession } from '../api/referenceApi';
import type { CurrentLap } from '../features/live/lapCorrelation';
import type { LocationPacket } from '../types/telemetry';

const log = createLogger('race-console');

/** Opens or closes a strip of the page, the timeline and the setup alike. */
const unfold = {
    initial: { opacity: 0, height: 0 },
    animate: { opacity: 1, height: 'auto' },
    exit: { opacity: 0, height: 0 },
    transition: { duration: DUR.base, ease: EASE.out },
} as const;

/** What the docked timeline covers, with a little air above it, in pixels. */
const DOCK_HEIGHT = 104;

/**
 * Where each panel goes. Before a session the setup, which stands in the
 * circuit's place, comes first; after it starts, a phone shows the readout first
 * and the circuit under it. From `lg` up a session has a third column, so a wide
 * screen shows more rather than the same things bigger.
 */
const layout = (isSessionActive: boolean): SxProps<Theme> => ({
    display: 'grid',
    gap: { xs: 2, md: 3 },
    gridTemplateColumns: {
        xs: 'minmax(0, 1fr)',
        md: 'minmax(0, 1fr) 340px',
        ...(isSessionActive && { lg: 'minmax(0, 1fr) 340px 280px' }),
    },
    // The second row takes what height is left, so the columns end together.
    gridTemplateRows: { md: 'auto 1fr' },
    gridTemplateAreas: {
        xs: isSessionActive ? '"telemetry" "circuit" "driver"' : '"circuit" "driver" "telemetry"',
        md: '"circuit driver" "circuit telemetry"',
        ...(isSessionActive && { lg: '"circuit driver laps" "circuit telemetry laps"' }),
    },
});

const RaceSimulator: React.FC = () => {
    // Location data bypasses React state entirely to avoid React 18 batching
    // that would drop intermediate GPS points.  The ref acts as a lock-free
    // queue that useLocation writes to and CircuitTrace drains each frame.
    const locationQueueRef = useRef<LocationPacket[]>([]);
    const [streamError, setStreamError] = useState<string | null>(null);

    // The session picked, which the address holds, and the one that is running.
    const { query: sessionsQuery, sessions, selected, select } = useSelectedSession();
    const session = useRaceSession();
    const { start, seek, cancel, running, resetKey, isSessionActive } = session;
    /** Whether the picker is open while a session runs. */
    const [isChanging, setIsChanging] = useState(false);

    const { userProfile } = useUser();
    // The primitive, not the profile object: UserProvider hands back a new
    // object on every render.
    const favouriteDriverCode = userProfile?.preferences?.favoriteDriver;

    const driversQuery = useQuery(queries.drivers());

    // Who raced in the session on screen; every driver there is until that is known.
    const rosterKey = (running ?? selected)?.sessionKey;
    const rosterQuery = useQuery({
        ...queries.sessionDrivers(rosterKey ?? 0),
        enabled: rosterKey !== undefined,
        placeholderData: keepPreviousData,
    });
    const drivers = useMemo(() => {
        const roster = rosterQuery.data ? rosterToDriverProfiles(rosterQuery.data) : [];
        return roster.length > 0 ? roster : (driversQuery.data ?? []);
    }, [rosterQuery.data, driversQuery.data]);

    // Only what was actually picked is stored, and by number, so the choice
    // holds from one session to the next where the driver raced in both. The
    // default is derived rather than seeded by an effect.
    const [chosenDriverId, setChosenDriverId] = useState<number | null>(null);
    const selectedDriver =
        drivers.find((d) => d.id === chosenDriverId) ??
        drivers.find((d) => d.code === favouriteDriverCode) ??
        drivers[0] ??
        null;
    const handleDriverChange = useCallback(
        (driver: DriverProfile | null) => setChosenDriverId(driver?.id ?? null),
        [],
    );

    const lapsQuery = useQuery({
        ...queries.sessionLaps(running?.sessionKey ?? 0),
        enabled: running !== null,
    });
    const sessionLaps = useMemo(() => lapsQuery.data ?? [], [lapsQuery.data]);

    // A lap is one driver's, and is unknown again after a seek. Held with what it
    // belongs to, so it is never shown under another driver's name.
    const lapOf = `${selectedDriver?.id}:${resetKey}`;
    const [reported, setReported] = useState<{ of: string; lap: CurrentLap | null } | null>(null);
    const currentLap = reported?.of === lapOf ? reported.lap : null;
    const handleLapChange = useCallback(
        (lap: CurrentLap | null) => setReported({ of: lapOf, lap }),
        [lapOf],
    );

    useLocation(locationQueueRef);

    // One status for the whole feed, published by the STOMP client itself.
    const connectionStatus = useConnectionStatus();

    const handleStreamStarted = useCallback(
        (sessionKey: number, mode: 'LIVE' | 'SIMULATION', raceSession: RaceSession) => {
            locationQueueRef.current = [];
            setIsChanging(false);
            select(raceSession);
            start(sessionKey, mode, raceSession);
        },
        [select, start],
    );

    // Stable so memo() on MediaController actually holds.
    const handleSeek = useCallback(() => {
        locationQueueRef.current = [];
        seek();
    }, [seek]);

    const handleCancelSimulation = useCallback(async () => {
        try {
            await pauseSimulation();
        } catch (err) {
            log.error('Failed to pause simulation on cancel', err);
        }
        locationQueueRef.current = [];
        setIsChanging(false);
        cancel();
    }, [cancel]);

    const handleToggleChange = () => {
        // Closed without starting anything, so the address goes back to naming
        // the session on screen.
        if (isChanging) select(running);
        setIsChanging(!isChanging);
    };

    const dismissStreamError = useCallback(() => setStreamError(null), []);

    // Only complain once a session is running and the client has actually lost
    // the connection — 'idle' and 'connecting' are not failures.
    const feedInterrupted =
        isSessionActive &&
        (connectionStatus === 'reconnecting' ||
            connectionStatus === 'circuit-open' ||
            connectionStatus === 'offline' ||
            connectionStatus === 'auth-rejected');

    const isTimelineDocked = session.activeSession?.mode === 'SIMULATION';
    // Clear of the timeline, or else a margin's width clear of the tabs.
    const snackbarBottom = `calc(${TAB_BAR_INSET} + ${isTimelineDocked ? DOCK_HEIGHT : 16}px)`;
    const snackbarSx = { bottom: { xs: snackbarBottom, sm: snackbarBottom } };

    const setup = (
        <SessionControlPanel
            sessions={sessions}
            value={selected}
            onChange={select}
            onStreamStarted={handleStreamStarted}
            onError={setStreamError}
            loading={sessionsQuery.isPending}
            // Back in the circuit's place after a cancel, which took away the
            // button that held the focus.
            focusOnMount={!isSessionActive && resetKey > 0}
        />
    );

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
                actions={
                    <Box
                        sx={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            columnGap: 3,
                            rowGap: 1,
                        }}
                    >
                        {running && (
                            <SessionSummary
                                // Anew for each run, so it takes the focus from
                                // the Start button that went.
                                key={session.run}
                                name={`${running.year} ${running.meetingName}`}
                                isChanging={isChanging}
                                onChange={handleToggleChange}
                                onCancel={() => void handleCancelSimulation()}
                            />
                        )}
                        <FeedStatus status={connectionStatus} />
                    </Box>
                }
            />

            <AnimatePresence>
                {isSessionActive && isChanging && (
                    <m.div
                        key="setup"
                        data-testid="setup-fold"
                        {...unfold}
                        style={{ overflow: 'hidden' }}
                    >
                        <Paper sx={{ mb: { xs: 2, md: 3 } }}>{setup}</Paper>
                    </m.div>
                )}
            </AnimatePresence>

            <Box sx={layout(isSessionActive)}>
                <Box sx={{ gridArea: 'circuit', minWidth: 0 }}>
                    <CircuitTrace
                        locationQueueRef={locationQueueRef}
                        selectedDriver={selectedDriver}
                        sessionKey={running?.sessionKey ?? null}
                        resetKey={resetKey}
                        isSessionActive={isSessionActive}
                        isInitializing={session.isInitializing}
                        driverCode={selectedDriver?.code ?? null}
                        idle={setup}
                    />
                </Box>

                <Paper sx={{ gridArea: 'driver', p: 2 }}>
                    {driversQuery.isPending ? (
                        <DriverFieldPlaceholder />
                    ) : (
                        <DriverSelector
                            label="Driver"
                            options={drivers}
                            value={selectedDriver}
                            onChange={handleDriverChange}
                        />
                    )}
                </Paper>

                <Box sx={{ gridArea: 'telemetry', minWidth: 0 }}>
                    <LiveTelemetryPanel
                        selectedDriver={selectedDriver}
                        activeSession={session.activeSession}
                        sessionLaps={sessionLaps}
                        resetKey={resetKey}
                        currentLap={currentLap}
                        onLapChange={handleLapChange}
                        onFirstPacket={session.firstFrame}
                    />
                </Box>

                {isSessionActive && (
                    <Box
                        sx={{ gridArea: 'laps', minWidth: 0, display: { xs: 'none', lg: 'block' } }}
                    >
                        <FinishedLaps
                            laps={sessionLaps}
                            driverId={selectedDriver?.id ?? null}
                            currentLap={currentLap?.lapNumber ?? null}
                        />
                    </Box>
                )}
            </Box>

            {/* Last on the page, and docked to the bottom of the screen while the
                rest scrolls under it. */}
            {isTimelineDocked && (
                // LayoutMain adds it to what focus stops above, moving down the page.
                <GlobalStyles styles={{ html: { '--f1v-dock': `${DOCK_HEIGHT}px` } }} />
            )}
            <AnimatePresence>
                {isTimelineDocked && (
                    <Box
                        key="timeline"
                        component={m.div}
                        {...unfold}
                        sx={{
                            position: 'sticky',
                            bottom: TAB_BAR_INSET,
                            zIndex: 'mobileStepper',
                            pt: 2,
                            pb: 1,
                            // The page's own colour from the panel's middle down,
                            // so what scrolls by does not show under the panel.
                            background: ({ palette }) =>
                                `linear-gradient(transparent 50%, ${palette.background.default} 50%)`,
                        }}
                    >
                        <MediaController
                            // Anew for each run: a replay starts by playing.
                            key={session.run}
                            onSeek={handleSeek}
                            driverCode={selectedDriver?.code}
                            currentLap={currentLap}
                        />
                    </Box>
                )}
            </AnimatePresence>

            {/* The message used to claim a reconnect was in progress regardless
                of whether the client was still trying. */}
            <Snackbar
                open={feedInterrupted}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                sx={snackbarSx}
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
                sx={snackbarSx}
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
