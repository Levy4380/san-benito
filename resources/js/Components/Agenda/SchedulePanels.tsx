import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import FieldError from '@/Components/Form/FieldError';
import NativeSelect from '@/Components/Form/NativeSelect';
import TextInput from '@/Components/Form/TextInput';
import Time24 from '@/Components/Form/Time24';
import { clinicHours, useClinic } from '@/lib/clinic';
import { addDays, formatDateLabel, wallDate, wallTime } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import type { AppointmentRecord } from '@/types';
import { router, useForm } from '@inertiajs/react';
import { ChevronRight, Plus, X } from 'lucide-react';

export type TimeRange = { start: string; end: string };

export type ScheduleRule = { id: number; weekdays: number[]; ranges: TimeRange[] };

export type ScheduleException = {
    id: number;
    starts_on: string;
    ends_on: string;
    mode: 'off' | 'custom';
    all_day: boolean;
    opens_at: string | null;
    closes_at: string | null;
    /** «Otro horario»: one or more franjas (d94). Rows saved before only have opens_at–closes_at. */
    ranges?: TimeRange[] | null;
    reason: string | null;
};

export type PendingAppointment = AppointmentRecord & { reason: string };

export type ScheduleData = { rules: ScheduleRule[]; exceptions: ScheduleException[]; pending: PendingAppointment[] };

export type ExceptionDraft = Omit<ScheduleException, 'id'> & { id: number | null };

const LETTERS = ['', 'L', 'M', 'X', 'J', 'V', 'S', 'D'];
const NAMES = ['', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const LONG = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const REASONS = ['Enfermedad', 'Vacaciones', 'Congreso', 'Trámite personal', 'Otro'];

const clock = (value: string | null) => (value ?? '').slice(0, 5);
const day = (value: string) => value.slice(0, 10);

export function weekdaysLabel(days: number[]): string {
    const sorted = [...days].sort((a, b) => a - b);
    if (sorted.length === 0) {
        return 'Sin días';
    }
    const run = sorted.every((value, index) => index === 0 || value === sorted[index - 1] + 1);
    if (run && sorted.length > 2) {
        return `${NAMES[sorted[0]]} a ${NAMES[sorted[sorted.length - 1]]}`;
    }

    return sorted.map((value) => NAMES[value]).join(', ');
}

export function shortDate(value: string): string {
    const [year, month, date] = day(value).split('-').map(Number);

    return new Date(year, (month ?? 1) - 1, date)
        .toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })
        .replace(/\./g, '');
}

function toMinutes(value: string): number {
    const [hour, minute] = value.split(':').map(Number);

    return (hour ?? 0) * 60 + (minute ?? 0);
}

/** «Turnos a reprogramar» (d63): reservations no franja covers any more. Each one opens its detail. */
export function PendingPanel({ pending, onOpen }: { pending: PendingAppointment[]; onOpen: (appointment: PendingAppointment) => void }) {
    if (pending.length === 0) {
        return <p className="text-ink-2 m-0 text-sm">No hay turnos a reprogramar.</p>;
    }

    return (
        <div className="flex flex-col gap-[var(--space-2xs)]">
            <p className="text-ink-2 m-0 text-sm">Quedaron en una excepción o fuera del horario. Reprogramalos o cancelalos.</p>
            {pending.map((appointment) => (
                <button
                    key={appointment.id}
                    type="button"
                    onClick={() => onOpen(appointment)}
                    className="border-rule bg-paper hover:bg-paper-2 focus-visible:outline-focus flex min-h-[3.25rem] w-full cursor-pointer items-center gap-[var(--space-2xs)] rounded-[var(--radius-input)] border px-[0.75rem] py-[0.5rem] text-left outline-none focus-visible:outline-2"
                >
                    <span className="flex min-w-0 flex-1 flex-col gap-[0.15rem]">
                        <span className="text-sm font-semibold">{appointment.patient?.name ?? 'Paciente'}</span>
                        <span className="text-ink-2 text-[length:var(--text-xs)]">
                            <span className="capitalize">{shortDate(appointment.starts_at)}</span> ·{' '}
                            <span className="font-mono">{wallTime(appointment.starts_at)}</span>
                            {appointment.specialty ? ` · ${appointment.specialty.name}` : ''}
                        </span>
                    </span>
                    <span className="bg-status-pending text-status-pending-ink shrink-0 rounded-full px-[0.5rem] py-[0.1rem] text-[length:var(--text-xs)] font-medium">
                        {appointment.reason}
                    </span>
                    <ChevronRight className="text-ink-2 size-[1rem] shrink-0" aria-hidden strokeWidth={2} />
                </button>
            ))}
        </div>
    );
}

/** The week at a glance: one column per weekday with its franjas as bars, scaled to [opensAt, closesAt]. Shared with the sanatorio (d82). */
export function WeekGlance({
    rangesOf,
    opensAt,
    closesAt,
    emptyLabel = 'no atiende',
}: {
    rangesOf: (weekday: number) => { start: string; end: string }[];
    opensAt: string;
    closesAt: string;
    /** Read for a day without franjas in the accessible summary. */
    emptyLabel?: string;
}) {
    const start = toMinutes(opensAt);
    const span = Math.max(toMinutes(closesAt) - start, 60);
    const summary = [1, 2, 3, 4, 5, 6, 7]
        .map((weekday) => {
            const ranges = rangesOf(weekday);

            return `${LONG[weekday]}: ${ranges.length ? ranges.map((range) => `${range.start} a ${range.end}`).join(' y ') : emptyLabel}`;
        })
        .join('. ');

    return (
        <div role="img" aria-label={summary} className="grid grid-cols-7 gap-[0.3rem]">
            {[1, 2, 3, 4, 5, 6, 7].map((weekday) => (
                <div key={weekday} className="flex flex-col items-center gap-[0.2rem]">
                    <span className="text-ink-2 text-[length:var(--text-xs)] font-semibold">{LETTERS[weekday]}</span>
                    <div className="bg-paper-2 relative h-[5rem] w-full rounded-[var(--radius-input)]">
                        {rangesOf(weekday).map((range) => (
                            <span
                                key={range.start}
                                className="bg-accent absolute inset-x-[2px] rounded-[2px] opacity-85"
                                style={{
                                    top: `${((toMinutes(range.start) - start) / span) * 100}%`,
                                    height: `${((toMinutes(range.end) - toMinutes(range.start)) / span) * 100}%`,
                                }}
                            />
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}

/** One schedule row: days on the left, franjas on the right, opens its editor. */
export function ScheduleRow({ days, ranges, onClick }: { days: string; ranges: { start: string; end: string }[]; onClick: () => void }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="border-rule bg-paper hover:bg-paper-2 focus-visible:outline-focus flex min-h-[3rem] w-full cursor-pointer items-start gap-[var(--space-2xs)] rounded-[var(--radius-input)] border px-[0.75rem] py-[0.6rem] text-left outline-none focus-visible:outline-2"
        >
            <span className="text-sm font-semibold">{days}</span>
            <span className="ml-auto text-right font-mono text-sm whitespace-pre-line">
                {ranges.map((range) => `${range.start}–${range.end}`).join('\n')}
            </span>
            <ChevronRight className="text-ink-2 mt-[0.1rem] size-[1rem] shrink-0" aria-hidden strokeWidth={2} />
        </button>
    );
}

/** «Qué días»: seven letter toggles (L M X J V S D). */
export function WeekdayPicker({
    value,
    onChange,
    legend = 'Qué días',
    disabledDays = [],
}: {
    value: number[];
    onChange: (days: number[]) => void;
    legend?: string;
    /** ISO weekdays that cannot be picked (the sanatorium does not open them, d98). */
    disabledDays?: number[];
}) {
    return (
        <fieldset className="m-0 flex flex-col gap-[var(--space-2xs)] border-0 p-0">
            <legend className="mb-[var(--space-2xs)] p-0 text-sm font-medium">{legend}</legend>
            <div className="grid grid-cols-7 gap-[0.3rem]">
                {[1, 2, 3, 4, 5, 6, 7].map((weekday) => {
                    const off = disabledDays.includes(weekday);
                    const on = value.includes(weekday) && !off;

                    return (
                        <button
                            key={weekday}
                            type="button"
                            aria-pressed={on}
                            aria-label={off ? `${LONG[weekday]} (el sanatorio no abre)` : LONG[weekday]}
                            disabled={off}
                            title={off ? 'El sanatorio no abre ese día' : undefined}
                            onClick={() => onChange(on ? value.filter((item) => item !== weekday) : [...value, weekday].sort((a, b) => a - b))}
                            className={cn(
                                'focus-visible:outline-focus min-h-[var(--control-h)] cursor-pointer rounded-[var(--radius-input)] border font-semibold outline-none focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-40',
                                on ? 'border-accent bg-accent text-paper' : 'border-rule bg-paper text-ink hover:bg-paper-2',
                            )}
                        >
                            {LETTERS[weekday]}
                        </button>
                    );
                })}
            </div>
        </fieldset>
    );
}

/** Two-option segmented control («No atiende | Otro horario»). */
export function ModeSegment<T extends string>({
    options,
    value,
    onChange,
    label,
}: {
    options: { value: T; label: string }[];
    value: T;
    onChange: (value: T) => void;
    label: string;
}) {
    return (
        <div role="group" aria-label={label} className="border-rule inline-flex self-start overflow-hidden rounded-[var(--radius-input)] border">
            {options.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    aria-pressed={value === option.value}
                    onClick={() => onChange(option.value)}
                    className={cn(
                        'focus-visible:outline-focus min-h-[var(--control-h-sm)] cursor-pointer border-0 px-[0.9rem] text-sm font-medium outline-none focus-visible:outline-2',
                        value === option.value ? 'bg-accent text-paper' : 'bg-paper text-ink hover:bg-paper-2',
                    )}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}

/** Pill choices (motivos). */
export function ChoiceChips({
    options,
    value,
    onChange,
    label,
}: {
    options: string[];
    value: string;
    onChange: (value: string) => void;
    label: string;
}) {
    return (
        <div role="group" aria-label={label} className="flex flex-wrap gap-[0.4rem]">
            {options.map((option) => (
                <button
                    key={option}
                    type="button"
                    aria-pressed={value === option}
                    onClick={() => onChange(option)}
                    className={cn(
                        'focus-visible:outline-focus min-h-[var(--control-h-sm)] cursor-pointer rounded-full border px-[0.8rem] text-sm font-medium outline-none focus-visible:outline-2',
                        value === option ? 'border-accent bg-accent-soft text-accent' : 'border-rule bg-paper text-ink hover:bg-paper-2',
                    )}
                >
                    {option}
                </button>
            ))}
        </div>
    );
}

/** One exception in a list: badge + dates, a detail line and «Quitar». */
export function ExceptionCard({
    badge,
    custom,
    dates,
    detail,
    removeLabel,
    onRemove,
}: {
    badge: string;
    /** «Otro horario» (accent) vs closed / not attending (pending tone). */
    custom: boolean;
    dates: string;
    detail: string;
    removeLabel: string;
    onRemove: () => void;
}) {
    return (
        <div className="border-rule bg-paper flex items-start gap-[var(--space-2xs)] rounded-[var(--radius-input)] border px-[0.75rem] py-[0.6rem]">
            <div className="flex min-w-0 flex-1 flex-col gap-[0.2rem]">
                <span className="flex flex-wrap items-center gap-[0.4rem]">
                    <span
                        className={cn(
                            'rounded-full px-[0.5rem] py-[0.1rem] text-[length:var(--text-xs)] font-semibold',
                            custom ? 'bg-accent-soft text-accent' : 'bg-status-pending text-status-pending-ink',
                        )}
                    >
                        {badge}
                    </span>
                    <span className="text-sm font-semibold capitalize">{dates}</span>
                </span>
                <span className="text-ink-2 text-[length:var(--text-xs)]">{detail}</span>
            </div>
            <Btn type="button" variant="outline" size="sm" aria-label={removeLabel} onClick={onRemove}>
                Quitar
            </Btn>
        </div>
    );
}

/** «Configurar horarios»: the week at a glance and one row per rule (d63). */
export function RulesPanel({
    rules,
    onEdit,
    onNew,
    opensAt,
    closesAt,
}: {
    rules: ScheduleRule[];
    onEdit: (rule: ScheduleRule) => void;
    onNew: () => void;
    opensAt: string;
    closesAt: string;
}) {
    const rangesOf = (weekday: number) => rules.filter((rule) => rule.weekdays.includes(weekday)).flatMap((rule) => rule.ranges);

    return (
        <div className="flex flex-col gap-[var(--space-xs)]">
            <WeekGlance rangesOf={rangesOf} opensAt={opensAt} closesAt={closesAt} />
            {rules.length === 0 ? <p className="text-ink-2 m-0 text-sm">Todavía no cargaste un horario semanal.</p> : null}
            {rules.map((rule) => (
                <ScheduleRow key={rule.id} days={weekdaysLabel(rule.weekdays)} ranges={rule.ranges} onClick={() => onEdit(rule)} />
            ))}
            <Btn type="button" variant="outline" onClick={onNew}>
                <Plus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                Agregar horario
            </Btn>
        </div>
    );
}

/** Local check of a list of franjas; null when valid. `slotMinutes` > 0 also asks each one to fit a turno. */
export function rangesError(ranges: TimeRange[], slotMinutes = 0): string | null {
    const sorted = [...ranges].sort((a, b) => a.start.localeCompare(b.start));

    if (ranges.length === 0) {
        return 'Agregá al menos una franja.';
    }
    if (ranges.some((range) => range.end <= range.start)) {
        return 'En cada franja, el fin tiene que ser posterior al inicio.';
    }
    if (slotMinutes > 0 && ranges.some((range) => toMinutes(range.end) - toMinutes(range.start) < slotMinutes)) {
        return `Cada franja tiene que durar al menos un turno (${slotMinutes} min).`;
    }
    if (sorted.some((range, index) => index > 0 && range.start < sorted[index - 1].end)) {
        return 'Dos franjas se pisan.';
    }

    return null;
}

/** «09:00 a 13:00 y 15:00 a 18:00». */
export function rangesLabel(ranges: TimeRange[]): string {
    return ranges.map((range) => `${range.start} a ${range.end}`).join(' y ');
}

/** The franjas of a day: Desde / Hasta rows, «Agregar otra franja» and a remove button. Shared by every schedule editor (d94). */
export function RangesFields({
    ranges,
    onChange,
    idPrefix,
    legend = 'Franjas',
}: {
    ranges: TimeRange[];
    onChange: (ranges: TimeRange[]) => void;
    idPrefix: string;
    legend?: string;
}) {
    return (
        <fieldset className="m-0 flex flex-col gap-[var(--space-2xs)] border-0 p-0">
            <legend className="mb-[var(--space-2xs)] p-0 text-sm font-medium">{legend}</legend>
            {ranges.map((range, index) => (
                <div key={index} className="flex items-end gap-[var(--space-2xs)]">
                    {/* Celular: Desde y Hasta uno sobre otro, así los selectores de hora no se salen del modal. */}
                    <div className="grid min-w-0 flex-1 grid-cols-1 gap-[var(--space-2xs)] sm:grid-cols-2">
                        <Field label="Desde" htmlFor={`${idPrefix}-from-${index}`} flush className="min-w-0">
                            <Time24
                                id={`${idPrefix}-from-${index}`}
                                value={range.start}
                                onChange={(value) =>
                                    onChange(ranges.map((item, position) => (position === index ? { ...item, start: value } : item)))
                                }
                            />
                        </Field>
                        <Field label="Hasta" htmlFor={`${idPrefix}-to-${index}`} flush className="min-w-0">
                            <Time24
                                id={`${idPrefix}-to-${index}`}
                                value={range.end}
                                onChange={(value) => onChange(ranges.map((item, position) => (position === index ? { ...item, end: value } : item)))}
                            />
                        </Field>
                    </div>
                    <Btn
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-[var(--control-h)] shrink-0"
                        aria-label={`Quitar franja ${range.start} a ${range.end}`}
                        disabled={ranges.length === 1}
                        onClick={() => onChange(ranges.filter((_, position) => position !== index))}
                    >
                        <X className="size-[1rem]" aria-hidden strokeWidth={2} />
                    </Btn>
                </div>
            ))}
            <Btn
                type="button"
                variant="outline"
                onClick={() => {
                    const last = ranges[ranges.length - 1];
                    onChange([...ranges, { start: last ? last.end : '09:00', end: last ? '18:00' : '13:00' }]);
                }}
            >
                <Plus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                Agregar otra franja
            </Btn>
        </fieldset>
    );
}

/** Every civil day (Y-m-d) covered by an all-day «No atiende» exception, for the orange days of the calendars (d95). */
export function offDatesOf(exceptions: ScheduleException[]): string[] {
    const dates: string[] = [];

    for (const exception of exceptions) {
        if (exception.mode !== 'off' || !exception.all_day) {
            continue;
        }
        const last = day(exception.ends_on);
        for (let cursor = day(exception.starts_on), guard = 0; cursor <= last && guard < 400; cursor = addDays(cursor, 1), guard++) {
            dates.push(cursor);
        }
    }

    return dates;
}

/** Franjas of an «otro horario» exception, also for rows that only have opens_at–closes_at. */
export function exceptionRanges(exception: Pick<ScheduleException, 'ranges' | 'opens_at' | 'closes_at'>): TimeRange[] {
    if (exception.ranges && exception.ranges.length > 0) {
        return exception.ranges;
    }

    return exception.opens_at && exception.closes_at ? [{ start: clock(exception.opens_at), end: clock(exception.closes_at) }] : [];
}

/** Editor of one rule: days + several franjas. Saving never rejects because of reservations (d63). */
export function RuleEditor({
    rule,
    baseUrl,
    slotMinutes,
    onDone,
}: {
    rule: ScheduleRule | null;
    baseUrl: string;
    slotMinutes: number;
    onDone: () => void;
}) {
    const clinic = useClinic();
    /* d98: the sanatorium is the authority: its closed weekdays cannot be picked. */
    const closedDays = [1, 2, 3, 4, 5, 6, 7].filter((weekday) => !clinic.openDays.includes(weekday));
    const form = useForm<{ weekdays: number[]; ranges: TimeRange[] }>({
        weekdays: (rule?.weekdays ?? [1, 2, 3, 4, 5]).filter((weekday) => !closedDays.includes(weekday)),
        ranges: rule?.ranges ?? [{ start: '09:00', end: '13:00' }],
    });
    const { data, setData, errors, processing } = form;
    const localError = data.weekdays.length === 0 ? 'Elegí al menos un día.' : rangesError(data.ranges, slotMinutes);
    const turns = localError
        ? 0
        : data.ranges.reduce((total, range) => total + Math.floor((toMinutes(range.end) - toMinutes(range.start)) / slotMinutes), 0);
    const serverError = errors.ranges ?? errors.weekdays ?? Object.entries(errors).find(([key]) => key.startsWith('ranges.'))?.[1];

    const submit = () => {
        if (localError) {
            return;
        }
        const options = { preserveScroll: true, preserveState: true, onSuccess: onDone };
        if (rule) {
            form.put(`${baseUrl}/rules/${rule.id}`, options);
        } else {
            form.post(`${baseUrl}/rules`, options);
        }
    };

    return (
        <form
            className="flex flex-col gap-[var(--space-sm)]"
            onSubmit={(event) => {
                event.preventDefault();
                submit();
            }}
        >
            <WeekdayPicker value={data.weekdays} onChange={(days) => setData('weekdays', days)} disabledDays={closedDays} />
            <RangesFields ranges={data.ranges} onChange={(ranges) => setData('ranges', ranges)} idPrefix="rule" />
            <p className="text-ink-2 m-0 text-sm">
                {localError
                    ? 'Se repite todas las semanas desde hoy.'
                    : `${weekdaysLabel(data.weekdays)}, ${rangesLabel(data.ranges)} · ${turns} turnos por día. Se repite todas las semanas.`}
            </p>
            {localError || serverError ? <FieldError>{localError ?? serverError}</FieldError> : null}
            <p className="text-ink-2 m-0 text-[length:var(--text-xs)]">Si algún turno reservado queda fuera, pasa a «Turnos a reprogramar».</p>
            <div className="flex flex-wrap gap-[var(--space-2xs)]">
                {rule ? (
                    <Btn
                        type="button"
                        variant="outline"
                        className="text-danger"
                        disabled={processing}
                        onClick={() => router.delete(`${baseUrl}/rules/${rule.id}`, { preserveScroll: true, preserveState: true, onSuccess: onDone })}
                    >
                        Eliminar
                    </Btn>
                ) : null}
                <Btn type="button" variant="outline" onClick={onDone}>
                    Cancelar
                </Btn>
                <Btn type="submit" className="flex-1" disabled={processing || localError !== null}>
                    Guardar
                </Btn>
            </div>
        </form>
    );
}

/** «Excepciones»: future and current exceptions with «Quitar» (d63). */
export function ExceptionsPanel({ exceptions, baseUrl, onNew }: { exceptions: ScheduleException[]; baseUrl: string; onNew: () => void }) {
    return (
        <div className="flex flex-col gap-[var(--space-2xs)]">
            {exceptions.length === 0 ? <p className="text-ink-2 m-0 text-sm">No hay excepciones cargadas.</p> : null}
            {exceptions.map((exception) => {
                const dates =
                    day(exception.starts_on) === day(exception.ends_on)
                        ? shortDate(exception.starts_on)
                        : `${shortDate(exception.starts_on)} al ${shortDate(exception.ends_on)}`;
                const detail =
                    exception.mode === 'custom'
                        ? `Atiende de ${exceptionRanges(exception)
                              .map((range) => `${range.start} a ${range.end}`)
                              .join(' y de ')}`
                        : exception.all_day
                          ? 'No atiende en todo el día'
                          : `No atiende de ${clock(exception.opens_at)} a ${clock(exception.closes_at)}`;

                return (
                    <ExceptionCard
                        key={exception.id}
                        badge={exception.mode === 'custom' ? 'Otro horario' : (exception.reason ?? 'No atiende')}
                        custom={exception.mode === 'custom'}
                        dates={dates}
                        detail={detail}
                        removeLabel={`Quitar excepción del ${formatDateLabel(day(exception.starts_on))}`}
                        onRemove={() => router.delete(`${baseUrl}/exceptions/${exception.id}`, { preserveScroll: true, preserveState: true })}
                    />
                );
            })}
            <Btn type="button" variant="outline" onClick={onNew}>
                <Plus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                Agregar excepción
            </Btn>
        </div>
    );
}

/** One exception: «No atiende» (reason, dates, all day or hours) or «Otro horario» (dates + hours). */
export function ExceptionEditor({ draft, baseUrl, today, onDone }: { draft: ExceptionDraft; baseUrl: string; today: string; onDone: () => void }) {
    const form = useForm({
        mode: draft.mode,
        starts_on: day(draft.starts_on),
        ends_on: day(draft.ends_on),
        ranges: (exceptionRanges(draft).length > 0 ? exceptionRanges(draft) : [{ start: '09:00', end: '13:00' }]) as TimeRange[],
        reason: draft.reason ?? 'Enfermedad',
    });
    const { data, setData, errors, processing } = form;
    const custom = data.mode === 'custom';
    const clinic = useClinic();
    /* d98: the sanatorium is the authority: «Otro horario» only on days it opens; «No atiende» is pointless if it is closed all the time. */
    const rangeDays: string[] = [];
    for (let cursor = data.starts_on, guard = 0; cursor !== '' && cursor <= data.ends_on && guard < 400; cursor = addDays(cursor, 1), guard++) {
        rangeDays.push(cursor);
    }
    const closedOnes = rangeDays.filter((date) => clinicHours(date, clinic) === null);
    const closedError =
        custom && closedOnes.length > 0
            ? `El sanatorio está cerrado el ${formatDateLabel(closedOnes[0])}: no se puede cargar otro horario ese día.`
            : !custom && rangeDays.length > 0 && closedOnes.length === rangeDays.length
              ? 'El sanatorio está cerrado esos días: no hace falta una excepción.'
              : null;
    const localError =
        data.ends_on < data.starts_on
            ? 'La fecha de fin no puede ser anterior a la de inicio.'
            : (closedError ?? (custom ? rangesError(data.ranges) : null));
    const serverError =
        errors.starts_on ??
        errors.ends_on ??
        errors.mode ??
        errors.reason ??
        errors.ranges ??
        Object.entries(errors).find(([key]) => key.startsWith('ranges.'))?.[1];

    const submit = () => {
        if (localError) {
            return;
        }
        form.transform((values) => ({
            mode: values.mode,
            starts_on: values.starts_on,
            ends_on: values.ends_on,
            ranges: custom ? values.ranges : null,
            reason: custom ? null : values.reason,
        }));
        const options = { preserveScroll: true, preserveState: true, onSuccess: onDone };
        if (draft.id) {
            form.put(`${baseUrl}/exceptions/${draft.id}`, options);
        } else {
            form.post(`${baseUrl}/exceptions`, options);
        }
    };

    return (
        <form
            className="flex flex-col gap-[var(--space-sm)]"
            onSubmit={(event) => {
                event.preventDefault();
                submit();
            }}
        >
            <ModeSegment
                label="Tipo de excepción"
                options={[
                    { value: 'off' as const, label: 'No atiende' },
                    { value: 'custom' as const, label: 'Otro horario' },
                ]}
                value={data.mode}
                onChange={(mode) => setData('mode', mode)}
            />
            {!custom ? <ChoiceChips label="Motivo" options={REASONS} value={data.reason} onChange={(reason) => setData('reason', reason)} /> : null}
            <div className="grid grid-cols-2 gap-[var(--space-2xs)]">
                <Field label="Desde el" htmlFor="exception-from" flush>
                    <TextInput
                        id="exception-from"
                        type="date"
                        min={today}
                        value={data.starts_on}
                        onChange={(event) => {
                            const value = event.target.value;
                            setData((current) => ({ ...current, starts_on: value, ends_on: current.ends_on < value ? value : current.ends_on }));
                        }}
                        required
                    />
                </Field>
                <Field label="Hasta el" htmlFor="exception-to" flush>
                    <TextInput
                        id="exception-to"
                        type="date"
                        min={data.starts_on}
                        value={data.ends_on}
                        onChange={(event) => setData('ends_on', event.target.value)}
                        required
                    />
                </Field>
            </div>
            {custom ? (
                <RangesFields ranges={data.ranges} onChange={(ranges) => setData('ranges', ranges)} idPrefix="exception" legend="Franjas ese día" />
            ) : null}
            <p className="text-ink-2 m-0 text-sm">
                {custom
                    ? 'Esos días se ofrecen turnos solo en estas franjas.'
                    : 'No atiende en todo el día: esos días dejan de ofrecer turnos apenas guardes. Para atender solo unas horas, usá «Otro horario».'}{' '}
                Los turnos reservados que queden afuera pasan a «Turnos a reprogramar».
            </p>
            {localError || serverError ? <FieldError>{localError ?? serverError}</FieldError> : null}
            <div className="flex flex-wrap gap-[var(--space-2xs)]">
                <Btn type="button" variant="outline" onClick={onDone}>
                    Cancelar
                </Btn>
                <Btn type="submit" className="flex-1" disabled={processing || localError !== null}>
                    Guardar excepción
                </Btn>
            </div>
        </form>
    );
}

/** A new exception for one day: «Otro horario» prefilled with that day's franjas (pencil of the week, d63). */
export function dayExceptionDraft(date: string, exceptions: ScheduleException[], windows: { starts_at: string; ends_at: string }[]): ExceptionDraft {
    const existing = exceptions.find(
        (exception) => exception.mode === 'custom' && day(exception.starts_on) <= date && day(exception.ends_on) >= date,
    );
    if (existing) {
        return existing;
    }
    const ofDay = windows.filter((window) => wallDate(window.starts_at) === date).sort((a, b) => a.starts_at.localeCompare(b.starts_at));

    return {
        id: null,
        mode: 'custom',
        starts_on: date,
        ends_on: date,
        all_day: false,
        opens_at: ofDay[0] ? wallTime(ofDay[0].starts_at) : '09:00',
        closes_at: ofDay.length ? wallTime(ofDay[ofDay.length - 1].ends_at) : '13:00',
        ranges: ofDay.length ? ofDay.map((window) => ({ start: wallTime(window.starts_at), end: wallTime(window.ends_at) })) : null,
        reason: null,
    };
}

/** d102: preset turno durations (20–60 in steps of 5); a legacy saved value outside the list stays selectable. */
const SLOT_DURATION_OPTIONS = Array.from({ length: 9 }, (_, index) => 20 + index * 5);
const slotDurationOptions = (current: number): number[] =>
    SLOT_DURATION_OPTIONS.includes(current) ? SLOT_DURATION_OPTIONS : [...SLOT_DURATION_OPTIONS, current].sort((a, b) => a - b);

const BOOKING_HORIZON_OPTIONS = [30, 60, 90, 120, 180, 365];
const bookingHorizonOptions = (current: number): number[] =>
    BOOKING_HORIZON_OPTIONS.includes(current) ? BOOKING_HORIZON_OPTIONS : [...BOOKING_HORIZON_OPTIONS, current].sort((a, b) => a - b);

/**
 * «Configurar agenda» (d91, anticipación d107): turno duration and how many of the earliest slots of each day a patient is offered.
 * Changing the duration does not touch saved rules or reservations (d20).
 */
export function AgendaSettingsPanel({
    url,
    slotMinutes,
    visibleSlots,
    horizonDays,
}: {
    url: string;
    slotMinutes: number;
    visibleSlots: number;
    horizonDays: number;
}) {
    const form = useForm({ slot_duration_minutes: slotMinutes, patient_visible_slots: visibleSlots, booking_horizon_days: horizonDays });
    const { data, setData, errors, processing } = form;
    const dirty =
        data.slot_duration_minutes !== slotMinutes || data.patient_visible_slots !== visibleSlots || data.booking_horizon_days !== horizonDays;

    return (
        <form
            className="flex flex-col gap-[var(--space-sm)]"
            onSubmit={(event) => {
                event.preventDefault();
                form.patch(url, { preserveScroll: true, preserveState: true });
            }}
        >
            <Field
                label="Duración del turno (minutos)"
                htmlFor="agenda-slot-minutes"
                error={errors.slot_duration_minutes}
                hint="No cambia los turnos ya reservados."
            >
                <NativeSelect
                    id="agenda-slot-minutes"
                    value={data.slot_duration_minutes}
                    onChange={(event) => setData('slot_duration_minutes', Number(event.target.value))}
                >
                    {slotDurationOptions(slotMinutes).map((minutes) => (
                        <option key={minutes} value={minutes}>
                            {minutes} min
                        </option>
                    ))}
                </NativeSelect>
            </Field>
            <Field
                label="Turnos libres que se ofrecen por día"
                htmlFor="agenda-visible-slots"
                error={errors.patient_visible_slots}
                hint="Limita la oferta de turnos libres para evitar agendas fragmentadas: se ofrecen solo los más tempranos de cada día."
            >
                <TextInput
                    id="agenda-visible-slots"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={20}
                    value={data.patient_visible_slots}
                    onChange={(event) => setData('patient_visible_slots', Number(event.target.value))}
                />
            </Field>
            <Field
                label="Anticipación de reservas"
                htmlFor="agenda-horizon-days"
                error={errors.booking_horizon_days}
                hint="Hasta cuántos días hacia adelante pueden reservar los pacientes."
            >
                <NativeSelect
                    id="agenda-horizon-days"
                    value={data.booking_horizon_days}
                    onChange={(event) => setData('booking_horizon_days', Number(event.target.value))}
                >
                    {bookingHorizonOptions(horizonDays).map((days) => (
                        <option key={days} value={days}>
                            {`${days} días`}
                        </option>
                    ))}
                </NativeSelect>
            </Field>
            <p className="text-ink-2 m-0 text-sm">
                {`Turnos de ${data.slot_duration_minutes} min. Se ofrece${data.patient_visible_slots === 1 ? ' solo el primer turno libre' : `n los ${data.patient_visible_slots} primeros turnos libres`} de cada día, hasta ${data.booking_horizon_days} días adelante.`}
            </p>
            <div className="flex flex-wrap gap-[var(--space-2xs)]">
                <Btn
                    type="button"
                    variant="outline"
                    disabled={!dirty || processing}
                    onClick={() =>
                        form.setData({ slot_duration_minutes: slotMinutes, patient_visible_slots: visibleSlots, booking_horizon_days: horizonDays })
                    }
                >
                    Cancelar
                </Btn>
                <Btn type="submit" className="flex-1" disabled={!dirty || processing} aria-busy={processing}>
                    {processing ? 'Guardando…' : 'Guardar'}
                </Btn>
            </div>
        </form>
    );
}
