import { type Transition, useReducedMotion } from 'framer-motion';
import { DUR, EASE } from '../../theme/motion';

/** How a mark comes to its value: at once, for a reader who asked for no motion. */
export function useReveal(): Transition {
    return useReducedMotion() ? { duration: DUR.none } : { duration: DUR.reveal, ease: EASE.out };
}
