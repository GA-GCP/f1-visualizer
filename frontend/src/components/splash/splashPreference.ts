// Named for the skip it first recorded; kept, so that nobody who had skipped
// the intro is shown it again.
const SEEN_KEY = 'f1v:skip-splash';

/**
 * Whether the intro has been seen on this device: it plays once on each.
 *
 * Wrapped because storage access itself throws in some contexts (Safari private
 * browsing, site data blocked), not just returns null.
 */
export function isSplashSeen(): boolean {
    try {
        return localStorage.getItem(SEEN_KEY) === '1';
    } catch {
        return false;
    }
}

export function rememberSplash(): void {
    try {
        localStorage.setItem(SEEN_KEY, '1');
    } catch {
        // Nothing to do: it plays again after the next sign-in.
    }
}

/** Test seam, and the undo for a user who wants the intro back. */
export function forgetSplash(): void {
    try {
        localStorage.removeItem(SEEN_KEY);
    } catch {
        // ignore
    }
}
