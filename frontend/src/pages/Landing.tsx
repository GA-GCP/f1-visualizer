import { useAuth0 } from '@auth0/auth0-react';
import { Box, Typography, Button } from '@mui/material';
import { m } from 'framer-motion';
import React from 'react';
import { useLocation } from 'react-router-dom';
import consolePhone from '../assets/console-phone.webp';
import consoleDesktop from '../assets/console.webp';
import SplashBackground from '../components/splash/SplashBackground';
import Wordmark from '../components/splash/Wordmark';
import { FOOTER_NOTE } from '../components/ui/footerNote';
import { DUR, EASE, LANDING, LOOP } from '../theme/motion';
import { BORDER_SUBTLE, BRAND_GLOW, OVERLAY_SHADOW, RADIUS_PANEL } from '../theme/tokens';

/**
 * The live console, as `pnpm screenshots` photographs it. The sizes are the
 * files' own, so the page keeps their room while they load; e2e/landing.spec.ts
 * holds them to that.
 */
const CONSOLE = { src: consoleDesktop, width: 1440, height: 822 };
const CONSOLE_PHONE = { srcSet: consolePhone, width: 1082, height: 2202 };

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
            style={{
                position: 'relative',
                minHeight: '100vh',
                display: 'flex',
                flexDirection: 'column',
            }}
        >
            {/* The splash screen's animated background, held still behind the
                page as it scrolls */}
            <Box sx={{ position: 'fixed', inset: 0 }}>
                <SplashBackground />
            </Box>

            {/* Main content — relative, above the background */}
            <Box
                sx={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    flexGrow: 1,
                    gap: 2,
                    px: 2,
                    // Less above the title on a short page, for the button's sake.
                    pt: 'clamp(16px, 8vh, 80px)',
                }}
            >
                <Wordmark timing={LANDING.wordmark} heading />

                {/* Tagline */}
                <m.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: DUR.slow, delay: LANDING.tagline, ease: EASE.out }}
                >
                    <Typography color="textSecondary" sx={{ textAlign: 'center' }}>
                        Follow Formula 1 sessions, lap by lap.
                    </Typography>
                </m.div>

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

                {/* What signing in leads to. It may run past the first screen:
                    the title and the button are above it. */}
                <m.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: DUR.slow, delay: LANDING.image, ease: EASE.out }}
                    style={{ width: '100%', marginTop: 32 }}
                >
                    <picture>
                        {/* Below `sm`, where the desktop's would be too small to read */}
                        <source media="(max-width: 599.95px)" {...CONSOLE_PHONE} />
                        <Box
                            component="img"
                            {...CONSOLE}
                            alt="The live console: a driver’s speed, gear and pedals beside the circuit they are driving"
                            sx={{
                                display: 'block',
                                width: '100%',
                                maxWidth: { xs: 320, sm: 1040 },
                                height: 'auto',
                                mx: 'auto',
                                border: `1px solid ${BORDER_SUBTLE}`,
                                borderRadius: `${RADIUS_PANEL}px`,
                                boxShadow: OVERLAY_SHADOW,
                            }}
                        />
                    </picture>
                </m.div>
            </Box>

            <Box
                component="footer"
                sx={{ position: 'relative', px: 2, py: 4, textAlign: 'center' }}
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
