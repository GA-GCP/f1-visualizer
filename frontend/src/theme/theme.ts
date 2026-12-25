import { createTheme } from '@mui/material';
import { cssEase, DUR, EASE } from './motion';
import {
    APP_BG,
    BORDER_SUBTLE,
    BRAND_RED,
    BRAND_RED_LIGHT,
    FONT_FAMILY,
    OVERLAY_BG,
    PAPER_BG,
    SCROLLBAR_THUMB,
    TEXT_DISABLED,
} from './tokens';

/**
 * What every menu, popup and dialog sits on. Opaque, because a popup opens over
 * other controls and must not show them through its own.
 */
const overlaySurface = {
    backgroundColor: OVERLAY_BG,
    border: `1px solid ${BORDER_SUBTLE}`,
} as const;

/**
 * The broadcast theme.
 *
 * Extracted from App.tsx so it can be asserted on directly in tests — the
 * focus ring and the reduced-motion mode are both opt-ins that a future theme
 * refactor could silently drop.
 */
export const broadcastTheme = createTheme({
    // MUI 9 renders no focus ring unless this option is passed, so every
    // button in the app was operable by keyboard but invisible to it.
    // White gives 18:1 on these dark surfaces; the default (primary #e10600)
    // is 3.8:1 and disappears entirely on the red contained buttons.
    focusVisible: { outlineColor: '#ffffff', outlineWidth: 2, outlineOffset: 2 },
    palette: {
        mode: 'dark',
        primary: {
            main: BRAND_RED,
            // #e10600 is only 3.8:1 on the page and 3.4:1 on a panel, which is
            // fine for large headings but not for body-sized text, nor for a
            // panel's 20px h6. Use `primary.light` wherever red carries those.
            light: BRAND_RED_LIGHT,
        },
        secondary: { main: '#ffffff' },
        background: {
            default: APP_BG,
            paper: PAPER_BG,
        },
        text: {
            primary: '#ffffff',
            secondary: 'rgba(255,255,255,0.7)',
            // 4.6:1 on #121212 — the floor for anything that is real copy
            // rather than decoration. Ad-hoc alphas around 0.35 were being used
            // for readable text at roughly 3:1.
            disabled: TEXT_DISABLED,
        },
    },
    typography: {
        fontFamily: FONT_FAMILY,
        // Titillium Web has proportional figures by default, so a changing
        // telemetry value shifted everything after it sideways on every commit.
        allVariants: { fontVariantNumeric: 'tabular-nums' },
        h1: { fontWeight: 700, fontStyle: 'italic', letterSpacing: '-0.02em' },
        h4: {
            fontWeight: 700,
            fontStyle: 'italic',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
        },
        h6: { fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em' },
        body1: { fontSize: '1.1rem' },
    },
    shape: { borderRadius: 4 },
    // MUI's transitions ran on their own defaults, so its Dialog, Grow and
    // ripple timings had no relationship to framer's. Both now come from
    // theme/motion.ts; MUI wants milliseconds.
    transitions: {
        duration: {
            shortest: DUR.fast * 1000,
            shorter: DUR.base * 1000,
            short: DUR.base * 1000,
            standard: DUR.slow * 1000,
            complex: DUR.reveal * 1000,
        },
        easing: {
            easeOut: cssEase(EASE.out),
            easeIn: cssEase(EASE.in),
            easeInOut: cssEase(EASE.inOut),
            sharp: cssEase(EASE.inOut),
        },
    },
    // MUI's own transitions (Dialog Fade, Autocomplete Grow, Slider thumb,
    // ripples) follow the OS preference. MUI's value is 'system'; framer's
    // equivalent is <MotionConfig reducedMotion="user"> below.
    motion: { reducedMotion: 'system' },
    components: {
        MuiCssBaseline: {
            styleOverrides: {
                html: {
                    // The scrollbar's track is drawn on every page, long or
                    // short, so navigating between them never shifts the page
                    // sideways. Drawn rather than reserved with
                    // `scrollbar-gutter`: the app bar cannot paint into a
                    // reserved strip, and its red rule stopped short of the
                    // window's edge beside nothing. Overlaid scrollbars take no
                    // room and are unaffected.
                    overflowY: 'scroll',
                    scrollbarColor: `${SCROLLBAR_THUMB} ${PAPER_BG}`,
                },
                body: {
                    minHeight: '100vh',
                    backgroundColor: '#000000',
                    // The gradient lives on a fixed pseudo-element rather than on
                    // the body with `background-attachment: fixed`, which is a
                    // documented Chromium scroll-repaint trigger: it re-rasterised
                    // a viewport-sized gradient on every scroll tick, and moved
                    // every blurred surface relative to its backdrop as it did so.
                    '&::before': {
                        content: '""',
                        position: 'fixed',
                        inset: 0,
                        zIndex: -1,
                        pointerEvents: 'none',
                        background: 'radial-gradient(circle at 50% 0%, #1a1a1a 0%, #000000 100%)',
                    },
                },
            },
        },
        MuiPaper: {
            styleOverrides: {
                root: {
                    // The colour is palette.background.paper, opaque, so no
                    // backdropFilter either: there is nothing to see through.
                    // MUI's dark mode lays a white gradient over an elevated
                    // Paper; without it a panel is the grey its token names.
                    backgroundImage: 'none',
                    border: `1px solid rgba(255, 255, 255, 0.1)`,
                    boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
                },
            },
        },
        MuiAutocomplete: { styleOverrides: { paper: overlaySurface } },
        MuiDialog: {
            styleOverrides: {
                paper: overlaySurface,
                // Edge to edge on a phone, where a border would frame the screen.
                paperFullScreen: { border: 0 },
            },
        },
        MuiMenu: { styleOverrides: { paper: overlaySurface } },
        MuiPopover: { styleOverrides: { paper: overlaySurface } },
        MuiTooltip: { styleOverrides: { tooltip: overlaySurface } },
        MuiAppBar: {
            styleOverrides: {
                root: {
                    // Kept deliberately: the bar is genuinely translucent, so this
                    // is the only blur in the app the user can actually see. It is
                    // also much cheaper now that the backdrop behind it no longer
                    // re-rasterises on every scroll tick.
                    background: 'rgba(0, 0, 0, 0.8)',
                    backdropFilter: 'blur(20px)',
                    borderBottom: `2px solid ${BRAND_RED}`,
                    boxShadow: 'none',
                },
            },
        },
        MuiChip: {
            styleOverrides: {
                root: {
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    border: '1px solid rgba(255,255,255,0.2)',
                },
            },
            variants: [
                {
                    props: { variant: 'filled', color: 'success' },
                    style: {
                        backgroundColor: 'rgba(0, 255, 0, 0.1)',
                        color: '#00ff00',
                        border: '1px solid #00ff00',
                        boxShadow: '0 0 10px rgba(0, 255, 0, 0.2)',
                    },
                },
            ],
        },
    },
});
