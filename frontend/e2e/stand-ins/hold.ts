import type { IncomingMessage } from 'node:http';

/** What a page may ask to have late: the REST API's answers, or the first packet of the feed. */
export type Held = 'api' | 'feed';

/**
 * The cookie that asks for it. A cookie rather than a setting of the servers':
 * each test's browser has its own, cleared with it, and sends it with every
 * request, the socket's included.
 */
export const holdCookie = (what: Held) => `f1v-e2e-hold-${what}`;

/** How long the page asks for `what` to be held back, in milliseconds. */
export function heldFor(request: IncomingMessage, what: Held): number {
    const name = `${holdCookie(what)}=`;
    const cookies = (request.headers.cookie ?? '').split('; ');
    const held = cookies.find((cookie) => cookie.startsWith(name));
    return Number(held?.slice(name.length) ?? 0);
}
