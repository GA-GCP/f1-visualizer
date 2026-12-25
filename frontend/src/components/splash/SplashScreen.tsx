import { Box, Button, Typography } from '@mui/material';
import { m } from 'framer-motion';
import React, { useCallback, useState } from 'react';
import {
    FONT_FAMILY,
    FONT_SIZE,
    FONT_WEIGHT,
    LETTER_SPACING,
    wordmarkLetterColour,
} from '../../theme/tokens';
import SplashBackground from './SplashBackground';
import SplashCircuit from './SplashCircuit';
import { rememberSplashSkip } from './splashPreference';
import SplashProgress from './SplashProgress';
import { useSplashSequence } from './useSplashSequence';

// --- Per-letter stagger text reveal ---

const TITLE_TEXT = 'F1 VISUALIZER';
const LETTERS = TITLE_TEXT.split('');

const letterContainerVariants = {
    hidden: {},
    visible: {
        transition: { staggerChildren: 0.06, delayChildren: 1.6 },
    },
};

const letterVariants = {
    hidden: { opacity: 0, y: 20, filter: 'blur(8px)' },
    visible: {
        opacity: 1,
        y: 0,
        filter: 'blur(0px)',
        transition: { duration: 0.3, ease: [0.2, 0.65, 0.3, 0.9] as const },
    },
};

// --- Splash Screen ---

interface SplashScreenProps {
    onComplete: () => void;
    /** 0..1 — how much of the startup prefetch has settled. */
    readiness: number;
    /** Names of prefetch tasks that failed, surfaced rather than swallowed. */
    failures?: string[];
}

const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete, readiness, failures = [] }) => {
    // Flipped once the per-letter reveal has finished, so the compositing
    // hints and the residual filter can be dropped.
    const [revealed, setRevealed] = React.useState(false);
    const [skipped, setSkipped] = useState(false);
    const { phase, progress } = useSplashSequence(onComplete, { readiness, skipped });

    const handleSkip = useCallback(() => {
        // Remembered, so a user who has opted out once never sees it again.
        rememberSplashSkip();
        setSkipped(true);
    }, []);

    return (
        <m.div
            key="splash"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: 0.5, ease: [0.4, 0, 1, 1] }}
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
            {/* Animated background layers */}
            <SplashBackground />

            {/* Center content wrapper (relative, above background) */}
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
                {/* Title text reveal */}
                <Box
                    sx={{ fontSize: { xs: FONT_SIZE.xxl, sm: FONT_SIZE.display }, lineHeight: 1.2 }}
                >
                    <m.div
                        variants={letterContainerVariants}
                        initial="hidden"
                        animate="visible"
                        onAnimationComplete={() => setRevealed(true)}
                        style={{
                            display: 'flex',
                            justifyContent: 'center',
                            flexWrap: 'wrap',
                        }}
                    >
                        {LETTERS.map((letter, i) => {
                            return (
                                <m.span
                                    key={i}
                                    variants={letterVariants}
                                    style={{
                                        display: 'inline-block',
                                        fontFamily: FONT_FAMILY,
                                        fontWeight: FONT_WEIGHT.strong,
                                        fontStyle: 'italic',
                                        letterSpacing: LETTER_SPACING.tight,
                                        color: wordmarkLetterColour(i, LETTERS.length),
                                        minWidth: letter === ' ' ? '0.3em' : undefined,
                                        // No inline `willChange`. framer sets
                                        // will-change for the properties it is
                                        // animating and clears it when idle;
                                        // hard-coding it here made all 13 glyphs
                                        // permanently promoted compositing layers,
                                        // for the life of the page.
                                        //
                                        // The finished variant also leaves
                                        // `filter: blur(0px)`, which is a no-op
                                        // visually but still keeps a filter region
                                        // alive per layer, so it is cleared once
                                        // the reveal has run.
                                        ...(revealed
                                            ? { filter: 'none', willChange: 'auto' }
                                            : null),
                                    }}
                                >
                                    {letter}
                                </m.span>
                            );
                        })}
                    </m.div>
                </Box>

                {/* Circuit animation */}
                <SplashCircuit phase={phase} />
            </Box>

            {/* Pit-lane progress bar */}
            <SplashProgress progress={progress} />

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
                        bottom: 136,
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
                onClick={handleSkip}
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
