import type { ClinicSchedule, SharedData } from '@/types';
import { usePage } from '@inertiajs/react';

export type { ClinicSchedule };

const FALLBACK: ClinicSchedule = {
    openDays: [1, 2, 3, 4, 5, 6, 7],
    opensAt: '07:00',
    closesAt: '21:00',
    exceptions: [],
};

export function useClinic(): ClinicSchedule {
    const clinic = usePage<SharedData>().props.clinic;

    if (!clinic) {
        return FALLBACK;
    }

    return {
        ...clinic,
        exceptions: clinic.exceptions ?? [],
    };
}

export function clockMinutes(value: string): number {
    const [hour, minute] = value.split(':').map(Number);

    return (hour ?? 0) * 60 + (minute ?? 0);
}

export function isoWeekday(dateKey: string): number {
    const [year, month, day] = dateKey.split('-').map(Number);
    const weekday = new Date(year, (month ?? 1) - 1, day).getDay();

    return weekday === 0 ? 7 : weekday;
}

function clockFromMinutes(minutes: number): string {
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** Hours that apply to one civil day. Null when the sanatorium is closed. An exception replaces the weekly schedule. */
export function clinicHours(dateKey: string, clinic: ClinicSchedule): { opensAt: string; closesAt: string } | null {
    const exception = (clinic.exceptions ?? []).find((item) => item.date === dateKey);

    if (exception) {
        if (exception.closed || !exception.opensAt || !exception.closesAt) {
            return null;
        }

        return { opensAt: exception.opensAt, closesAt: exception.closesAt };
    }

    if (!clinic.openDays.includes(isoWeekday(dateKey))) {
        return null;
    }

    return { opensAt: clinic.opensAt, closesAt: clinic.closesAt };
}

export function isClinicOpen(dateKey: string, clinic: ClinicSchedule): boolean {
    return clinicHours(dateKey, clinic) !== null;
}

/** Closed days fade on the calendar. A date with different hours is marked solid. */
export function clinicDayMark(dateKey: string, clinic: ClinicSchedule): 'closed' | 'shifted' | null {
    const exception = (clinic.exceptions ?? []).find((item) => item.date === dateKey);

    if (exception) {
        if (exception.closed || !exception.opensAt || !exception.closesAt) {
            return 'closed';
        }

        const weeklyOpen = clinic.openDays.includes(isoWeekday(dateKey));
        const sameHours = exception.opensAt === clinic.opensAt && exception.closesAt === clinic.closesAt;

        return weeklyOpen && sameHours ? null : 'shifted';
    }

    if (!clinic.openDays.includes(isoWeekday(dateKey))) {
        return 'closed';
    }

    return null;
}

/** Intersection of the hours of the given days. Null if one is closed or the ranges do not overlap. */
export function sharedClinicBounds(dateKeys: string[], clinic: ClinicSchedule): { opensAt: string; closesAt: string } | null {
    if (dateKeys.length === 0) {
        return null;
    }

    let open = 0;
    let close = 24 * 60;

    for (const dateKey of dateKeys) {
        const hours = clinicHours(dateKey, clinic);

        if (!hours) {
            return null;
        }

        open = Math.max(open, clockMinutes(hours.opensAt));
        close = Math.min(close, clockMinutes(hours.closesAt));
    }

    if (open >= close) {
        return null;
    }

    return { opensAt: clockFromMinutes(open), closesAt: clockFromMinutes(close) };
}

export function closedWeekdays(openDays: number[]): number[] {
    return [1, 2, 3, 4, 5, 6, 7].filter((day) => !openDays.includes(day));
}

export const WEEKDAYS: { iso: number; label: string; short: string }[] = [
    { iso: 1, label: 'Lunes', short: 'lun' },
    { iso: 2, label: 'Martes', short: 'mar' },
    { iso: 3, label: 'Miércoles', short: 'mié' },
    { iso: 4, label: 'Jueves', short: 'jue' },
    { iso: 5, label: 'Viernes', short: 'vie' },
    { iso: 6, label: 'Sábado', short: 'sáb' },
    { iso: 7, label: 'Domingo', short: 'dom' },
];

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** «Todos los días», «Lun a vie», «Lun, mié y vie» (Configuración hub, d57). */
export function openDaysLabel(openDays: number[]): string {
    const days = [...new Set(openDays)].sort((a, b) => a - b);
    const short = (iso: number) => WEEKDAYS.find((day) => day.iso === iso)?.short ?? '';

    if (days.length === 0) {
        return 'Cerrado';
    }

    if (days.length === 7) {
        return 'Todos los días';
    }

    if (days.length === 1) {
        return capitalize(short(days[0]));
    }

    const contiguous = days.every((day, index) => index === 0 || day === days[index - 1] + 1);

    if (contiguous && days.length > 2) {
        return capitalize(`${short(days[0])} a ${short(days[days.length - 1])}`);
    }

    const names = days.map(short);

    return capitalize(`${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`);
}

/** «Cerrado» or «08:00–13:00» for one exception row. */
export function exceptionHoursLabel(item: { closed: boolean; opensAt: string | null; closesAt: string | null }): string {
    if (item.closed || !item.opensAt || !item.closesAt) {
        return 'Cerrado';
    }

    return `${item.opensAt}–${item.closesAt}`;
}
