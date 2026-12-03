import { getJson } from '@/lib/json';
import { useEffect, useState } from 'react';

export type JsonResource<T> = {
    data: T | null;
    loading: boolean;
    failed: boolean;
    reload: () => void;
};

/**
 * GET a JSON endpoint for a dialog or picker (aborts on change/unmount). `url = null` skips the request.
 * Keeps the last data while a new URL loads, so layouts don't jump (d45).
 */
export function useJsonResource<T>(url: string | null): JsonResource<T> {
    const [data, setData] = useState<T | null>(null);
    const [loading, setLoading] = useState(url !== null);
    const [failed, setFailed] = useState(false);
    const [version, setVersion] = useState(0);

    useEffect(() => {
        if (url === null) {
            setLoading(false);
            return;
        }
        const controller = new AbortController();
        setLoading(true);
        setFailed(false);

        getJson<T>(url, controller.signal)
            .then((payload) => {
                setData(payload);
                setLoading(false);
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setFailed(true);
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [url, version]);

    return { data, loading, failed, reload: () => setVersion((current) => current + 1) };
}
