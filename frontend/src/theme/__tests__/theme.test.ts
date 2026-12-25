import { describe, it, expect } from 'vitest';
import { broadcastTheme } from '../theme';
import { APP_BG, BRAND_RED, FONT_SIZE, FONT_WEIGHT, OVERLAY_BG, PAPER_BG } from '../tokens';

describe('broadcastTheme', () => {
    it('opts in to the MUI focus ring', () => {
        // MUI 9 renders no focus ring at all unless createTheme receives this
        // option, so dropping it in a refactor would silently make every button
        // in the app unusable by keyboard.
        expect(broadcastTheme.focusVisible).toBeDefined();
        expect(broadcastTheme.focusVisible).toMatchObject({
            outlineColor: '#ffffff',
            outlineWidth: 2,
        });
    });

    it('follows the OS reduced-motion preference for MUI transitions', () => {
        // 'system' is MUI's value; framer's equivalent is <MotionConfig
        // reducedMotion="user">, wired separately in App.tsx.
        expect(broadcastTheme.motion?.reducedMotion).toBe('system');
    });

    it('puts no backdrop-filter on Paper', () => {
        // Every Paper in the app overrides the translucent colour with an opaque
        // one, so the blur was computed on all of them and then covered up.
        const paperRoot = broadcastTheme.components?.MuiPaper?.styleOverrides?.root;
        expect(paperRoot).not.toHaveProperty('backdropFilter');
    });

    it('paints the page one flat colour', () => {
        // A gradient behind every page put a different ground under each panel,
        // and re-rasterised on every scroll tick while it was attached to body.
        const body = broadcastTheme.components?.MuiCssBaseline?.styleOverrides as
            { body?: Record<string, unknown> } | undefined;
        expect(body?.body).toHaveProperty('backgroundColor', APP_BG);
        expect(body?.body).not.toHaveProperty('backgroundImage');
        expect(body?.body).not.toHaveProperty('&::before');
    });

    it('gives Paper an opaque surface, the same one at every elevation', () => {
        // Popups are Papers too: at 60% a dropdown let the button under it show
        // through its options. MUI's dark mode also lays a white gradient over
        // an elevated Paper, which made a panel a different grey from its token.
        expect(broadcastTheme.palette.background.paper).toBe(PAPER_BG);
        expect(PAPER_BG).toMatch(/^#[0-9a-f]{6}$/i);
        const paperRoot = broadcastTheme.components?.MuiPaper?.styleOverrides?.root;
        expect(paperRoot).not.toHaveProperty('backgroundColor');
        expect(paperRoot).toHaveProperty('backgroundImage', 'none');
    });

    it('puts every popup on the opaque overlay surface', () => {
        expect(OVERLAY_BG).toMatch(/^#[0-9a-f]{6}$/i);
        const components = broadcastTheme.components;
        for (const surface of [
            components?.MuiAutocomplete?.styleOverrides?.paper,
            components?.MuiDialog?.styleOverrides?.paper,
            components?.MuiMenu?.styleOverrides?.paper,
            components?.MuiPopover?.styleOverrides?.paper,
            components?.MuiTooltip?.styleOverrides?.tooltip,
        ]) {
            expect(surface).toHaveProperty('backgroundColor', OVERLAY_BG);
        }
    });

    it('brings every popup in with the one entrance, and no other', () => {
        const { components } = broadcastTheme;
        for (const surface of [
            components?.MuiAutocomplete?.styleOverrides?.paper,
            components?.MuiDialog?.styleOverrides?.paper,
            components?.MuiMenu?.styleOverrides?.paper,
            components?.MuiPopover?.styleOverrides?.paper,
            components?.MuiTooltip?.styleOverrides?.tooltip,
            components?.MuiSnackbar?.styleOverrides?.root,
        ]) {
            expect(surface).toHaveProperty('animation', expect.stringMatching(/^f1v-popup-in /));
            // A fade alone for a reader who asked for no motion.
            expect(surface).toHaveProperty(
                ['@media (prefers-reduced-motion: reduce)', 'animationName'],
                'f1v-fade-in',
            );
        }
        // MUI's own entrance would run on top of it.
        for (const { enter } of [
            components?.MuiDialog?.defaultProps?.transitionDuration,
            components?.MuiMenu?.defaultProps?.transitionDuration,
            components?.MuiPopover?.defaultProps?.transitionDuration,
            components?.MuiSnackbar?.defaultProps?.transitionDuration,
        ] as { enter: number }[]) {
            expect(enter).toBe(0);
        }
    });

    it('keeps a placeholder still', () => {
        // MUI's pulse never ends, and a page may show a dozen of them.
        expect(broadcastTheme.components?.MuiSkeleton?.defaultProps?.animation).toBe(false);
    });

    it('sets every variant from one scale of seven sizes and three weights', () => {
        const sizes: readonly unknown[] = Object.values(FONT_SIZE);
        const weights: readonly unknown[] = Object.values(FONT_WEIGHT);
        expect(sizes).toHaveLength(7);
        expect(weights).toHaveLength(3);
        const { typography } = broadcastTheme;
        for (const variant of [
            ...(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'subtitle1', 'subtitle2'] as const),
            ...(['body1', 'body2', 'button', 'caption', 'overline'] as const),
        ]) {
            const { fontSize, fontWeight } = typography[variant];
            expect({ variant, known: sizes.includes(fontSize) }).toEqual({ variant, known: true });
            expect({ variant, known: weights.includes(fontWeight) }).toEqual({
                variant,
                known: true,
            });
        }
    });

    it('sets nothing in capitals by itself', () => {
        // Capitals are for page titles and data codes, which are written so.
        const { button, overline } = broadcastTheme.typography;
        expect([button.textTransform, overline.textTransform]).toEqual(['none', 'none']);
    });

    it('tells an error from the brand', () => {
        // Both were the same red, so a failed request looked like the main action.
        expect(broadcastTheme.palette.primary.main).toBe(BRAND_RED);
        expect(broadcastTheme.palette.error.main).not.toBe(BRAND_RED);
    });

    it('draws the scrollbar track instead of reserving an empty strip', () => {
        // The app bar cannot paint into a reserved gutter, so its red rule
        // stopped short of the window's edge with nothing beside it.
        const html = (
            broadcastTheme.components?.MuiCssBaseline?.styleOverrides as {
                html?: Record<string, unknown>;
            }
        ).html;
        expect(html).toHaveProperty('overflowY', 'scroll');
        expect(html).toHaveProperty('scrollbarColor');
        expect(html).not.toHaveProperty('scrollbarGutter');
    });
});
