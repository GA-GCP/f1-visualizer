import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { logging, type WebDriver } from 'selenium-webdriver';

/** The DevTools events read here, each with the fields used. */
interface DevToolsEvent {
    method: string;
    params: {
        frame?: { parentId?: string; url: string };
        frameId?: string;
        url?: string;
        reason?: string;
        requestId?: string;
        request?: { method: string; url: string };
        response?: { status: number; url: string };
        errorText?: string;
    };
}

/** An address without its query, which carries the sign-in's code and state. */
function address(url: string): string {
    return url.replace(/[?#].*$/, (rest) => (rest.startsWith('?') ? '?…' : ''));
}

/**
 * One line for an event that says how the page came to be where it is: a page
 * loaded or asked for, an address changed by the router, a call to the API or
 * the Auth0 stand-in, a request refused or failed. Nothing for any other.
 */
function line({ method, params }: DevToolsEvent, requests: Map<string, string>): string | null {
    switch (method) {
        case 'Page.frameRequestedNavigation':
            return `asked for ${address(params.url ?? '')} (${params.reason})`;
        case 'Page.frameNavigated':
            return params.frame && !params.frame.parentId
                ? `loaded ${address(params.frame.url)}`
                : null;
        case 'Page.navigatedWithinDocument':
            return `moved to ${address(params.url ?? '')}`;
        case 'Network.requestWillBeSent': {
            const { requestId, request } = params;
            if (!requestId || !request) return null;
            const sent = `${request.method} ${address(request.url)}`;
            requests.set(requestId, sent);
            return /\/api\/v1\/|\/authorize|\/oauth\//.test(sent) ? sent : null;
        }
        case 'Network.responseReceived':
            return params.response && params.response.status >= 400
                ? `${params.response.status} from ${address(params.response.url)}`
                : null;
        case 'Network.loadingFailed':
            return `failed: ${requests.get(params.requestId ?? '') ?? 'a request'} (${params.errorText})`;
        default:
            return null;
    }
}

/** Empties Chrome's logs, which reading does, so a test's history is its own. */
export async function forgetHistory(driver: WebDriver): Promise<void> {
    const logs = driver.manage().logs();
    await logs.get(logging.Type.PERFORMANCE);
    await logs.get(logging.Type.BROWSER);
}

/**
 * Adds what the page did during a failed attempt to the file at `path`: its
 * loads, moves, calls and console errors, in order, by the clock. A picture
 * says where a page was when its test failed, and not that it had been
 * somewhere else a moment before.
 */
export async function writeHistory(driver: WebDriver, path: string): Promise<void> {
    const logs = driver.manage().logs();
    const requests = new Map<string, string>();
    const lines: { at: number; text: string }[] = [];
    for (const entry of await logs.get(logging.Type.PERFORMANCE)) {
        const { message } = JSON.parse(entry.message) as { message: DevToolsEvent };
        const text = line(message, requests);
        if (text) lines.push({ at: entry.timestamp, text });
    }
    for (const entry of await logs.get(logging.Type.BROWSER)) {
        lines.push({ at: entry.timestamp, text: `console ${entry.level.name}: ${entry.message}` });
    }
    lines.sort((a, b) => a.at - b.at);
    const said = lines.map(({ at, text }) => `${new Date(at).toISOString().slice(11, 23)} ${text}`);
    await mkdir(dirname(path), { recursive: true });
    await appendFile(path, [`failed at ${new Date().toISOString()}`, ...said, '', ''].join('\n'));
}
