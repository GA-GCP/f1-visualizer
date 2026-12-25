import { useAuth0 } from '@auth0/auth0-react';
import { Box, Typography, Button } from '@mui/material';
import { m } from 'framer-motion';
import React from 'react';
import { useLocation } from 'react-router-dom';
import SplashBackground from '../components/splash/SplashBackground';
import SplashCircuit from '../components/splash/SplashCircuit';
import { FOOTER_NOTE } from '../components/ui/footerNote';
import {
    BRAND_GLOW,
    FONT_FAMILY,
    FONT_SIZE,
    FONT_WEIGHT,
    LETTER_SPACING,
    wordmarkLetterColour,
} from '../theme/tokens';

// --- Per-letter stagger text reveal (adapted from SplashScreen) ---

const TITLE_TEXT = 'F1 VISUALIZER';
const LETTERS = TITLE_TEXT.split('');

const letterContainerVariants = {
    hidden: {},
    visible: {
        transition: { staggerChildren: 0.06, delayChildren: 0.5 },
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

// --- Landing Page ---

const Landing: React.FC = () => {
    // Flipped once the per-letter reveal has finished, so the compositing
    // hints and the residual filter can be dropped.
    const [revealed, setRevealed] = React.useState(false);
    const { loginWithRedirect } = useAuth0();
    const location = useLocation();

    const handleLogin = () => {
        // RequiredAuth puts the path the user actually asked for in the
        // navigation state when it bounces them here. Passing it through
        // appState is what makes a deep link survive the round trip to Auth0;
        // App.tsx narrows it to a same-origin path on the way back.
        const returnTo = (location.state as { returnTo?: string } | null)?.returnTo;
        void loginWithRedirect(returnTo ? { appState: { returnTo } } : undefined);
    };

    return (
        // No `exit` here: nothing renders Landing inside an AnimatePresence,
        // so an exit variant is a promise the route transition never keeps.
        <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            // Centred by the content's auto margins rather than by
            // justify-content, and free to scroll. justify-content: center
            // centred content taller than the page too, past both edges, where
            // overflow: hidden cut off the title and the sign-in button with
            // no way to scroll to them (a phone held sideways). Auto margins
            // centre only into spare room; without any, the content starts at
            // the top and the page scrolls.
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 9999,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                overflowX: 'hidden',
                overflowY: 'auto',
            }}
        >
            {/* Reuse the animated 4-layer background from the splash screen */}
            <SplashBackground />

            {/* Main content — relative, above the background */}
            <Box
                sx={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 2,
                    width: '100%',
                    px: 2,
                    py: 2,
                    my: 'auto',
                }}
            >
                {/* Per-letter title reveal.
                    The page's title was twelve sibling spans with no heading
                    role, so the document had no h1 and a screen reader spelled
                    it out one letter at a time. The container carries the name
                    and the level; the letters are decoration. */}
                <Box
                    sx={{ fontSize: { xs: FONT_SIZE.xxl, sm: FONT_SIZE.display }, lineHeight: 1.2 }}
                >
                    <m.div
                        role="heading"
                        aria-level={1}
                        aria-label="F1 Visualizer"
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
                                    aria-hidden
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

                {/* Tagline */}
                <m.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 1.5, ease: 'easeOut' }}
                >
                    <Typography
                        color="textSecondary"
                        sx={{ px: 2, textAlign: 'center', textWrap: 'balance' }}
                    >
                        Real-time telemetry, historical analysis and driver comparison
                    </Typography>
                </m.div>

                {/* Circuit animation (continuous, perpetual).

                    The one part of the page that can give up height. The rest
                    of the content and the footer's strip take about 400px, so
                    the drawing gets what is left, down to 100px; at 720px and
                    taller it is its full 500px-wide self. On a page of about
                    600px it used to push the button down onto the footer, and
                    a phone held sideways could not show the button at all. */}
                <SplashCircuit continuous maxHeight="max(100px, 100dvh - 400px)" />

                {/* Login button with pulsing glow.

                    This is the only interactive element on the page, so it is in
                    within ~550 ms rather than the 2.2 s it used to wait; the title
                    reveal and the rest of the decoration keep their own timing and
                    continue around it. */}
                <m.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.15, ease: 'easeOut' }}
                    style={{ position: 'relative', marginTop: 16 }}
                >
                    {/* Pulsing glow ring behind the button */}
                    <m.div
                        animate={{ opacity: [0.2, 0.5, 0.2] }}
                        transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
                        style={{
                            position: 'absolute',
                            width: '140%',
                            height: '200%',
                            top: '-50%',
                            left: '-20%',
                            background: BRAND_GLOW,
                            pointerEvents: 'none',
                            zIndex: -1,
                        }}
                    />

                    <m.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}>
                        <Button
                            variant="contained"
                            size="large"
                            onClick={handleLogin}
                            sx={{ px: 5, py: 1.5 }}
                        >
                            Sign in
                        </Button>
                    </m.div>
                </m.div>
            </Box>

            {/* Footer.

                Pinned 32px from the bottom, so on a page shorter than about
                600px (a short laptop window, a phone held sideways) it lands on
                the sign-in button. It is decoration with nothing to click: it
                takes no clicks, and it sits beneath the main content (zIndex 0
                against the content's 1), so the button is drawn over it too.
                Above the button it took the clicks aimed at the button's
                middle. */}
            <Box
                component="footer"
                sx={{
                    position: 'absolute',
                    bottom: 32,
                    left: 0,
                    right: 0,
                    px: 2,
                    textAlign: 'center',
                    zIndex: 0,
                    pointerEvents: 'none',
                }}
            >
                <m.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.5, delay: 3.0 }}
                >
                    <Typography variant="caption" color="textDisabled">
                        {FOOTER_NOTE}
                    </Typography>
                </m.div>
            </Box>
        </m.div>
    );
};

export default Landing;
