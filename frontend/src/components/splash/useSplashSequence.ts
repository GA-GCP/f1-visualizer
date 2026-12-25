import { useReducedMotion } from 'framer-motion';
import { useEffect, useEffectEvent, useState } from 'react';
import { INTRO } from '../../theme/motion';

export interface SplashSequenceOptions {
    /** 0..1 — how much of the startup prefetch has settled. */
    readiness: number;
    /** Set when the user asks to skip; ends the sequence at once. */
    skipped?: boolean;
}

/**
 * Ends the intro, by one rule: at its minimum if the app is ready, as soon as it
 * is from then on, and at its maximum regardless. The app is mounted underneath
 * and every page shows its own loading state, so a slow network should not also
 * mean a longer gate.
 *
 * `onComplete` starts the fade out, whose time is taken off both.
 */
export function useSplashSequence(
    onComplete: () => void,
    { readiness, skipped = false }: SplashSequenceOptions,
): void {
    const still = useReducedMotion();
    const minimum = still ? INTRO.still : INTRO.minimum;
    const maximum = still ? INTRO.still : INTRO.maximum;

    const [minimumPassed, setMinimumPassed] = useState(false);
    const end = useEffectEvent(onComplete);

    useEffect(() => {
        const after = (seconds: number, then: () => void) =>
            setTimeout(then, (seconds - INTRO.exit) * 1000);
        const timers = [after(minimum, () => setMinimumPassed(true)), after(maximum, () => end())];
        return () => timers.forEach(clearTimeout);
    }, [minimum, maximum]);

    const over = skipped || (minimumPassed && readiness >= 1);
    useEffect(() => {
        if (over) end();
    }, [over]);
}
