import { createTheme } from '@mui/material';
import { cssEase, DUR, EASE, ms } from './motion';
import {
    APP_BAR_BG,
    APP_BG,
    BORDER_STRONG,
    BORDER_SUBTLE,
    BRAND_RED,
    BRAND_RED_DARK,
    BRAND_RED_LIGHT,
    CANVAS_BG,
    ERROR_RED,
    ERROR_RED_DARK,
    FONT_FAMILY,
    FONT_SIZE,
    FONT_WEIGHT,
    LETTER_SPACING,
    LIVE_GREEN,
    OVERLAY_BG,
    OVERLAY_SHADOW,
    PAPER_BG,
    RADIUS_CONTROL,
    RADIUS_PANEL,
    SCROLLBAR_THUMB,
    TEXT_DISABLED,
    TEXT_PRIMARY,
    TEXT_SECONDARY,
    WARNING_AMBER,
    WARNING_AMBER_DARK,
    WASH_HOVER,
    WASH_SELECTED,
} from './tokens';

/**
 * How every popup comes in: a fade and a short rise, by CSS alone. `translate`
 * and not `transform`, which MUI places some of them with.
 */
const popupEntrance = {
    animation: `f1v-popup-in ${ms(DUR.fast)} ${cssEase(EASE.out)}`,
    '@media (prefers-reduced-motion: reduce)': { animationName: 'f1v-fade-in' },
} as const;

/** MUI's own entrance, which would run on top of that one, is skipped. */
const popupDuration = { enter: 0, exit: DUR.fast * 1000 } as const;

/**
 * What every menu, popup and dialog sits on. Opaque, because a popup opens over
 * other controls and must not show them through its own; and the only surface
 * with a shadow, because it is the only one that lies over another.
 */
const overlaySurface = {
    backgroundColor: OVERLAY_BG,
    border: `1px solid ${BORDER_SUBTLE}`,
    boxShadow: OVERLAY_SHADOW,
    ...popupEntrance,
} as const;

/** The smallest a control may be to the touch, in pixels. */
const TOUCH_TARGET = 44;

/**
 * The broadcast theme.
 *
 * Extracted from App.tsx so it can be asserted on directly in tests — the
 * focus ring and the reduced-motion mode are both opt-ins that a future theme
 * refactor could silently drop.
 */
export const broadcastTheme = createTheme({
    // Every palette entry and shape is also a CSS variable (`--mui-…`), so a
    // colour can be mixed, inspected or overridden in CSS without a render.
    cssVariables: true,
    // MUI 9 renders no focus ring unless this option is passed, so every
    // button in the app was operable by keyboard but invisible to it.
    // White gives 18:1 on these dark surfaces; the default (primary #e10600)
    // is 3.8:1 and disappears entirely on the red contained buttons.
    focusVisible: { outlineColor: TEXT_PRIMARY, outlineWidth: 2, outlineOffset: 2 },
    palette: {
        mode: 'dark',
        primary: {
            main: BRAND_RED,
            // The main red is 3.8:1 on the page and 3.4:1 on a panel: enough for
            // a mark or a button's fill, not for body-sized text.
            light: BRAND_RED_LIGHT,
            dark: BRAND_RED_DARK,
        },
        secondary: { main: TEXT_PRIMARY },
        // Named, because MUI's own error red sat beside the brand's and the two
        // could not be told apart. Always shown with an icon.
        error: { main: ERROR_RED, dark: ERROR_RED_DARK },
        warning: { main: WARNING_AMBER, dark: WARNING_AMBER_DARK },
        success: { main: LIVE_GREEN },
        background: {
            default: APP_BG,
            paper: PAPER_BG,
        },
        divider: BORDER_SUBTLE,
        text: {
            primary: TEXT_PRIMARY,
            secondary: TEXT_SECONDARY,
            disabled: TEXT_DISABLED,
        },
    },
    typography: {
        fontFamily: FONT_FAMILY,
        fontWeightRegular: FONT_WEIGHT.body,
        fontWeightMedium: FONT_WEIGHT.label,
        fontWeightBold: FONT_WEIGHT.strong,
        // Titillium Web's figures are already one width; the fallback fonts'
        // need not be, and a changing telemetry value must not shift everything
        // after it sideways while the web font loads.
        allVariants: { fontVariantNumeric: 'tabular-nums', letterSpacing: LETTER_SPACING.normal },
        h1: {
            fontSize: FONT_SIZE.display,
            fontWeight: FONT_WEIGHT.strong,
            fontStyle: 'italic',
            letterSpacing: LETTER_SPACING.tight,
        },
        /** The one number a screen is about. */
        h2: { fontSize: FONT_SIZE.display, fontWeight: FONT_WEIGHT.strong, lineHeight: 1.1 },
        h3: { fontSize: FONT_SIZE.xxl, fontWeight: FONT_WEIGHT.strong },
        /** Page titles: the one place capitals are a style and not data. */
        h4: {
            fontSize: FONT_SIZE.xl,
            fontWeight: FONT_WEIGHT.strong,
            fontStyle: 'italic',
            letterSpacing: LETTER_SPACING.wide,
            lineHeight: 1.15,
        },
        h5: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.strong },
        /** Panel titles and secondary values. */
        h6: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.label, lineHeight: 1.4 },
        subtitle1: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.label },
        subtitle2: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.label },
        body1: { fontSize: FONT_SIZE.md },
        body2: { fontSize: FONT_SIZE.sm },
        button: {
            fontSize: FONT_SIZE.sm,
            fontWeight: FONT_WEIGHT.label,
            textTransform: 'none',
        },
        caption: { fontSize: FONT_SIZE.xs, lineHeight: 1.5 },
        overline: { fontSize: FONT_SIZE.xs, textTransform: 'none' },
    },
    shape: { borderRadius: RADIUS_CONTROL },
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
                body: { minHeight: '100vh', backgroundColor: APP_BG },
                // A title that wraps breaks into even lines, with no word alone.
                'h1, h2, h3, h4, h5, h6': { textWrap: 'balance' },
                '@keyframes f1v-popup-in': { from: { opacity: 0, translate: '0 8px' } },
                '@keyframes f1v-fade-in': { from: { opacity: 0 } },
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
                    border: `1px solid ${BORDER_SUBTLE}`,
                    // Not on a page this dark, where nobody could see it.
                    boxShadow: 'none',
                },
                rounded: { borderRadius: RADIUS_PANEL },
            },
        },
        MuiAutocomplete: {
            styleOverrides: {
                paper: overlaySurface,
                // White rather than MUI's tint of the primary colour: red is for
                // the brand mark, the main action and the active tab.
                listbox: {
                    '& .MuiAutocomplete-option[aria-selected="true"]': {
                        backgroundColor: WASH_HOVER,
                        '&.Mui-focused, &.Mui-focusVisible': { backgroundColor: WASH_SELECTED },
                    },
                },
            },
        },
        MuiDialog: {
            defaultProps: { transitionDuration: popupDuration },
            styleOverrides: {
                paper: overlaySurface,
                // Edge to edge on a phone, where a border would frame the screen.
                paperFullScreen: { border: 0 },
            },
        },
        MuiDialogActions: { styleOverrides: { root: { padding: 16 } } },
        // The dimming behind a dialog, which takes its duration from the dialog.
        MuiBackdrop: {
            styleOverrides: { root: { animation: `f1v-fade-in ${ms(DUR.fast)}` } },
        },
        MuiMenu: {
            defaultProps: { transitionDuration: popupDuration },
            styleOverrides: { paper: overlaySurface },
        },
        // MUI's own minimum is for phones alone, and lower with a pointer.
        MuiMenuItem: { styleOverrides: { root: { minHeight: TOUCH_TARGET } } },
        MuiPopover: {
            defaultProps: { transitionDuration: popupDuration },
            styleOverrides: { paper: overlaySurface },
        },
        MuiSnackbar: {
            defaultProps: { transitionDuration: popupDuration },
            styleOverrides: { root: popupEntrance },
        },
        MuiTooltip: {
            defaultProps: { slotProps: { transition: { timeout: popupDuration } } },
            styleOverrides: {
                tooltip: { ...overlaySurface, color: TEXT_PRIMARY, fontSize: FONT_SIZE.xs },
            },
        },
        MuiButton: {
            defaultProps: { disableElevation: true },
            styleOverrides: {
                root: { minHeight: TOUCH_TARGET },
                sizeSmall: { fontSize: FONT_SIZE.sm },
                sizeLarge: { fontSize: FONT_SIZE.md },
            },
        },
        // A field is a well cut into its panel, edged like every other surface.
        // Focus turns the edge white, as the focus ring is: red is for the mark,
        // the primary action and the current tab.
        MuiOutlinedInput: {
            styleOverrides: {
                root: {
                    backgroundColor: CANVAS_BG,
                    '& .MuiOutlinedInput-notchedOutline': { borderColor: BORDER_SUBTLE },
                    '&:hover:not(.Mui-disabled) .MuiOutlinedInput-notchedOutline': {
                        borderColor: BORDER_STRONG,
                    },
                    '&.Mui-focused:not(.Mui-error) .MuiOutlinedInput-notchedOutline': {
                        borderColor: TEXT_PRIMARY,
                    },
                },
            },
        },
        MuiInputLabel: {
            styleOverrides: { root: { '&.Mui-focused:not(.Mui-error)': { color: TEXT_PRIMARY } } },
        },
        MuiSlider: {
            defaultProps: { color: 'secondary' },
            styleOverrides: {
                // The hit area, which MUI draws at 42px.
                thumb: { '&::after': { width: TOUCH_TARGET, height: TOUCH_TARGET } },
                // Always there, and shown while the thumb is held: MUI grows it
                // out of the thumb, which is an entrance of its own.
                valueLabel: {
                    ...overlaySurface,
                    color: TEXT_PRIMARY,
                    fontSize: FONT_SIZE.xs,
                    transition: 'none',
                    '&:not(.MuiSlider-valueLabelOpen)': { display: 'none' },
                },
            },
        },
        // Still: MUI's pulse is an endless loop, one for each bar on the page.
        MuiSkeleton: { defaultProps: { animation: false } },
        MuiFormControlLabel: { styleOverrides: { label: { fontSize: FONT_SIZE.sm } } },
        MuiAppBar: {
            styleOverrides: {
                root: {
                    // Kept deliberately: the bar is genuinely translucent, so this
                    // is the only blur in the app the user can actually see.
                    background: APP_BAR_BG,
                    backdropFilter: 'blur(20px)',
                    border: 0,
                    borderBottom: `2px solid ${BRAND_RED}`,
                },
            },
        },
        // A chip is a small fact beside a bigger one, so it is quiet: an outline
        // and no fill. Its colour, where it has one, is a mark inside it.
        MuiChip: {
            defaultProps: { variant: 'outlined' },
            styleOverrides: {
                root: {
                    borderColor: BORDER_STRONG,
                    borderRadius: RADIUS_CONTROL,
                    fontSize: FONT_SIZE.xs,
                    fontWeight: FONT_WEIGHT.label,
                },
            },
        },
    },
});
