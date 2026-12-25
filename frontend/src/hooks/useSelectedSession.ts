import { useQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { queries } from '../api/queries';
import type { RaceSession } from '../api/referenceApi';

/**
 * The session in the address, `?session=<sessionKey>`, shared by the live
 * console and the data vault.
 *
 * In the address rather than in component state, because leaving a page
 * unmounts it: state was lost on every visit to another tab, and a link could
 * not carry it. An address that names no session, or one that is not offered,
 * stands for the first in the list.
 */
export function useSelectedSession() {
    const [searchParams, setSearchParams] = useSearchParams();
    const key = searchParams.get('session');

    const query = useQuery(queries.sessions());
    const sessions = useMemo(() => query.data ?? [], [query.data]);
    const selected = useMemo<RaceSession | null>(
        () => sessions.find((s) => String(s.sessionKey) === key) ?? sessions[0] ?? null,
        [sessions, key],
    );

    const select = useCallback(
        (session: RaceSession | null) => {
            setSearchParams(
                (previous) => {
                    const next = new URLSearchParams(previous);
                    if (session) next.set('session', String(session.sessionKey));
                    else next.delete('session');
                    return next;
                },
                // Choosing a session is not a navigation: it should not add an
                // entry the back button has to walk through.
                { replace: true },
            );
        },
        [setSearchParams],
    );

    return { query, sessions, selected, select };
}
