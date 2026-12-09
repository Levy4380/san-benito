export function wallDate(value: string): string {
    return value.slice(0, 10);
}

export function wallTime(value: string): string {
    return value.slice(11, 16);
}

export function firstName(fullName: string): string {
    return fullName.trim().split(/\s+/)[0] ?? fullName;
}

export function initials(fullName: string): string {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);

    return parts
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}

export function pad2(value: number): string {
    return String(value).padStart(2, '0');
}

/** Institutional time zone (d17 / d96): «hoy» never depends on the browser's zone nor on UTC. */
export const CLINIC_TIME_ZONE = 'America/Argentina/Buenos_Aires';

const clinicClock = new Intl.DateTimeFormat('en-CA', {
    timeZone: CLINIC_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
});

/** Current wall-clock time in Buenos Aires as `Y-m-d H:i:s` (same shape the server sends in `now`). */
export function clinicNow(): string {
    const parts = Object.fromEntries(clinicClock.formatToParts(new Date()).map((part) => [part.type, part.value]));

    return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
}

export function todayKey(): string {
    return clinicNow().slice(0, 10);
}

export function isWeekendKey(dateKey: string): boolean {
    const [year, month, day] = dateKey.split('-').map(Number);
    const weekday = new Date(year, (month ?? 1) - 1, day).getDay();

    return weekday === 0 || weekday === 6;
}

export function formatDateLabel(dateKey: string): string {
    const [year, month, day] = dateKey.split('-').map(Number);

    return new Date(year, (month ?? 1) - 1, day).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** «mié 3 dic»: compact date for cards and lists (never show raw Y-m-d to people). */
export function shortDateLabel(dateKey: string): string {
    const [year, month, day] = dateKey.slice(0, 10).split('-').map(Number);

    return new Date(year, (month ?? 1) - 1, day).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** «Hoy · lunes 7 dic», «Mañana · …», «Ayer · …» or «jueves 10 dic»: day header of turno lists (d80). */
export function dayHeading(dateKey: string, today: string = todayKey()): string {
    const key = dateKey.slice(0, 10);
    const [year, month, day] = key.split('-').map(Number);
    const label = new Date(year, (month ?? 1) - 1, day)
        .toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'short' })
        .replace(/[,.]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    const relative = key === today ? 'Hoy' : key === addDays(today, 1) ? 'Mañana' : key === addDays(today, -1) ? 'Ayer' : null;

    return relative ? `${relative} · ${label}` : label;
}

export function minutesBetween(start: string, end: string): number {
    const [startHour, startMinute] = start.split(':').map(Number);
    const [endHour, endMinute] = end.split(':').map(Number);

    return (endHour ?? 0) * 60 + (endMinute ?? 0) - ((startHour ?? 0) * 60 + (startMinute ?? 0));
}

export function addMonths(dateKey: string, delta: number): string {
    const [year, month] = dateKey.split('-').map(Number);
    const date = new Date(year, (month ?? 1) - 1 + delta, 1);

    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-01`;
}

export function addDays(dateKey: string, delta: number): string {
    const [year, month, day] = dateKey.split('-').map(Number);
    const date = new Date(year, (month ?? 1) - 1, (day ?? 1) + delta);

    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function lastDateOfMonth(monthKey: string): string {
    const [year, month] = monthKey.split('-').map(Number);
    const last = new Date(year, month ?? 1, 0).getDate();

    return `${year}-${pad2(month ?? 1)}-${pad2(last)}`;
}

export function monthTitle(dateKey: string): string {
    const [year, month] = dateKey.split('-').map(Number);
    const date = new Date(year, (month ?? 1) - 1, 1);

    return date.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
}

export type CalDay = {
    key: string;
    day: number;
    inMonth: boolean;
};

export function monthGrid(dateKey: string): CalDay[] {
    const [year, month] = dateKey.split('-').map(Number);
    const first = new Date(year, (month ?? 1) - 1, 1);
    const startWeekday = first.getDay();
    const daysInMonth = new Date(year, month ?? 1, 0).getDate();
    const prevMonthDays = new Date(year, (month ?? 1) - 1, 0).getDate();
    const cells: CalDay[] = [];

    for (let i = 0; i < 42; i++) {
        const offset = i - startWeekday;
        if (offset < 0) {
            const day = prevMonthDays + offset + 1;
            const date = new Date(year, (month ?? 1) - 2, day);
            cells.push({
                key: `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(day)}`,
                day,
                inMonth: false,
            });
        } else if (offset >= daysInMonth) {
            const day = offset - daysInMonth + 1;
            const date = new Date(year, month ?? 1, day);
            cells.push({
                key: `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(day)}`,
                day,
                inMonth: false,
            });
        } else {
            const day = offset + 1;
            cells.push({
                key: `${year}-${pad2(month ?? 1)}-${pad2(day)}`,
                day,
                inMonth: true,
            });
        }
    }

    return cells;
}
