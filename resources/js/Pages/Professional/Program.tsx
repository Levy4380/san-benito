import CalendarMonth from '@/Components/Calendar/CalendarMonth';
import DayTimeline from '@/Components/Calendar/DayTimeline';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import StepPills from '@/Components/Common/StepPills';
import WizardStickyCta, { WizardStickyAction } from '@/Components/Common/WizardStickyCta';
import { Btn } from '@/Components/Form/Btn';
import CheckLabel from '@/Components/Form/CheckLabel';
import Field from '@/Components/Form/Field';
import Time24 from '@/Components/Form/Time24';
import Empty from '@/Components/Surfaces/Empty';
import Hint from '@/Components/Surfaces/Hint';
import SlotRow from '@/Components/Surfaces/SlotRow';
import { clockMinutes, closedWeekdays, isClinicOpen, sharedClinicBounds, useClinic } from '@/lib/clinic';
import { formatDateLabel, isWeekendKey, minutesBetween, shortDateLabel, weekdayKeysOfMonth } from '@/lib/datetime';
import { phoneSurfaceRadiusClass } from '@/lib/mobile-chrome';
import { eraseRange, paintRange, toMinutes, toTime, type Range } from '@/lib/ranges';
import { cn } from '@/lib/utils';
import type { ProfessionalRecord } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { CalendarCheck, Check, ChevronRight, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

type Tone = 'empty' | 'has' | 'full';

type Props = {
    professional: ProfessionalRecord;
    month: string;
    today: string;
    tones: Record<string, Tone>;
    blockedDates: string[];
    submitUrl?: string;
    monthPath?: string;
    backHref?: string;
};

const PROGRAM_LEGEND = [
    { tone: 'empty' as const, label: 'Sin turnos' },
    { tone: 'has' as const, label: 'Con turnos libres' },
    { tone: 'full' as const, label: 'Todo reservado' },
    { tone: 'selected' as const, label: 'Seleccionado' },
];

export default function Program({
    professional,
    month: initialMonth,
    today,
    tones,
    blockedDates,
    submitUrl = '/agenda/program',
    monthPath = '/profesional/programar',
    backHref,
}: Props) {
    const clinic = useClinic();
    const shutWeekdays = closedWeekdays(clinic.openDays);
    const dayClosed = (key: string) => !isClinicOpen(key, clinic);
    const exceptionClosed = clinic.exceptions.filter((item) => item.closed).map((item) => item.date);
    const [step, setStep] = useState<'when' | 'hours'>('when');
    const [month, setMonth] = useState(initialMonth);
    const [dates, setDates] = useState<string[]>(() => (blockedDates.includes(today) || dayClosed(today) ? [] : [today]));
    const [blockWeekends, setBlockWeekends] = useState(false);
    const [start, setStart] = useState('09:00');
    const [end, setEnd] = useState('12:00');
    const [ranges, setRanges] = useState<Range[]>([]);
    const form = useForm({ dates, ranges, block_weekends: blockWeekends });
    const duration = professional.slot_duration_minutes;
    const blocked = useMemo(() => new Set(blockedDates), [blockedDates]);
    const requestedMonth = useRef(initialMonth);

    useEffect(() => {
        setDates((current) => current.filter((key) => key >= today && !blocked.has(key) && isClinicOpen(key, clinic)));
    }, [blocked, today, clinic]);

    useEffect(() => {
        if (initialMonth === requestedMonth.current) {
            setMonth(initialMonth);
        }
    }, [initialMonth]);

    const selectedDays = useMemo(() => {
        const keys = blockWeekends ? dates.filter((key) => !isWeekendKey(key)) : dates;

        return [...keys].sort();
    }, [dates, blockWeekends]);

    const paintDay = (key: string, on: boolean) => {
        if (blocked.has(key) || dayClosed(key) || (on && blockWeekends && isWeekendKey(key))) {
            return;
        }
        setDates((current) => {
            const has = current.includes(key);
            if (on && !has) {
                return [...current, key];
            }
            if (!on && has) {
                return current.filter((item) => item !== key);
            }

            return current;
        });
    };

    const toggleWeekends = (checked: boolean) => {
        setBlockWeekends(checked);
        if (checked) {
            setDates((current) => {
                const next = current.filter((key) => key >= today && !isWeekendKey(key) && !blocked.has(key) && !dayClosed(key));

                if (next.length) {
                    return next;
                }

                return !isWeekendKey(today) && !blocked.has(today) && !dayClosed(today) ? [today] : [];
            });
        }
    };

    const bounds = useMemo(() => sharedClinicBounds(selectedDays, clinic), [selectedDays, clinic]);
    const openMinutes = bounds ? clockMinutes(bounds.opensAt) : clockMinutes(clinic.opensAt);
    const closeMinutes = bounds ? clockMinutes(bounds.closesAt) : clockMinutes(clinic.closesAt);
    const withinClinic = bounds !== null && toMinutes(start) >= openMinutes && toMinutes(end) <= closeMinutes;
    const draftOk = Boolean(start && end && withinClinic && minutesBetween(start, end) >= duration);

    const addRange = () => {
        if (!draftOk) {
            return;
        }
        setRanges((current) => paintRange(current, toMinutes(start), toMinutes(end)));
    };

    const paintOnTimeline = (from: number, to: number, on: boolean) => {
        if (on) {
            setRanges((current) => paintRange(current, from, Math.min(Math.max(to, from + duration), 24 * 60 - 1)));

            return;
        }
        setRanges((current) => eraseRange(current, from, to, duration));
    };

    const timelineDate = selectedDays[0] ?? today;

    const goHours = () => {
        if (selectedDays.length === 0) {
            return;
        }
        const open = bounds ? clockMinutes(bounds.opensAt) : openMinutes;
        const close = bounds ? clockMinutes(bounds.closesAt) : closeMinutes;
        const defaultStart = Math.max(9 * 60, open);
        const defaultEnd = Math.min(12 * 60, close);
        setStart(toTime(defaultEnd > defaultStart ? defaultStart : open));
        setEnd(toTime(defaultEnd > defaultStart ? defaultEnd : close));
        setRanges([]);
        setStep('hours');
    };

    const selectWorkdaysOfMonth = () => {
        const keys = weekdayKeysOfMonth(month).filter((key) => key >= today && !blocked.has(key) && !dayClosed(key));
        if (keys.length === 0) {
            return;
        }
        setBlockWeekends(true);
        setDates(keys);
    };

    const submit = () => {
        if (ranges.length === 0) {
            return;
        }
        form.transform(() => ({ dates: selectedDays, ranges, block_weekends: blockWeekends }));
        form.post(submitUrl);
    };

    const draftProblem = (() => {
        if (!bounds) {
            return 'Los días elegidos no comparten un horario de apertura del sanatorio: programalos por separado.';
        }
        if (!start || !end || toMinutes(end) <= toMinutes(start)) {
            return 'La hora de fin tiene que ser posterior a la de inicio.';
        }
        if (!withinClinic) {
            return `El sanatorio atiende de ${bounds.opensAt} a ${bounds.closesAt}.`;
        }
        if (minutesBetween(start, end) < duration) {
            return `La franja tiene que durar al menos un turno (${duration} min).`;
        }

        return null;
    })();

    const dayCount = selectedDays.length;
    const daysWord = (count: number) => `${count} día${count === 1 ? '' : 's'}`;
    const slotsIn = (range: Range) => Math.floor(minutesBetween(range.start, range.end) / duration);

    const whenMeta =
        dayCount === 0 ? 'Elegí al menos un día.' : dayCount === 1 ? `1 día · ${shortDateLabel(selectedDays[0])}` : `${daysWord(dayCount)} elegidos`;

    const hoursMeta =
        ranges.length === 0
            ? `Agregá al menos una franja para ${daysWord(dayCount)}.`
            : `${ranges.length} franja${ranges.length === 1 ? '' : 's'} × ${daysWord(dayCount)} = ${ranges.length * dayCount} en total`;

    const daysSummary =
        dayCount === 1
            ? formatDateLabel(selectedDays[0])
            : dayCount <= 4
              ? selectedDays.map(shortDateLabel).join(', ')
              : `${daysWord(dayCount)}, del ${shortDateLabel(selectedDays[0])} al ${shortDateLabel(selectedDays[dayCount - 1])}`;

    const changeMonth = (next: string) => {
        if (next === requestedMonth.current) {
            return;
        }
        requestedMonth.current = next;
        setMonth(next);
        router.get(
            monthPath,
            { month: next },
            { preserveState: true, preserveScroll: true, replace: true, only: ['tones', 'blockedDates', 'month'] },
        );
    };

    const clearDays = () => setDates([]);
    const removeDay = (key: string) => setDates((current) => current.filter((item) => item !== key));
    const errors = Object.values(form.errors);

    return (
        <>
            <Head title="Programar horarios" />
            <PageScreen
                header={
                    <PageHeader
                        title="Programar horarios"
                        crumbs={
                            backHref
                                ? [
                                      { label: 'Profesionales', href: '/admin/profesionales' },
                                      { label: professional.display_name, href: backHref },
                                  ]
                                : []
                        }
                        backLabel="Atrás"
                        onBack={step === 'hours' ? () => setStep('when') : undefined}
                        steps={
                            <StepPills
                                steps={[
                                    { key: 'when', label: '1. Días' },
                                    { key: 'hours', label: '2. Horario' },
                                ]}
                                current={step}
                            />
                        }
                    />
                }
            >
                <StageCard id="program-body">
                    {/* One card per step: the body scrolls, the footer (summary + action) is always visible. */}
                    <div
                        className={cn('border-rule bg-paper flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border', phoneSurfaceRadiusClass)}
                    >
                        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-[var(--space-md)] max-md:p-[var(--space-xs)]">
                            {step === 'when' ? (
                                <div className="flex flex-col gap-[var(--space-sm)] md:grid md:h-full md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-[var(--space-md)]">
                                    <div className="flex shrink-0 flex-col md:h-full md:min-h-[20rem]">
                                        <CalendarMonth
                                            month={month}
                                            selectedDates={selectedDays}
                                            tones={tones}
                                            paint
                                            blockWeekends={blockWeekends}
                                            disabledDates={[...blockedDates, ...exceptionClosed]}
                                            closedWeekdays={shutWeekdays}
                                            minDate={today}
                                            onPaint={paintDay}
                                            onMonthChange={changeMonth}
                                            legend={PROGRAM_LEGEND}
                                        />
                                    </div>
                                    <section
                                        aria-labelledby="program-when-title"
                                        className="flex min-w-0 flex-col gap-[var(--space-sm)] md:min-h-0 md:overflow-y-auto"
                                    >
                                        <div className="flex flex-col gap-[0.25rem]">
                                            <h2 id="program-when-title" className="m-0 text-[length:var(--text-md)]">
                                                Elegí los días
                                            </h2>
                                            <Hint id="program-when-hint" className="m-0">
                                                Tocá o arrastrá sobre el calendario. Los días que ya tienen franjas no se pueden elegir: editalos
                                                desde el día en la agenda.
                                            </Hint>
                                        </div>
                                        <WhenToolbar
                                            blockWeekends={blockWeekends}
                                            canClear={dates.length > 0}
                                            onToggleWeekends={toggleWeekends}
                                            onClear={clearDays}
                                            onSelectWorkdays={selectWorkdaysOfMonth}
                                        />
                                        <SelectedDays days={selectedDays} onRemove={removeDay} />
                                    </section>
                                </div>
                            ) : (
                                <div className="flex flex-col gap-[var(--space-md)] md:grid md:h-full md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:grid-rows-[auto_minmax(0,1fr)]">
                                    <div className="flex flex-col gap-[0.25rem] md:col-span-2">
                                        <p className="text-ink m-0 text-sm">
                                            Las franjas se cargan en <strong className="font-medium">{daysSummary}</strong>.
                                        </p>
                                        <Hint className="m-0">
                                            Turnos de {duration} min
                                            {bounds ? ` · el sanatorio atiende de ${bounds.opensAt} a ${bounds.closesAt}` : ''}.
                                        </Hint>
                                        {errors.length > 0 ? (
                                            <p role="alert" className="m-0 mt-[0.25rem] text-sm text-[var(--color-danger)]">
                                                {errors.join(' ')}
                                            </p>
                                        ) : null}
                                    </div>

                                    {/* Phone: form + list first (touch can't drag on the timeline); md+: timeline | form. */}
                                    <section
                                        aria-labelledby="program-ranges-title"
                                        className="flex min-w-0 flex-col gap-[var(--space-sm)] md:order-2 md:min-h-0 md:overflow-y-auto"
                                    >
                                        <h2 id="program-ranges-title" className="m-0 text-[length:var(--text-md)]">
                                            Agregá las franjas
                                        </h2>
                                        <div className="flex flex-wrap items-end gap-x-[var(--space-md)] gap-y-[var(--space-xs)]">
                                            <Field
                                                label="Desde"
                                                className="max-md:grid-cols-[3.5rem_auto] max-md:items-center"
                                                htmlFor="program-start-h"
                                                flush
                                            >
                                                <Time24 id="program-start" value={start} onChange={setStart} />
                                            </Field>
                                            <Field
                                                label="Hasta"
                                                className="max-md:grid-cols-[3.5rem_auto] max-md:items-center"
                                                htmlFor="program-end-h"
                                                flush
                                            >
                                                <Time24 id="program-end" value={end} onChange={setEnd} />
                                            </Field>
                                        </div>
                                        {draftProblem ? (
                                            <Hint id="program-draft-hint" className="m-0">
                                                {draftProblem}
                                            </Hint>
                                        ) : null}
                                        <Btn
                                            type="button"
                                            variant="outline"
                                            className="max-md:w-full md:self-start"
                                            disabled={!draftOk}
                                            aria-describedby={draftProblem ? 'program-draft-hint' : undefined}
                                            onClick={addRange}
                                        >
                                            <Plus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                            Agregar franja
                                        </Btn>
                                        <div className="flex flex-col gap-[0.5rem]">
                                            <h3 className="m-0 text-sm font-medium">Franjas de cada día</h3>
                                            {ranges.length === 0 ? (
                                                <Empty className="m-0">Todavía no agregaste franjas.</Empty>
                                            ) : (
                                                ranges.map((range, index) => (
                                                    <SlotRow key={`${range.start}-${range.end}`} className="items-center">
                                                        <p className="m-0 min-w-0 flex-1 overflow-hidden text-sm text-ellipsis whitespace-nowrap">
                                                            <span className="font-mono font-medium">
                                                                {range.start} — {range.end}
                                                            </span>
                                                            <span className="text-ink-2">
                                                                {' '}
                                                                · {slotsIn(range)} turno{slotsIn(range) === 1 ? '' : 's'}
                                                            </span>
                                                        </p>
                                                        <Btn
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            className="shrink-0"
                                                            aria-label={`Quitar franja ${range.start} a ${range.end}`}
                                                            onClick={() => setRanges((current) => current.filter((_, i) => i !== index))}
                                                        >
                                                            <Minus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                                            Quitar
                                                        </Btn>
                                                    </SlotRow>
                                                ))
                                            )}
                                        </div>
                                    </section>

                                    <section
                                        aria-labelledby="program-timeline-title"
                                        className="flex min-w-0 flex-col gap-[0.5rem] md:order-1 md:min-h-0"
                                    >
                                        <div className="flex flex-col gap-[0.15rem]">
                                            <h2 id="program-timeline-title" className="m-0 text-[length:var(--text-md)]">
                                                Vista del día
                                            </h2>
                                            <Hint id="program-paint-hint" className="m-0">
                                                {bounds ? (
                                                    <>
                                                        <span className="pointer-coarse:hidden">
                                                            Arrastrá en un espacio libre para sumar una franja, o sobre una franja para recortarla.
                                                        </span>
                                                        <span className="hidden pointer-coarse:inline">Tocá un turno para sumarlo o quitarlo.</span>
                                                    </>
                                                ) : (
                                                    'Esos días no comparten un horario de apertura.'
                                                )}
                                            </Hint>
                                        </div>
                                        <DayTimeline
                                            className="max-h-none max-md:h-[22rem] md:min-h-[14rem] md:flex-1"
                                            date={timelineDate}
                                            stepMinutes={duration}
                                            label="Franjas a programar por hora"
                                            bands={ranges.map((range) => ({
                                                key: `${range.start}-${range.end}`,
                                                starts_at: `${timelineDate} ${range.start}:00`,
                                                ends_at: `${timelineDate} ${range.end}:00`,
                                            }))}
                                            blocks={[]}
                                            opensAt={bounds?.opensAt}
                                            closesAt={bounds?.closesAt}
                                            onPaint={bounds ? paintOnTimeline : undefined}
                                        />
                                    </section>
                                </div>
                            )}
                        </div>

                        <WizardStickyCta className="rounded-b-lg" meta={<span aria-live="polite">{step === 'when' ? whenMeta : hoursMeta}</span>}>
                            {step === 'when' ? (
                                <WizardStickyAction disabled={dayCount === 0} onClick={goHours}>
                                    Continuar
                                    <ChevronRight className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                </WizardStickyAction>
                            ) : (
                                <WizardStickyAction onClick={submit} disabled={form.processing || ranges.length === 0}>
                                    <Check className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    Guardar
                                </WizardStickyAction>
                            )}
                        </WizardStickyCta>
                    </div>
                </StageCard>
            </PageScreen>
        </>
    );
}

function WhenToolbar({
    blockWeekends,
    canClear,
    onToggleWeekends,
    onClear,
    onSelectWorkdays,
}: {
    blockWeekends: boolean;
    canClear: boolean;
    onToggleWeekends: (checked: boolean) => void;
    onClear: () => void;
    onSelectWorkdays: () => void;
}) {
    return (
        <div className="flex w-full flex-col gap-[var(--space-xs)]">
            <div className="flex flex-wrap items-center gap-[0.5rem]">
                <Btn type="button" variant="outline" size="sm" onClick={onSelectWorkdays}>
                    <CalendarCheck className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                    Días hábiles del mes
                </Btn>
                <Btn type="button" variant="outline" size="sm" disabled={!canClear} onClick={onClear}>
                    <RotateCcw className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                    Limpiar
                </Btn>
            </div>
            <CheckLabel checked={blockWeekends} onChange={onToggleWeekends} className="justify-start text-left">
                Bloquear fines de semana
            </CheckLabel>
        </div>
    );
}

function SelectedDays({ days, onRemove }: { days: string[]; onRemove: (key: string) => void }) {
    if (days.length === 0) {
        return <Empty className="m-0">Todavía no elegiste días.</Empty>;
    }

    return (
        <div className="flex flex-col gap-[0.4rem]">
            <h3 className="m-0 text-sm font-medium">{days.length === 1 ? '1 día elegido' : `${days.length} días elegidos`}</h3>
            <ul className="m-0 flex list-none flex-wrap gap-[0.35rem] p-0">
                {days.map((key) => (
                    <li key={key}>
                        <button
                            type="button"
                            onClick={() => onRemove(key)}
                            aria-label={`Quitar ${formatDateLabel(key)}`}
                            className="border-rule bg-accent-soft text-ink hover:border-ink-2/60 focus-visible:outline-focus inline-flex min-h-[var(--control-h-sm)] items-center gap-[0.3rem] rounded-full border px-[0.6rem] text-xs focus-visible:outline-2 focus-visible:outline-offset-1"
                        >
                            <span>{shortDateLabel(key)}</span>
                            <X className="text-ink-2 size-[0.85rem] shrink-0" aria-hidden strokeWidth={2} />
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}
