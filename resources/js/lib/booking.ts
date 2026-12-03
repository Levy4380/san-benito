import { getJson } from '@/lib/json';
import type { AppointmentRecord, AvailabilityWindowRecord, Slot } from '@/types';
import { useEffect, useState } from 'react';

export type PatientOption = { id: number; name: string; dni?: string };

export type SpecialtyOption = { id: number; name: string };

export type BookingProfessional = { id: number; name: string; specialties: SpecialtyOption[] };

/** `GET /professionals/{id}/slot-options`: one payload for every slot picker (patient, own agenda, staff). */
export type SlotOptions = {
    professional: BookingProfessional & { slotMinutes: number };
    today: string;
    date: string;
    month: string;
    days: string[];
    slots: Slot[];
    tones: Record<string, 'empty' | 'has' | 'full'>;
    offerMode: 'all' | 'first-per-day';
    canOverbook: boolean;
    timeline: { windows: AvailabilityWindowRecord[]; appointments: AppointmentRecord[]; now: string } | null;
};

/** Loads slot options for a professional; refetches when the day or month changes or `reload()` is called. */
export function useSlotOptions(professionalId: number, date: string | null, month: string | null) {
    const [data, setData] = useState<SlotOptions | null>(null);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [version, setVersion] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        const params = new URLSearchParams();
        if (date) {
            params.set('date', date);
        }
        if (month) {
            params.set('month', month);
        }
        const query = params.toString();
        setLoading(true);
        setFailed(false);

        getJson<SlotOptions>(`/professionals/${professionalId}/slot-options${query ? `?${query}` : ''}`, controller.signal)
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
    }, [professionalId, date, month, version]);

    return { data, loading, failed, reload: () => setVersion((current) => current + 1) };
}

/** `YYYY-MM-DD HH:mm:ss` + minutes, same wall-clock format. */
export function addMinutes(startsAt: string, minutes: number): string {
    const [day, time] = startsAt.split(' ');
    const [h, m] = time.split(':').map(Number);
    const total = h * 60 + m + minutes;
    const pad = (value: number) => String(value).padStart(2, '0');

    return `${day} ${pad(Math.floor(total / 60) % 24)}:${pad(total % 60)}:00`;
}
