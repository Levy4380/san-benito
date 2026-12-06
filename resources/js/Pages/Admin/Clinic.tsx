import { ChoiceChips, ExceptionCard, ModeSegment, ScheduleRow, shortDate, WeekdayPicker, WeekGlance } from '@/Components/Agenda/SchedulePanels';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import Tabs from '@/Components/Common/Tabs';
import { useConfirm } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import FieldError from '@/Components/Form/FieldError';
import TextInput from '@/Components/Form/TextInput';
import Time24 from '@/Components/Form/Time24';
import Results from '@/Components/Surfaces/Results';
import { clockMinutes, openDaysLabel } from '@/lib/clinic';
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
 * list, and an editor replaces the tabs until it is saved or «‹ Volver».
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
                                rangesOf={(weekday) => (clinic.openDays.includes(weekday) ? [{ start: clinic.opensAt, end: clinic.closesAt }] : [])}
                                opensAt={DAY_START}
                                closesAt={DAY_END}
                                emptyLabel="cerrado"
                            />
                            <ScheduleRow
                                days={openDaysLabel(clinic.openDays)}
                                ranges={[{ start: clinic.opensAt, end: clinic.closesAt }]}
                                onClick={() => setEditor('hours')}
                            />
                            <p className="text-ink-2 m-0 text-sm">
                                Un día cerrado no se puede programar y las franjas de los profesionales tienen que entrar en este horario.
                            </p>
                        </>
                    ) : (
                        <>
                            {clinic.exceptions.length === 0 ? <p className="text-ink-2 m-0 text-sm">No hay excepciones cargadas.</p> : null}
                            {clinic.exceptions.map((item) => {
                                const closed = item.closed || !item.opensAt || !item.closesAt;

                                return (
                                    <ExceptionCard
                                        key={item.id}
                                        badge={closed ? (item.label ?? 'Cerrado') : 'Otro horario'}
                                        custom={!closed}
                                        dates={shortDate(item.date)}
                                        detail={
                                            closed
                                                ? 'Cerrado todo el día'
                                                : `Abre de ${item.opensAt} a ${item.closesAt}${item.label ? ` · ${item.label}` : ''}`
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
                                {editor ? (
                                    <>
                                        <button
                                            type="button"
                                            className="text-ink-2 hover:text-ink cursor-pointer self-start border-0 bg-transparent p-0 text-sm"
                                            onClick={() => setEditor(null)}
                                        >
                                            ‹ Volver
                                        </button>
                                        <h2 className="m-0 text-[length:var(--text-md)] font-semibold">{title}</h2>
                                    </>
                                ) : null}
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

/** Weekly hours: which days it opens + one franja Abre / Cierra (d48). Same layout as the agenda's RuleEditor. */
function HoursEditor({ clinic, onDone }: { clinic: ClinicSchedule; onDone: () => void }) {
    const form = useForm({
        open_days: clinic.openDays,
        opens_at: clinic.opensAt,
        closes_at: clinic.closesAt,
    });
    const { data, setData, errors, processing } = form;
    const localError =
        data.open_days.length === 0
            ? 'Elegí al menos un día.'
            : clockMinutes(data.closes_at) <= clockMinutes(data.opens_at)
              ? 'El cierre tiene que ser posterior a la apertura.'
              : null;
    const serverError = errors.open_days ?? errors.opens_at ?? errors.closes_at;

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
            <div className="grid grid-cols-2 gap-[var(--space-2xs)]">
                <Field label="Abre" htmlFor="clinic-opens-h" flush>
                    <Time24 id="clinic-opens" value={data.opens_at} onChange={(value) => setData('opens_at', value)} />
                </Field>
                <Field label="Cierra" htmlFor="clinic-closes-h" flush>
                    <Time24 id="clinic-closes" value={data.closes_at} onChange={(value) => setData('closes_at', value)} />
                </Field>
            </div>
            <p className="text-ink-2 m-0 text-sm">
                {localError
                    ? 'Se repite todas las semanas.'
                    : `${openDaysLabel(data.open_days)}, ${data.opens_at} a ${data.closes_at}. Se repite todas las semanas.`}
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

/** One exception: «Cerrado» or «Otro horario» for a single day, with an optional motivo (d48). Same layout as the agenda's ExceptionEditor. */
function ClinicExceptionEditor({ onDone }: { onDone: () => void }) {
    const today = todayKey();
    const form = useForm({
        mode: 'closed' as 'closed' | 'custom',
        date: today,
        opens_at: '08:00',
        closes_at: '13:00',
        label: 'Feriado',
    });
    const { data, setData, errors, processing } = form;
    const custom = data.mode === 'custom';
    const localError =
        custom && clockMinutes(data.closes_at) <= clockMinutes(data.opens_at) ? 'El cierre tiene que ser posterior a la apertura.' : null;
    const serverError = errors.date ?? errors.opens_at ?? errors.closes_at ?? errors.label ?? (errors as Record<string, string>).closed;

    const submit = () => {
        if (localError) {
            return;
        }
        form.transform((values) => ({
            date: values.date,
            closed: !custom,
            label: values.label.trim() === '' ? null : values.label.trim(),
            opens_at: custom ? values.opens_at : null,
            closes_at: custom ? values.closes_at : null,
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
                <div className="grid grid-cols-2 gap-[var(--space-2xs)]">
                    <Field label="Abre" htmlFor="exception-opens-h" flush>
                        <Time24 id="exception-opens" value={data.opens_at} onChange={(value) => setData('opens_at', value)} />
                    </Field>
                    <Field label="Cierra" htmlFor="exception-closes-h" flush>
                        <Time24 id="exception-closes" value={data.closes_at} onChange={(value) => setData('closes_at', value)} />
                    </Field>
                </div>
            ) : null}
            <p className="text-ink-2 m-0 text-sm">
                {custom ? 'Ese día el sanatorio abre solo en este horario.' : 'Ese día el sanatorio no abre y no se ofrecen turnos.'} Las franjas y
                los turnos ya cargados no se borran.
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
