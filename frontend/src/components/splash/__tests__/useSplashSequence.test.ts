import { act, renderHook } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { INTRO } from '../../../theme/motion';
import { useSplashSequence } from '../useSplashSequence';

const mockUseReducedMotion = vi.fn(() => false);
vi.mock('framer-motion', async () => ({
    ...(await vi.importActual('framer-motion')),
    useReducedMotion: () => mockUseReducedMotion(),
}));

/** The fade out is part of the intro's time, so the sequence ends that much earlier. */
const FADE = INTRO.exit * 1000;

describe('useSplashSequence', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        mockUseReducedMotion.mockReturnValue(false);
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    const start = (options: { readiness: number; skipped?: boolean }) => {
        const onComplete = vi.fn();
        const hook = renderHook((props) => useSplashSequence(onComplete, props), {
            initialProps: options,
        });
        return { onComplete, ...hook };
    };
    const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

    it('is over at 1.2 s, fade included, when the app is ready', async () => {
        const { onComplete } = start({ readiness: 1 });

        await advance(1200 - FADE - 1);
        expect(onComplete).not.toHaveBeenCalled();

        await advance(1);
        expect(onComplete).toHaveBeenCalled();
    });

    it('ends as soon as the app is ready between 1.2 s and 1.5 s', async () => {
        const { onComplete, rerender } = start({ readiness: 0.5 });

        await advance(1250 - FADE);
        expect(onComplete).not.toHaveBeenCalled();

        rerender({ readiness: 1 });
        expect(onComplete).toHaveBeenCalled();
    });

    it('is over at 1.5 s, fade included, when the app never gets ready', async () => {
        const { onComplete } = start({ readiness: 0.25 });

        await advance(1500 - FADE - 1);
        expect(onComplete).not.toHaveBeenCalled();

        await advance(1);
        expect(onComplete).toHaveBeenCalled();
    });

    it('ends immediately when the user skips', () => {
        const { onComplete } = start({ readiness: 0, skipped: true });

        expect(onComplete).toHaveBeenCalled();
    });

    it('is a brief still under reduced motion, ready or not', async () => {
        mockUseReducedMotion.mockReturnValue(true);
        const { onComplete } = start({ readiness: 0 });

        await advance(500 - FADE);
        expect(onComplete).toHaveBeenCalled();
    });
});
