import { cssEase, DUR, EASE, ms } from './motion';
import type { Interpolation, Theme } from '@mui/material';

/**
 * Page-to-page motion, drawn by the browser's View Transitions API.
 *
 * LayoutMain wraps each page in React's `<ViewTransition>`, keyed on the path.
 * React Router's BrowserRouter commits every navigation — links, Back and
 * Forward alike — inside `startTransition`, and React answers a transition that
 * swaps the key with `document.startViewTransition`: the browser snapshots the
 * outgoing page as an image, the DOM switches to the incoming page in one
 * commit, and these rules animate the two snapshots.
 *
 * This replaced framer-motion's `AnimatePresence mode="popLayout"`, which kept
 * both pages mounted for the length of the crossfade. Measured in Chrome on the
 * e2e build, that left the outgoing page absolutely positioned over the
 * incoming one at 50% opacity each (a double exposure), collapsed `<main>` to
 * the incoming page's loading state so the footer jumped twice (a layout shift
 * of 0.1–0.75 per navigation on desktop, up to 3.3 on a phone), showed the
 * route spinner for the whole fade and then cut to the content, and — when an
 * exit was interrupted — left the old page stuck over the new one. A snapshot
 * has no layout, so none of that can happen here, and only one page is ever in
 * the DOM.
 *
 * "Fade through" rather than a crossfade: the pages are unrelated, so the old
 * one leaves before the new one arrives instead of the two being blended.
 *
 * Where the API is missing the navigation simply commits without animation.
 */

/**
 * Material's fade-through timing: the outgoing page is gone in 90 ms, and the
 * incoming one fades in over the next ~210 ms, so the two are never both
 * legible at once.
 */
const EXIT = 0.09;
const ENTER_DELAY = 0.075;
const ENTER = DUR.base - 0.03;

export const routeTransitionStyles: Interpolation<Theme> = {
    '@keyframes f1v-route-out': {
        to: { opacity: 0, transform: 'translateY(-4px)' },
    },
    '@keyframes f1v-route-in': {
        from: { opacity: 0, transform: 'translateY(8px)' },
    },
    '@keyframes f1v-route-fade-out': { to: { opacity: 0 } },
    '@keyframes f1v-route-fade-in': { from: { opacity: 0 } },

    '::view-transition-old(.route-exit)': {
        animation: `f1v-route-out ${ms(EXIT)} linear both`,
    },
    '::view-transition-new(.route-enter)': {
        animation: `f1v-route-in ${ms(ENTER)} ${cssEase(EASE.out)} ${ms(ENTER_DELAY)} both`,
    },

    // Another session on the same page: its panels stay where they are, so the
    // one fades through to the other and nothing moves.
    '::view-transition-old(.session-exit)': {
        animation: `f1v-route-fade-out ${ms(EXIT)} linear both`,
    },
    '::view-transition-new(.session-enter)': {
        animation: `f1v-route-fade-in ${ms(ENTER)} linear ${ms(ENTER_DELAY)} both`,
    },

    // Everything outside the page — the background and the footer — switches
    // at once. Crossfading it showed the footer at both its old and its new
    // height for the length of the transition.
    '::view-transition-old(root)': { animation: 'none', display: 'none' },
    '::view-transition-new(root)': { animation: 'none' },

    // The app bar and the tabs are groups of their own, so they stay above the
    // page snapshots while a scrolled page passes under them, and do not move.
    '::view-transition-group(app-bar), ::view-transition-group(tab-bar)': { animation: 'none' },
    '::view-transition-old(app-bar), ::view-transition-old(tab-bar)': { display: 'none' },
    '::view-transition-new(app-bar), ::view-transition-new(tab-bar)': { animation: 'none' },

    // The active-page indicator slides from the old link to the new one: the
    // browser morphs the group between the two elements that carry the name.
    '::view-transition-group(nav-indicator)': {
        animationDuration: ms(DUR.base),
        animationTimingFunction: cssEase(EASE.inOut),
    },

    // Opacity only: no movement, and the indicator jumps rather than slides.
    '@media (prefers-reduced-motion: reduce)': {
        '::view-transition-old(.route-exit)': {
            animation: `f1v-route-fade-out ${ms(EXIT)} linear both`,
        },
        '::view-transition-new(.route-enter)': {
            animation: `f1v-route-fade-in ${ms(ENTER)} linear both`,
        },
        '::view-transition-group(nav-indicator)': { animation: 'none' },
    },
};
