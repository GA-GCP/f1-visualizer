import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import {
    Box,
    IconButton,
    Slider,
    Typography,
    Paper,
    CircularProgress,
    Tooltip,
} from '@mui/material';
import { type StompSubscription } from '@stomp/stompjs';
import React, { memo, useState, useEffect } from 'react';
import { playSimulation, pauseSimulation, seekSimulation } from '../api/ingestionApi';
import { stompClient } from '../api/stompClient';
import { createLogger } from '../lib/logger';
import { useConnectionStatus } from '../realtime/useConnectionStatus';
import { PAPER_BG_RAISED } from '../theme/tokens';

interface MediaControllerProps {
    onSeek?: () => void;
}

const log = createLogger('playback');

const MediaController: React.FC<MediaControllerProps> = ({ onSeek }) => {
    const [isPlaying, setIsPlaying] = useState(true);
    const [progress, setProgress] = useState(0);
    const [isPending, setIsPending] = useState(false);

    // Listen to the backend's Virtual Clock playback status.
    //
    // Driven by the client's published connection state rather than a 500 ms
    // poller: a reconnect re-runs this effect, so the subscription is restored
    // without a timer running for the lifetime of the page.
    const isConnected = useConnectionStatus() === 'connected';

    useEffect(() => {
        if (!isConnected) return;

        const subscription: StompSubscription = stompClient.subscribe(
            '/topic/playback-status',
            (message) => {
                try {
                    const data: unknown = JSON.parse(message.body);
                    const progressValue = (data as { progress?: unknown }).progress;
                    if (typeof progressValue === 'number') {
                        setProgress(progressValue);
                        if (progressValue >= 100) setIsPlaying(false);
                    }
                } catch (err) {
                    log.error('Failed to parse playback status', err);
                }
            },
        );

        return () => subscription.unsubscribe();
    }, [isConnected]);

    const handleTogglePlay = async () => {
        if (isPending) return; // the control stays focusable, so guard re-entry
        setIsPending(true);
        try {
            if (isPlaying) {
                await pauseSimulation();
            } else {
                await playSimulation();
            }
            setIsPlaying(!isPlaying);
        } catch {
            log.error('Playback command failed');
        }
        // Not in a `finally`, which React Compiler cannot compile. The catch
        // handles every failure, so this runs either way.
        setIsPending(false);
    };

    const handleSeekChange = (_: Event, newValue: number | number[]) => {
        setProgress(newValue as number);
    };

    const handleSeekCommitted = async (
        _: React.SyntheticEvent | Event,
        newValue: number | number[],
    ) => {
        // Clear the trace and stale state BEFORE the seek API call.
        // This prevents in-flight STOMP packets (from the old position)
        // from contaminating the trace while the HTTP request is pending.
        onSeek?.();
        // Unlike the other two handlers this had no catch, so a seek against a
        // failing ingestion service produced an unhandled rejection, left
        // isPlaying disagreeing with the server, and told the user nothing.
        // Found by no-misused-promises rather than by anyone using it.
        try {
            await seekSimulation(newValue as number);
            // Automatically resume playing if we seek
            if (!isPlaying) {
                await playSimulation();
                setIsPlaying(true);
            }
        } catch (error) {
            log.error('Seek failed', error);
            // The server's position is now unknown, so stop claiming to play.
            setIsPlaying(false);
        }
    };

    return (
        <Paper
            sx={{
                p: 2,
                bgcolor: PAPER_BG_RAISED,
                display: 'flex',
                alignItems: 'center',
                gap: 3,
            }}
        >
            <Tooltip title={isPlaying ? 'Pause simulation' : 'Play simulation'}>
                <IconButton
                    onClick={() => void handleTogglePlay()}
                    // The control is icon-only, so without an explicit name a
                    // screen reader announced it as just "button".
                    aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
                    aria-pressed={isPlaying}
                    aria-busy={isPending}
                    // aria-disabled, not disabled: a disabled element cannot hold
                    // focus, so pressing this dropped the keyboard user back to
                    // <body> for the length of every request. The handler guards
                    // re-entry instead.
                    aria-disabled={isPending}
                    sx={{
                        // The main action once a simulation runs: Start is
                        // disabled by then, so there is one red button at a time.
                        color: 'common.white',
                        bgcolor: 'primary.main',
                        '&:hover': { bgcolor: 'primary.dark' },
                        ...(isPending && { opacity: 0.6, cursor: 'progress' }),
                    }}
                >
                    {isPending ? (
                        <CircularProgress size={28} color="inherit" />
                    ) : isPlaying ? (
                        <PauseIcon fontSize="large" />
                    ) : (
                        <PlayArrowIcon fontSize="large" />
                    )}
                </IconButton>
            </Tooltip>

            <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
                <Typography variant="caption" color="textSecondary">
                    Simulation timeline
                </Typography>
                <Slider
                    value={progress}
                    onChange={handleSeekChange}
                    onChangeCommitted={(event, value) => void handleSeekCommitted(event, value)}
                    aria-label="Simulation timeline"
                    valueLabelDisplay="auto"
                    valueLabelFormat={(value) => `${value}%`}
                />
            </Box>
        </Paper>
    );
};

// Memoised: RaceSimulator no longer re-renders per telemetry tick, but it does
// re-render on session, driver and connection changes, and this subtree is
// expensive — MUI Autocompletes re-run their renderInput/renderOption closures
// and Emotion re-serialises every sx object.
export default memo(MediaController);
