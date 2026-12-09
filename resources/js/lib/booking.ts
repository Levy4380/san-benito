import { useJsonResource } from '@/lib/use-json-resource';
import type { AppointmentRecord, AvailabilityWindowRecord, Slot, SurgeryRecord } from '@/types';

export type Coverage = 'particular' | 'health_insurance';

export type InsuranceOption = { id: number; name: string };

export type PatientOption = { id: number; name: string; dni?: string; health_insurance?: InsuranceOption | null };

export type SpecialtyOption = { id: number; name: string };

export type BookingProfessional = {
    id: number;
    name: string;
    specialties: SpecialtyOption[];
    /** Obras sociales the professional accepts (d40); unknown = let the server decide. */
    healthInsuranceIds?: number[];
};

/** `GET /professionals/{id}/slot-options`: one payload for every slot picker (patient, own agenda, staff). */
export type SlotOptions = {
    professional: BookingProfessional & { slotMinutes: number };
    today: string;
    date: string;
    month: string;
    days: string[];
    slots: Slot[];
    tones: Record<string, 'empty' | 'has' | 'full'>;
    /** Staff and the owner: days the professional does not attend (all day), d95. */
    offDays?: string[];
    offerMode: 'all' | 'earliest-per-day';
    canOverbook: boolean;
    /** Staff and the agenda owner only. `surgeries`: the professional's scheduled surgeries of the day (d61). */
    timeline: { windows: AvailabilityWindowRecord[]; appointments: AppointmentRecord[]; surgeries?: SurgeryRecord[]; now: string } | null;
};

/** Loads slot options for a professional; refetches when the day or month changes or `reload()` is called. */
export function useSlotOptions(professionalId: number, date: string | null, month: string | null) {
    const params = new URLSearchParams();
    if (date) {
        params.set('date', date);
    }
    if (month) {
        params.set('month', month);
    }
    const query = params.toString();

    return useJsonResource<SlotOptions>(`/professionals/${professionalId}/slot-options${query ? `?${query}` : ''}`);
}

/** `YYYY-MM-DD HH:mm:ss` + minutes, same wall-clock format. */
export function addMinutes(startsAt: string, minutes: number): string {
    const [day, time] = startsAt.split(' ');
    const [h, m] = time.split(':').map(Number);
    const total = h * 60 + m + minutes;
    const pad = (value: number) => String(value).padStart(2, '0');

    return `${day} ${pad(Math.floor(total / 60) % 24)}:${pad(total % 60)}:00`;
}
