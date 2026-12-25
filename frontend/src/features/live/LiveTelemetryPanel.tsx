import { Box, Typography, Paper, Chip } from '@mui/material';
import { m } from 'framer-motion';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import ColourMark from '../../components/ui/ColourMark';
import { useTelemetry } from '../../hooks/useTelemetry';
import { DUR, ms, staggerContainer, staggerItem } from '../../theme/motion';
import {
    BORDER_SUBTLE,
    BRAKE_RED,
    COMPOUND_COLOURS,
    COMPOUND_FALLBACK,
    FONT_SIZE,
    FONT_WEIGHT,
    LIVE_GREEN,
    TEXT_DISABLED,
    type TyreCompound,
} from '../../theme/tokens';
import { buildLapIndex, findCurrentLap, type CurrentLap } from './lapCorrelation';
import type { DriverProfile } from '../../api/referenceApi';
import type { LapDataRecord, TelemetryPacket } from '../../types/telemetry';

/**
 * Minimum gap between committed readouts.
 *
 * The rAF drain still runs every frame — no packet is dropped from the trace —
 * but React only re-renders at 10 Hz, which is about as fast as a person can
 * read a number anyway. A gear change or the brake going on commits immediately,
 * because those are the transitions worth seeing without delay.
 */
const COMMIT_INTERVAL_MS = 100;

/** Fixed-width numeric cell, so digits changing never move the unit label. */
const numericSx = {
    fontVariantNumeric: 'tabular-nums',
} as const;

/** What the readout is laid out with before there is one. */
const READOUT_TO_COME = { speed: 0, rpm: 0, gear: 0, throttle: 0, brake: 0 };

interface LiveTelemetryPanelProps {
    selectedDriver: DriverProfile | null;
    activeSession: { key: number; mode: string } | null;
    sessionLaps: LapDataRecord[];
    /** Bumped on session start, seek and cancel; clears the readout. */
    resetKey: number;
    /** The selected driver's lap, as last reported through `onLapChange`. */
    currentLap: CurrentLap | null;
    /**
     * Called when a packet belongs to another lap than the one before it. The lap
     * is worked out here, where the packets are, and held by the console, because
     * the timeline shows it too.
     */
    onLapChange: (lap: CurrentLap | null) => void;
    /** Fires once per session when the selected driver's first packet lands. */
    onFirstPacket: () => void;
}

/**
 * A pedal trace under the throttle and brake readouts. The digits alone change
 * too fast to read as an input; a bar reads at a glance, the way an onboard
 * overlay does. `scaleX` on a fixed-width bar, so each commit is a compositor
 * transition rather than a layout.
 */
const PedalBar: React.FC<{ value: number; colour: string }> = ({ value, colour }) => (
    <Box
        aria-hidden="true"
        sx={{
            mt: 0.5,
            height: 4,
            borderRadius: 2,
            overflow: 'hidden',
            bgcolor: BORDER_SUBTLE,
        }}
    >
        <Box
            sx={{
                height: '100%',
                bgcolor: colour,
                transformOrigin: 'left',
                transform: `scaleX(${Math.min(Math.max(value, 0), 100) / 100})`,
                transition: `transform ${ms(DUR.tick)} linear`,
                '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
            }}
        />
    </Box>
);

/**
 * Owns the per-tick telemetry state.
 *
 * This used to live on RaceSimulator, so every flushed frame reconciled the
 * whole dashboard — two Autocompletes, the Slider, both Snackbars, the canvas
 * wrapper and some thirty fresh `sx` objects for Emotion to re-serialise — to
 * update four numbers. Keeping the state here means RaceSimulator no longer
 * re-renders on a tick at all.
 */
const LiveTelemetryPanel: React.FC<LiveTelemetryPanelProps> = ({
    selectedDriver,
    activeSession,
    sessionLaps,
    resetKey,
    currentLap,
    onLapChange,
    onFirstPacket,
}) => {
    const [lastTelemetry, setLastTelemetry] = useState<TelemetryPacket | null>(null);

    // Built once per session rather than per packet.
    const lapIndex = useMemo(() => buildLapIndex(sessionLaps), [sessionLaps]);

    // Read inside the subscription callback, which must not resubscribe when
    // these change.
    const lapIndexRef = useRef(lapIndex);
    const driverIdRef = useRef(selectedDriver?.id);
    const sessionKeyRef = useRef(activeSession?.key);
    const onFirstPacketRef = useRef(onFirstPacket);
    const onLapChangeRef = useRef(onLapChange);
    const resetKeyRef = useRef(resetKey);
    const lastCommitRef = useRef(0);
    /** The resetKey whose first packet has already been announced. */
    const announcedForRef = useRef<number | null>(null);
    /** The driver, reset and lap last reported, so each is reported once. */
    const reportedLapRef = useRef<string | null>(null);
    /** The packet most recently committed to state, for the rate gate. */
    const lastCommittedRef = useRef<TelemetryPacket | null>(null);

    useEffect(() => {
        lapIndexRef.current = lapIndex;
        driverIdRef.current = selectedDriver?.id;
        sessionKeyRef.current = activeSession?.key;
        onFirstPacketRef.current = onFirstPacket;
        onLapChangeRef.current = onLapChange;
        resetKeyRef.current = resetKey;
    }, [lapIndex, selectedDriver?.id, activeSession?.key, onFirstPacket, onLapChange, resetKey]);

    // A new session, a seek or a cancel invalidates whatever is on screen, and so
    // does another driver: the numbers are the last one's, and a car that has
    // retired never sends any to replace them.
    //
    // Done during render — React's documented way to adjust state when a prop
    // changes — rather than in an effect, which would commit a render showing
    // stale telemetry and then immediately re-render to clear it. The rate-gate
    // refs need no reset: lastCommitRef is old enough that the next packet
    // always passes the time check.
    const readoutOf = `${selectedDriver?.id}:${resetKey}`;
    const [seenReadoutOf, setSeenReadoutOf] = useState(readoutOf);
    if (readoutOf !== seenReadoutOf) {
        setSeenReadoutOf(readoutOf);
        setLastTelemetry(null);
    }

    useTelemetry((packet) => {
        if (packet.driver_number !== driverIdRef.current) return;
        if (packet.session_key !== sessionKeyRef.current) return;

        if (announcedForRef.current !== resetKeyRef.current) {
            announcedForRef.current = resetKeyRef.current;
            onFirstPacketRef.current();
        }

        const previous = lastCommittedRef.current;
        const now = performance.now();
        const dueByTime = now - lastCommitRef.current >= COMMIT_INTERVAL_MS;
        const gearChanged = packet.gear !== previous?.gear;
        const brakeToggled = packet.brake > 0 !== (previous?.brake ?? 0) > 0;

        if (dueByTime || gearChanged || brakeToggled) {
            lastCommitRef.current = now;
            lastCommittedRef.current = packet;
            setLastTelemetry(packet);

            const matched = findCurrentLap(
                lapIndexRef.current,
                packet.driver_number,
                Date.parse(packet.date),
            );
            const lap = `${packet.driver_number}:${resetKeyRef.current}:${matched?.lapNumber}`;
            if (lap !== reportedLapRef.current) {
                reportedLapRef.current = lap;
                onLapChangeRef.current(matched);
            }
        }
    });

    const lap = lastTelemetry ? currentLap : null;
    // Laid out from the moment a session starts, and hidden until there is
    // something to say in it, so the first packet moves nothing on the page.
    const readout = lastTelemetry ?? (activeSession && READOUT_TO_COME);

    return (
        <Paper
            sx={{ p: { xs: 2, md: 3 }, height: '100%', position: 'relative', overflow: 'hidden' }}
        >
            {/* The team's colour, once there is a car to go with it. Over the
                panel's edge rather than as its border, so nothing moves when
                the first packet lands. */}
            {lastTelemetry && selectedDriver && (
                <Box
                    aria-hidden="true"
                    data-testid="team-edge"
                    sx={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 4,
                        bgcolor: selectedDriver.teamColor,
                    }}
                />
            )}
            {/* On one line, or the speed is that much further down the screen. */}
            <Box sx={{ display: 'flex', columnGap: 2, mb: 1 }}>
                <Typography variant="h6" component="h2">
                    Live telemetry
                </Typography>
                {lap && (
                    <Typography variant="h6" component="p" sx={numericSx}>
                        Lap {lap.lapNumber}
                        {/* 0.3 alpha was ~2.6:1, below the 4.5:1 floor for copy. */}
                        <span
                            style={{
                                color: TEXT_DISABLED,
                                fontWeight: FONT_WEIGHT.body,
                            }}
                        >
                            /{lap.totalLaps}
                        </span>
                    </Typography>
                )}
            </Box>
            <Box sx={{ display: 'grid' }}>
                {readout && (
                    <m.div
                        variants={staggerContainer}
                        initial="hidden"
                        animate={lastTelemetry ? 'visible' : 'hidden'}
                        style={{
                            gridArea: '1 / 1',
                            visibility: lastTelemetry ? 'visible' : 'hidden',
                        }}
                    >
                        <m.div
                            variants={staggerItem}
                            style={{ display: 'flex', alignItems: 'center', gap: 16 }}
                        >
                            <Typography variant="h2" component="p" sx={{ flexShrink: 0 }}>
                                <Box
                                    component="span"
                                    sx={{
                                        ...numericSx,
                                        display: 'inline-block',
                                        minWidth: '3ch',
                                        textAlign: 'right',
                                    }}
                                >
                                    {readout.speed}
                                </Box>{' '}
                                <span
                                    style={{
                                        fontSize: FONT_SIZE.lg,
                                        fontWeight: FONT_WEIGHT.body,
                                        color: TEXT_DISABLED,
                                    }}
                                >
                                    km/h
                                </span>
                            </Typography>
                            {/* Beside the speed, which is taller than two rows
                                of them: under the title, a longer tyre name
                                took a second line and moved the numbers. */}
                            {lap && (
                                <Box
                                    sx={{
                                        display: 'flex',
                                        flexWrap: 'wrap',
                                        justifyContent: 'flex-end',
                                        flexGrow: 1,
                                        minWidth: 0,
                                        gap: 0.75,
                                    }}
                                >
                                    {lap.isFormationLap && (
                                        <Chip label="Formation lap" size="small" />
                                    )}
                                    {lap.isPitOutLap && <Chip label="Pit out" size="small" />}
                                    {lap.compound && (
                                        <Chip
                                            label={
                                                lap.prevCompound &&
                                                lap.prevCompound !== lap.compound
                                                    ? `${lap.prevCompound} → ${lap.compound}`
                                                    : lap.compound
                                            }
                                            size="small"
                                            icon={
                                                <ColourMark
                                                    colour={
                                                        COMPOUND_COLOURS[
                                                            lap.compound as TyreCompound
                                                        ] ?? COMPOUND_FALLBACK
                                                    }
                                                />
                                            }
                                        />
                                    )}
                                </Box>
                            )}
                        </m.div>
                        {/* One <div> around each pair is all a <dl> allows, so the
                        animated wrapper is that <div>, and the pedal bars sit
                        inside their <dd>. */}
                        <Box
                            component="dl"
                            sx={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                                gap: 2,
                                mt: 2,
                                mb: 0,
                            }}
                        >
                            <m.div variants={staggerItem}>
                                <Typography variant="caption" component="dt" color="textSecondary">
                                    RPM
                                </Typography>
                                <Typography variant="h6" component="dd" sx={{ m: 0, ...numericSx }}>
                                    {readout.rpm}
                                </Typography>
                            </m.div>
                            <m.div variants={staggerItem}>
                                <Typography variant="caption" component="dt" color="textSecondary">
                                    Gear
                                </Typography>
                                <Typography variant="h6" component="dd" sx={{ m: 0, ...numericSx }}>
                                    {readout.gear}
                                </Typography>
                            </m.div>
                            <m.div variants={staggerItem}>
                                <Typography variant="caption" component="dt" color="textSecondary">
                                    Throttle
                                </Typography>
                                <Typography variant="h6" component="dd" sx={{ m: 0, ...numericSx }}>
                                    {readout.throttle}%
                                    <PedalBar value={readout.throttle} colour={LIVE_GREEN} />
                                </Typography>
                            </m.div>
                            <m.div variants={staggerItem}>
                                <Typography variant="caption" component="dt" color="textSecondary">
                                    Brake
                                </Typography>
                                <Typography variant="h6" component="dd" sx={{ m: 0, ...numericSx }}>
                                    {readout.brake}%
                                    <PedalBar value={readout.brake} colour={BRAKE_RED} />
                                </Typography>
                            </m.div>
                        </Box>
                    </m.div>
                )}
                {!lastTelemetry && (
                    <Typography color="textSecondary" sx={{ gridArea: '1 / 1' }}>
                        {activeSession
                            ? `Waiting for data from ${selectedDriver?.code}`
                            : 'Start a session to see speed, gear and pedals here.'}
                    </Typography>
                )}
            </Box>
        </Paper>
    );
};

export default memo(LiveTelemetryPanel);
