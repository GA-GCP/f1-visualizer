/**
 * The framer-motion feature bundle, in its own module so it can be code-split.
 *
 * `LazyMotion` in App.tsx imports this dynamically; everything else imports `m`
 * rather than `motion`, which keeps only the ~5 kB core renderer in the entry
 * chunk and defers animation and gesture handling to this chunk.
 *
 * `domAnimation`, not `domMax`: layout projection (`layout`/`layoutId`) and
 * drag are the only things `domMax` adds, and nothing uses them since the route
 * transition and the nav indicator moved to the View Transitions API
 * (theme/routeTransition.ts). Using either again needs `domMax` back — without
 * it they silently do nothing rather than failing the build.
 */
import { domAnimation } from 'framer-motion';

export default domAnimation;
