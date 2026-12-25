import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import { m } from 'framer-motion';
import React, { memo, useEffect, useRef, useState } from 'react';
import { sendIngestionCommand } from '@/api/ingestionApi';
import type { RaceSession } from '@/api/referenceApi';
import { createLogger } from '../../lib/logger';
import SessionPicker from './SessionPicker';

const log = createLogger('session-control');

interface SessionControlPanelProps {
    sessions: RaceSession[];
    value: RaceSession | null;
    onChange: (session: RaceSession) => void;
    onStreamStarted: (
        sessionKey: number,
        mode: 'LIVE' | 'SIMULATION',
        session: RaceSession,
    ) => void;
    onError?: (message: string) => void;
    loading?: boolean;
    /** Takes the focus to the heading, for when this replaces what held it. */
    focusOnMount?: boolean;
}

/** Picks a session and starts it. Starting one replaces any that is running. */
const SessionControlPanel: React.FC<SessionControlPanelProps> = ({
    sessions,
    value,
    onChange,
    onStreamStarted,
    onError,
    loading,
    focusOnMount = false,
}) => {
    const [isStarting, setIsStarting] = useState(false);

    const headingRef = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        if (focusOnMount) headingRef.current?.focus();
    }, [focusOnMount]);

    const handleStart = async () => {
        if (!value) return;

        setIsStarting(true);
        try {
            await sendIngestionCommand({ mode: 'SIMULATION', sessionKey: value.sessionKey });
            onStreamStarted(value.sessionKey, 'SIMULATION', value);
        } catch (error) {
            log.error('Failed to start the simulation', error);
            onError?.('The simulation could not be started. Please try again.');
        }
        // Not in a `finally`, which React Compiler cannot compile. The catch
        // handles every failure, so this runs either way.
        setIsStarting(false);
    };

    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
                p: 2,
                width: '100%',
                maxWidth: 512,
                mx: 'auto',
            }}
        >
            <Typography
                ref={headingRef}
                variant="h6"
                component="h2"
                // Focusable by script, but not a tab stop of its own.
                tabIndex={-1}
                sx={{ outline: 'none' }}
            >
                Choose a session
            </Typography>

            <SessionPicker
                sessions={sessions}
                value={value}
                onChange={onChange}
                loading={loading}
            />

            <m.div whileTap={{ scale: 0.97 }} whileHover={{ scale: 1.02 }}>
                <Button
                    variant="contained"
                    color="primary"
                    size="large"
                    fullWidth
                    startIcon={
                        isStarting ? (
                            <CircularProgress size={20} color="inherit" />
                        ) : (
                            <PlayArrowIcon />
                        )
                    }
                    onClick={() => void handleStart()}
                    disabled={isStarting || !value}
                >
                    {isStarting ? 'Starting' : 'Start simulation'}
                </Button>
            </m.div>
        </Box>
    );
};

// Memoised: RaceSimulator re-renders on driver, lap and connection changes, and
// this subtree is expensive — MUI Autocompletes re-run their
// renderInput/renderOption closures and Emotion re-serialises every sx object.
export default memo(SessionControlPanel);
