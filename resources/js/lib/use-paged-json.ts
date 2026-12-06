import { getJson } from '@/lib/json';
import { useCallback, useEffect, useRef, useState } from 'react';

export type PagedJson<T> = {
    items: T[];
    /** At least one first page arrived for a non-null url. */
    loaded: boolean;
    /** First page in flight (the list keeps the previous results meanwhile, d45). */
    loading: boolean;
    /** «Ver más» in flight. */
    loadingMore: boolean;
    failed: boolean;
    hasMore: boolean;
    loadMore: () => void;
    reload: () => void;
};

/**
 * Picker search paged on the server (d77): `GET url&page=N` answers `{ [key]: T[], next_page: number | null }`.
 * A new `url` starts again at page 1; `loadMore` appends the next page. `url = null` clears and skips the request.
 */
export function usePagedJson<T>(url: string | null, key: string): PagedJson<T> {
    const [items, setItems] = useState<T[]>([]);
    const [nextPage, setNextPage] = useState<number | null>(null);
    const [loaded, setLoaded] = useState(false);
    const [loading, setLoading] = useState(url !== null);
    const [loadingMore, setLoadingMore] = useState(false);
    const [failed, setFailed] = useState(false);
    const [version, setVersion] = useState(0);
    const more = useRef<AbortController | null>(null);

    const withPage = useCallback((base: string, page: number) => `${base}${base.includes('?') ? '&' : '?'}page=${page}`, []);

    useEffect(() => {
        more.current?.abort();
        setLoadingMore(false);

        if (url === null) {
            setItems([]);
            setNextPage(null);
            setLoaded(false);
            setLoading(false);
            setFailed(false);

            return;
        }

        const controller = new AbortController();
        setLoading(true);
        setFailed(false);

        getJson<Record<string, unknown>>(withPage(url, 1), controller.signal)
            .then((payload) => {
                setItems((payload[key] as T[] | undefined) ?? []);
                setNextPage((payload.next_page as number | null | undefined) ?? null);
                setLoaded(true);
                setLoading(false);
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setFailed(true);
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [url, key, version, withPage]);

    useEffect(() => () => more.current?.abort(), []);

    const loadMore = () => {
        if (url === null || nextPage === null || loadingMore || loading) {
            return;
        }
        const controller = new AbortController();
        more.current = controller;
        setLoadingMore(true);

        getJson<Record<string, unknown>>(withPage(url, nextPage), controller.signal)
            .then((payload) => {
                setItems((current) => [...current, ...((payload[key] as T[] | undefined) ?? [])]);
                setNextPage((payload.next_page as number | null | undefined) ?? null);
                setLoadingMore(false);
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setLoadingMore(false);
                    setFailed(true);
                }
            });
    };

    return {
        items,
        loaded,
        loading,
        loadingMore,
        failed,
        hasMore: nextPage !== null,
        loadMore,
        reload: () => setVersion((current) => current + 1),
    };
}
