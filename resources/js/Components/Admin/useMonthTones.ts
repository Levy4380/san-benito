import { getJson } from '@/lib/json';
import { useCallback, useRef, useState } from 'react';

type Tones = Record<string, 'empty' | 'has'>;

/**
 * Month navigation for the staff agenda modals: browsing to another month only loads that month's
 * tones (the endpoint's `bookingTones` for `?date=<day 1>`). The selected day never changes until a
 * day is clicked.
 */
export function useMonthTones(endpoint: string, dayTones: Tones | undefined) {
    const [month, setMonth] = useState('');
    const [browsed, setBrowsed] = useState<{ month: string; tones: Tones } | null>(null);
    const pending = useRef<AbortController | null>(null);

    /** The day payload arrived: show its month and its tones. */
    const syncToDay = useCallback((selectedDate: string) => {
        pending.current?.abort();
        setBrowsed(null);
        setMonth(`${selectedDate.slice(0, 7)}-01`);
    }, []);

    const changeMonth = (next: string) => {
        pending.current?.abort();
        const controller = new AbortController();
        pending.current = controller;
        setMonth(next);
        getJson<{ bookingTones: Tones }>(`${endpoint}?date=${next}`, controller.signal)
            .then((payload) => setBrowsed({ month: next, tones: payload.bookingTones }))
            .catch(() => undefined);
    };

    /* Tones are keyed by date, so the day's month tones are harmless while another month loads. */
    const tones = browsed?.month === month ? browsed.tones : (dayTones ?? {});

    return { month, tones, syncToDay, changeMonth };
}
