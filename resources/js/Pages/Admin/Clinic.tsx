import {
    ChoiceChips,
    ExceptionCard,
    ModeSegment,
    rangesError,
    RangesFields,
    rangesLabel,
    ScheduleRow,
    shortDate,
    WeekdayPicker,
    WeekGlance,
} from '@/Components/Agenda/SchedulePanels';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import Tabs from '@/Components/Common/Tabs';
import { useConfirm } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import FieldError from '@/Components/Form/FieldError';
import TextInput from '@/Components/Form/TextInput';
import Results from '@/Components/Surfaces/Results';
import { openDaysLabel } from '@/lib/clinic';
import { formatDateLabel, todayKey } from '@/lib/datetime';
import type { ClinicException, ClinicSchedule } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { CalendarCog, CalendarOff, Plus } from 'lucide-react';
import { useState } from 'react';

type Props = {
    clinic: ClinicSchedule;
};

type Tab = 'hours' | 'excs';
type Editor = 'hours' | 'exc' | null;

const TABS = [
    { value: 'hours' as const, label: 'Horario', icon: CalendarCog },
    { value: 'excs' as const, label: 'Excepciones', icon: CalendarOff },
];

/* Quick motivos; the field stays free text (máx. 80, d48). */
const REASONS = ['Feriado', 'Día no laborable', 'Mantenimiento'];

/* The glance covers the whole civil day, so the bar shows how much of it the sanatorio is open. */
const DAY_START = '00:00';
const DAY_END = '24:00';

/**
 * Sanatorio (d82): same UX as «Configurar horarios» of the agenda (d63). Tabs Horario / Excepciones; each tab is a
 * list, and an editor replaces the tabs until it is saved or cancelled. Hours and «otro horario» take several franjas (d94).
 */
export default function AdminClinic({ clinic }: Props) {
    const [tab, setTab] = useState<Tab>('hours');
    const [editor, setEditor] = useState<Editor>(null);
    const { ask, dialog } = useConfirm();

    const changeTab = (next: Tab) => {
        setEditor(null);
        setTab(next);
    };

    const removeException = async (item: ClinicException) => {
        const ok = await ask({
            title: 'Quitar excepción',
            message: `¿Quitar la excepción del ${formatDateLabel(item.date)}?`,
            confirmLabel: 'Quitar',
            danger: true,
        });

        if (ok) {
            router.delete(`/admin/configuracion/sanatorio/excepciones/${item.id}`, { preserveScroll: true, preserveState: true });
        }
    };

    const title = editor === 'hours' ? 'Editar horario' : editor === 'exc' ? 'Nueva excepción' : null;

    const body =
        editor === 'hours' ? (
            <HoursEditor clinic={clinic} onDone={() => setEditor(null)} />
        ) : editor === 'exc' ? (
            <ClinicExceptionEditor onDone={() => setEditor(null)} />
        ) : (
            <>
                <Tabs options={TABS} value={tab} onChange={changeTab} label="Horario del sanatorio" idPrefix="sanatorio" />
                <div id="sanatorio-panel" role="tabpanel" aria-labelledby={`sanatorio-${tab}`} className="flex flex-col gap-[var(--space-xs)]">
                    {tab === 'hours' ? (
                        <>
                            <WeekGlance
                                rangesOf={(weekday) => (clinic.openDays.includes(weekday) ? clinic.ranges : [])}
                                opensAt={DAY_START}
                                closesAt={DAY_END}
                                emptyLabel="cerrado"
                            />
                            <ScheduleRow days={openDaysLabel(clinic.openDays)} ranges={clinic.ranges} onClick={() => setEditor('hours')} />
                            <p className="text-ink-2 m-0 text-sm">
                                Un día cerrado no se puede programar y las franjas de los profesionales tienen que entrar en este horario.
                            </p>
                        </>
                    ) : (
                        <>
                            {clinic.exceptions.length === 0 ? <p className="text-ink-2 m-0 text-sm">No hay excepciones cargadas.</p> : null}
                            {clinic.exceptions.map((item) => {
                                const closed = item.closed || item.ranges.length === 0;

                                return (
                                    <ExceptionCard
                                        key={item.id}
                                        badge={closed ? (item.label ?? 'Cerrado') : 'Otro horario'}
                                        custom={!closed}
                                        dates={shortDate(item.date)}
                                        detail={
                                            closed
                                                ? 'Cerrado todo el día'
                                                : `Abre de ${item.ranges.map((range) => `${range.start} a ${range.end}`).join(' y de ')}${item.label ? ` · ${item.label}` : ''}`
                                        }
                                        removeLabel={`Quitar la excepción del ${formatDateLabel(item.date)}`}
                                        onRemove={() => void removeException(item)}
                                    />
                                );
                            })}
                            <Btn type="button" variant="outline" onClick={() => setEditor('exc')}>
                                <Plus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                Agregar excepción
                            </Btn>
                            <p className="text-ink-2 m-0 text-sm">
                                Feriados o días puntuales en los que el sanatorio cierra o cambia de horario. El resto de los días sigue el horario
                                semanal.
                            </p>
                        </>
                    )}
                </div>
            </>
        );

    return (
        <>
            <Head title="Sanatorio" />
            <PageScreen header={<PageHeader title="Sanatorio" crumbs={[{ label: 'Configuración', href: '/admin/configuracion' }]} />}>
                <StageCard>
                    <Results>
                        <div className="min-h-0 flex-1 overflow-y-auto">
                            <section
                                aria-label={title ?? 'Horario del sanatorio'}
                                className="mx-auto flex w-full max-w-[36rem] flex-col gap-[var(--space-xs)]"
                            >
                                {editor ? <h2 className="m-0 text-[length:var(--text-md)] font-semibold">{title}</h2> : null}
                                {body}
                            </section>
                        </div>
                    </Results>
                </StageCard>
            </PageScreen>
            {dialog}
        </>
    );
}

/** Weekly hours: which days it opens + one or more franjas, e.g. closing at noon (d48, d94). Same layout as the agenda's RuleEditor. */
function HoursEditor({ clinic, onDone }: { clinic: ClinicSchedule; onDone: () => void }) {
    const form = useForm<{ open_days: number[]; ranges: { start: string; end: string }[] }>({
        open_days: clinic.openDays,
        ranges: clinic.ranges,
    });
    const { data, setData, errors, processing } = form;
    const localError = data.open_days.length === 0 ? 'Elegí al menos un día.' : rangesError(data.ranges);
    const serverError = errors.open_days ?? errors.ranges ?? Object.entries(errors).find(([key]) => key.startsWith('ranges.'))?.[1];

    return (
        <form
            className="flex flex-col gap-[var(--space-sm)]"
            onSubmit={(event) => {
                event.preventDefault();
                if (localError) {
                    return;
                }
                form.patch('/admin/configuracion/sanatorio', { preserveScroll: true, preserveState: true, onSuccess: onDone });
            }}
        >
            <WeekdayPicker legend="Qué días abre" value={data.open_days} onChange={(days) => setData('open_days', days)} />
            <RangesFields ranges={data.ranges} onChange={(ranges) => setData('ranges', ranges)} idPrefix="clinic" legend="Franjas en que abre" />
            <p className="text-ink-2 m-0 text-sm">
                {localError
                    ? 'Se repite todas las semanas.'
                    : `${openDaysLabel(data.open_days)}, ${rangesLabel(data.ranges)}. Se repite todas las semanas.`}
            </p>
            {localError || serverError ? <FieldError>{localError ?? serverError}</FieldError> : null}
            <p className="text-ink-2 m-0 text-[length:var(--text-xs)]">Las franjas y los turnos ya cargados no se borran.</p>
            <div className="flex flex-wrap gap-[var(--space-2xs)]">
                <Btn type="button" variant="outline" onClick={onDone}>
                    Cancelar
                </Btn>
                <Btn type="submit" className="flex-1" disabled={processing || localError !== null} aria-busy={processing}>
                    {processing ? 'Guardando…' : 'Guardar'}
                </Btn>
            </div>
        </form>
    );
}

/** One exception: «Cerrado» (always the whole day) or «Otro horario» (one or more franjas) for a single day, with an optional motivo (d48, d94). Same layout as the agenda's ExceptionEditor. */
function ClinicExceptionEditor({ onDone }: { onDone: () => void }) {
    const today = todayKey();
    const form = useForm({
        mode: 'closed' as 'closed' | 'custom',
        date: today,
        ranges: [{ start: '08:00', end: '13:00' }] as { start: string; end: string }[],
        label: 'Feriado',
    });
    const { data, setData, errors, processing } = form;
    const custom = data.mode === 'custom';
    const localError = custom ? rangesError(data.ranges) : null;
    const serverError =
        errors.date ??
        errors.ranges ??
        Object.entries(errors).find(([key]) => key.startsWith('ranges.'))?.[1] ??
        errors.label ??
        (errors as Record<string, string>).closed;

    const submit = () => {
        if (localError) {
            return;
        }
        form.transform((values) => ({
            date: values.date,
            closed: !custom,
            label: values.label.trim() === '' ? null : values.label.trim(),
            ranges: custom ? values.ranges : null,
        }));
        form.post('/admin/configuracion/sanatorio/excepciones', { preserveScroll: true, preserveState: true, onSuccess: onDone });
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
                    { value: 'closed' as const, label: 'Cerrado' },
                    { value: 'custom' as const, label: 'Otro horario' },
                ]}
                value={data.mode}
                onChange={(mode) => setData('mode', mode)}
            />
            <ChoiceChips label="Motivo" options={REASONS} value={data.label} onChange={(label) => setData('label', label)} />
            <div className="grid grid-cols-2 gap-[var(--space-2xs)]">
                <Field label="Día" htmlFor="exception-date" flush>
                    <TextInput
                        id="exception-date"
                        type="date"
                        min={today}
                        value={data.date}
                        onChange={(event) => setData('date', event.target.value)}
                        required
                    />
                </Field>
                <Field label="Motivo (opcional)" htmlFor="exception-label" flush>
                    <TextInput
                        id="exception-label"
                        value={data.label}
                        maxLength={80}
                        placeholder="Nochebuena…"
                        onChange={(event) => setData('label', event.target.value)}
                    />
                </Field>
            </div>
            {custom ? (
                <RangesFields ranges={data.ranges} onChange={(ranges) => setData('ranges', ranges)} idPrefix="exception" legend="Franjas ese día" />
            ) : null}
            <p className="text-ink-2 m-0 text-sm">
                {custom
                    ? 'Ese día el sanatorio abre solo en estas franjas.'
                    : 'Ese día el sanatorio no abre en todo el día y no se ofrecen turnos. Para abrir solo unas horas, usá «Otro horario».'}{' '}
                Las franjas y los turnos ya cargados no se borran.
            </p>
            {localError || serverError ? <FieldError>{localError ?? serverError}</FieldError> : null}
            <div className="flex flex-wrap gap-[var(--space-2xs)]">
                <Btn type="button" variant="outline" onClick={onDone}>
                    Cancelar
                </Btn>
                <Btn type="submit" className="flex-1" disabled={processing || localError !== null || data.date === ''} aria-busy={processing}>
                    {processing ? 'Guardando…' : 'Guardar excepción'}
                </Btn>
            </div>
        </form>
    );
}
