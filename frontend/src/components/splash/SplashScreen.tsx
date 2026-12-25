import { Box, Button, Typography } from '@mui/material';
import { m } from 'framer-motion';
import React, { useState } from 'react';
import { EASE, INTRO } from '../../theme/motion';
import SplashBackground from './SplashBackground';
import SplashCircuit from './SplashCircuit';
import { rememberSplash } from './splashPreference';
import { useSplashSequence } from './useSplashSequence';
import Wordmark from './Wordmark';

interface SplashScreenProps {
    onComplete: () => void;
    /** 0..1 — how much of the startup prefetch has settled. */
    readiness: number;
    /** Names of prefetch tasks that failed, surfaced rather than swallowed. */
    failures?: string[];
}

/** The intro: a second or so after the first sign-in on a device. */
const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete, readiness, failures = [] }) => {
    const [skipped, setSkipped] = useState(false);
    useSplashSequence(
        () => {
            // However it ended: played out or skipped, it has been seen.
            rememberSplash();
            onComplete();
        },
        { readiness, skipped },
    );

    return (
        <m.div
            key="splash"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: INTRO.exit, ease: EASE.in }}
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 9999,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
            }}
            role="status"
            aria-label="Loading F1 Visualizer"
        >
            <SplashBackground />

            {/* Relative, above the background. */}
            <Box
                sx={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 4,
                    width: '100%',
                    px: 2,
                }}
            >
                <Wordmark timing={INTRO.wordmark} />
                <SplashCircuit timing={INTRO.circuit} />
            </Box>

            {/* Prefetch failures are shown rather than swallowed. Startup does not
                block on them — the page underneath fetches and reports for
                itself — but silently arriving at an empty dashboard is worse
                than a line of explanation. */}
            {failures.length > 0 && (
                <Typography
                    role="alert"
                    variant="caption"
                    sx={{
                        position: 'absolute',
                        bottom: 88,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        color: 'warning.main',
                        textAlign: 'center',
                        px: 2,
                    }}
                >
                    Could not preload {failures.join(', ')} — the dashboard will retry.
                </Typography>
            )}

            <Button
                onClick={() => setSkipped(true)}
                size="small"
                sx={{
                    position: 'absolute',
                    bottom: 32,
                    right: 32,
                    color: 'text.secondary',
                    '&:hover': { color: 'text.primary' },
                }}
            >
                Skip intro
            </Button>
        </m.div>
    );
};

export default SplashScreen;
