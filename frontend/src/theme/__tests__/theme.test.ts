import { describe, it, expect } from 'vitest';
import { broadcastTheme } from '../theme';
import { OVERLAY_BG, PAPER_BG } from '../tokens';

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

    it('does not scroll-repaint the body gradient', () => {
        // background-attachment: fixed re-rasterises a viewport-sized gradient on
        // every scroll tick; the gradient belongs on a fixed pseudo-element.
        const body = broadcastTheme.components?.MuiCssBaseline?.styleOverrides as
            { body?: Record<string, unknown> } | undefined;
        expect(body?.body).not.toHaveProperty('backgroundAttachment');
        expect(body?.body).toHaveProperty('&::before');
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
