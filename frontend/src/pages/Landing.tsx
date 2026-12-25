import { useAuth0 } from '@auth0/auth0-react';
import { Box, Typography, Button } from '@mui/material';
import { m } from 'framer-motion';
import React from 'react';
import { useLocation } from 'react-router-dom';
import SplashBackground from '../components/splash/SplashBackground';
import SplashCircuit from '../components/splash/SplashCircuit';
import Wordmark from '../components/splash/Wordmark';
import { FOOTER_NOTE } from '../components/ui/footerNote';
import { DUR, EASE, LANDING, LOOP } from '../theme/motion';
import { BRAND_GLOW } from '../theme/tokens';

// --- Landing Page ---

const Landing: React.FC = () => {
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
            transition={{ duration: DUR.slow }}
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
                <Wordmark timing={LANDING.wordmark} heading />

                {/* Tagline */}
                <m.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: DUR.slow, delay: LANDING.tagline, ease: EASE.out }}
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
                <SplashCircuit timing={LANDING.circuit} maxHeight="max(100px, 100dvh - 400px)" />

                {/* Login button with pulsing glow.

                    This is the only interactive element on the page, so it is in
                    within ~600 ms rather than the 2.2 s it used to wait; the title
                    reveal and the rest of the decoration keep their own timing and
                    continue around it. */}
                <m.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: DUR.slow, delay: LANDING.button, ease: EASE.out }}
                    style={{ position: 'relative', marginTop: 16 }}
                >
                    {/* Pulsing glow ring behind the button */}
                    <m.div
                        animate={{ opacity: [0.2, 0.5, 0.2] }}
                        transition={{ duration: LOOP.invite, repeat: Infinity, ease: 'easeInOut' }}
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
                    transition={{ duration: DUR.slow, delay: LANDING.footer }}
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
