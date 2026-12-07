import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router-dom';

/**
 * Scroll offsets by history entry, for the life of the tab.
 *
 * Module scope rather than state: the shell unmounts on logout, and an entry the
 * user goes back to should still land where they left it within the session.
 */
const positions = new Map<string, number>();

/**
 * What a page change does to the scroll position and to focus.
 *
 * BrowserRouter has no scroll handling of its own (`<ScrollRestoration>` needs
 * a data router), and the browser's restoration cannot help an SPA: the
 * document is never reloaded. So a page reached by clicking a nav link opened
 * wherever the previous page had been scrolled to — halfway down the Live
 * Console after leaving Head-to-Head from its career statistics — and Back did
 * not return to where the user had been.
 *
 * - A new entry (PUSH/REPLACE to another page) starts at the top.
 * - Back/Forward (POP) returns to the offset recorded for that entry.
 * - A change of search params only (the Data Vault's session, the Head-to-Head
 *   pairing) is not a page change and leaves the scroll alone.
 *
 * Runs in a layout effect, so the position is set in the same commit as the
 * new page and the route view transition captures the page already scrolled.
 *
 * Focus moves to the content landmark too: navigation changed the content but
 * left focus on a nav button, so a screen reader announced nothing and a
 * keyboard user carried on tabbing through the header.
 */
export function useRouteScroll(mainRef: RefObject<HTMLElement | null>): void {
    const location = useLocation();
    const navigationType = useNavigationType();

    // The entry scroll events are recorded against. Updated before the effect
    // below scrolls, so the scroll it causes is recorded for the new entry and
    // cannot overwrite the one being left.
    const entryRef = useRef(location.key);
    useLayoutEffect(() => {
        entryRef.current = location.key;
    }, [location.key]);

    useEffect(() => {
        let frame = 0;
        const record = () => {
            if (frame) return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                positions.set(entryRef.current, window.scrollY);
            });
        };
        window.addEventListener('scroll', record, { passive: true });
        return () => {
            window.removeEventListener('scroll', record);
            cancelAnimationFrame(frame);
        };
    }, []);

    // The browser would otherwise restore its own idea of the offset on POP,
    // racing the one set below.
    useLayoutEffect(() => {
        if (!('scrollRestoration' in window.history)) return;
        const previous = window.history.scrollRestoration;
        window.history.scrollRestoration = 'manual';
        return () => {
            window.history.scrollRestoration = previous;
        };
    }, []);

    // A page change is a change of path. The effect also runs on a change of
    // search params (a new entry key), which must leave the scroll alone.
    const shownPathRef = useRef(location.pathname);
    useLayoutEffect(() => {
        if (shownPathRef.current === location.pathname) return; // initial load, or params only
        shownPathRef.current = location.pathname;
        const top = navigationType === NavigationType.Pop ? (positions.get(location.key) ?? 0) : 0;
        window.scrollTo({ top, left: 0, behavior: 'instant' });
        mainRef.current?.focus({ preventScroll: true });
    }, [location.pathname, location.key, navigationType, mainRef]);
}
