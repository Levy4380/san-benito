import Agenda from '@/Components/Agenda/Agenda';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import { DialogActions, useConfirm } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import Time24 from '@/Components/Form/Time24';
import RequestSurgeryModal from '@/Components/Surgeries/RequestSurgeryModal';
import SurgeryDetailDialog from '@/Components/Surgeries/SurgeryDetailDialog';
import { clinicHours, clockMinutes, useClinic } from '@/lib/clinic';
import { formatDateLabel, pad2 } from '@/lib/datetime';
import { hasPermission, Permission, type PermissionName } from '@/lib/permissions';
import { surgeryRange } from '@/lib/surgery';
import { cn } from '@/lib/utils';
import type { AppointmentRecord, SharedData, SurgeryRecord, SurgerySection } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { Plus, Undo2 } from 'lucide-react';
import { type CSSProperties, useRef, useState } from 'react';

type Suggestion = { starts_at: string; ends_at: string };
type Interval = { starts_at: string; ends_at: string };

export type SurgeryCalendarProps = {
    date: string;
    month: string;
    today: string;
    now: string;
    from: SurgerySection;
    scheduling: boolean;
    surgery: SurgeryRecord | null;
    suggestion: Suggestion | null;
    gaps: Array<[number, number]>;
    tones: Record<string, 'empty' | 'has' | 'full'>;
    daySurgeries: SurgeryRecord[];
    /** Institutional busy for client clash checks; defaults to daySurgeries. */
    busySurgeries?: SurgeryRecord[];
    /** d61: while scheduling, the requesting professional's reservations of the day (they also block). */
    doctorAppointments?: AppointmentRecord[];
    /** d70: while scheduling, the requesting professional's franjas of the day (sobreturnos excluded). */
    doctorWindows?: Interval[];
    basePath?: string;
    createPermission?: PermissionName;
    hideProfessional?: boolean;
    canMarkRequested?: boolean;
    canApprove?: boolean;
    canSchedule?: boolean;
};

export default function AdminSurgeryCalendar({
    date,
    month,
    today,
    now,
    from,
    scheduling,
    surgery,
    suggestion,
    gaps,
    tones,
    daySurgeries,
    busySurgeries,
    doctorAppointments = [],
    doctorWindows = [],
    basePath = '/admin/cirugias',
    createPermission = Permission.SurgeriesCreate,
    hideProfessional = false,
    canMarkRequested,
    canApprove,
    canSchedule,
}: SurgeryCalendarProps) {
    const page = usePage<SharedData>();
    const [openId, setOpenId] = useState<number | null>(null);
    const [requesting, setRequesting] = useState(false);
    const [start, setStart] = useState(suggestion?.starts_at ?? '');
    const [end, setEnd] = useState(suggestion?.ends_at ?? '');
    const seenDate = useRef(date);
    const { ask, dialog } = useConfirm();
    const canCreate = !scheduling && hasPermission(page.props.auth.user?.permissions, createPermission);
    const clashBusy = busySurgeries ?? daySurgeries;

    if (seenDate.current !== date) {
        seenDate.current = date;
        setStart(suggestion?.starts_at ?? '');
        setEnd(suggestion?.ends_at ?? '');
    }

    const visit = (next: { date?: string; month?: string }) => {
        const path = scheduling && surgery ? `${basePath}/${surgery.id}/programar` : `${basePath}/calendario`;
        router.get(path, { date: next.date ?? date, month: next.month ?? month, from }, { preserveState: true, preserveScroll: true });
    };

    /** d51: moving a surgery that is already scheduled (same screen and rules). */
    const rescheduling = scheduling && surgery?.status === 'scheduled';
    const check = scheduling ? scheduleCheck(date, start, end, now, clashBusy, doctorAppointments, surgery?.professional?.display_name) : null;
    const franjas = scheduling ? windowMinutes(date, doctorWindows) : [];
    const openSurgery = daySurgeries.find((item) => item.id === openId) ?? null;
    const subtitle =
        scheduling && surgery ? (
            <>
                <strong>
                    {rescheduling ? 'Reprogramar' : 'Programar'}: {surgery.patient?.name}
                </strong>
                {rescheduling && surgery.starts_at && surgery.ends_at
                    ? ` · Hoy: ${formatDateLabel(surgery.starts_at.slice(0, 10))} ${surgeryRange(surgery.starts_at, surgery.ends_at)}.`
                    : ''}
                {` · Solicita ${surgery.professional?.display_name}. Elegí un día y un horario libre.`}
            </>
        ) : undefined;

    const controls =
        scheduling && surgery && check ? (
            <ScheduleControls
                start={start}
                submitLabel={rescheduling ? 'Reprogramar' : 'Programar'}
                end={end}
                check={check}
                gaps={gaps}
                franjas={franjas}
                onStart={(value) => {
                    const keep = start !== '' && end !== '' ? Math.max(toMinutes(end) - toMinutes(start), 30) : 60;
                    setStart(value);
                    setEnd(fromMinutes(toMinutes(value) + keep));
                }}
                onEnd={setEnd}
                onGap={(fromMinute, toMinute) => {
                    const duration = Math.max(toMinutes(end) - toMinutes(start), 30);
                    setStart(fromMinutes(fromMinute));
                    setEnd(fromMinutes(Math.min(fromMinute + duration, toMinute)));
                }}
                onCancel={() => router.visit(`${basePath}?section=${from}&surgery=${surgery.id}`)}
                onSubmit={() => {
                    if (!check.ok) {
                        return;
                    }

                    router.post(`${basePath}/${surgery.id}/programar`, {
                        starts_at: `${date} ${start}:00`,
                        ends_at: `${date} ${end}:00`,
                    });
                }}
            />
        ) : null;

    /* The shared agenda (« [fecha ▾] », the week strip and the day); today is selected on arrival. */
    const agenda = (
        <Agenda
            month={month}
            selected={date}
            tones={tones}
            today={today}
            minDate={scheduling ? today : undefined}
            onSelect={(next) => visit({ date: next, month: `${next.slice(0, 7)}-01` })}
            onMonthChange={(next) => visit({ month: next })}
            legend={[
                { tone: 'empty', label: 'Sin cirugías' },
                { tone: 'has', label: 'Con cirugías' },
                { tone: 'full', label: '3 o más' },
            ]}
        >
            <SurgeryTimeline
                date={date}
                now={now}
                surgeries={daySurgeries}
                appointments={scheduling ? doctorAppointments : []}
                franjas={scheduling ? franjas : null}
                preview={scheduling && start !== '' && end !== '' && check ? { start, end, ok: check.ok } : null}
                onOpen={scheduling ? undefined : setOpenId}
            />
        </Agenda>
    );

    return (
        <>
            <Head title="Calendario de cirugías" />
            <PageScreen
                layout="split"
                header={
                    <PageHeader
                        title="Calendario"
                        crumbs={[{ label: hideProfessional ? 'Mis cirugías' : 'Cirugías' }]}
                        description={subtitle}
                        actions={
                            canCreate ? (
                                <Btn type="button" onClick={() => setRequesting(true)}>
                                    <Plus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    Solicitar cirugía
                                </Btn>
                            ) : null
                        }
                    />
                }
            >
                {controls ? (
                    /* Scheduling: the day and the hour controls side by side from lg; stacked (scrolling) below. */
                    <div className="flex min-h-0 flex-1 flex-col gap-[var(--space-md)] overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)] lg:overflow-hidden">
                        <div className="flex min-h-[28rem] flex-col lg:min-h-0">{agenda}</div>
                        <div className="shrink-0 lg:overflow-y-auto">{controls}</div>
                    </div>
                ) : (
                    <div className="mx-auto flex min-h-0 w-full max-w-[48rem] flex-1 flex-col">{agenda}</div>
                )}
            </PageScreen>
            {openSurgery ? (
                <SurgeryDetailDialog
                    surgery={openSurgery}
                    section={from}
                    onDismiss={() => setOpenId(null)}
                    basePath={basePath}
                    canMarkRequested={canMarkRequested}
                    canApprove={canApprove}
                    canSchedule={canSchedule}
                    onApprove={async (item) => {
                        setOpenId(null);
                        const ok = await ask({
                            title: 'Aprobar cirugía',
                            message: 'Pasa a «A programar» y sigue sin horario.',
                            confirmLabel: 'Aprobar',
                        });
                        if (ok) {
                            router.post(`${basePath}/${item.id}/aprobar`, {}, { preserveState: false });
                        }
                    }}
                />
            ) : null}
            {requesting ? (
                <RequestSurgeryModal onDismiss={() => setRequesting(false)} basePath={basePath} hideProfessional={hideProfessional} />
            ) : null}
            {dialog}
        </>
    );
}

function ScheduleControls({
    start,
    end,
    check,
    gaps,
    franjas,
    onStart,
    onEnd,
    onGap,
    onCancel,
    onSubmit,
    submitLabel,
}: {
    franjas: Array<[number, number]>;
    submitLabel: string;
    start: string;
    end: string;
    check: { ok: boolean; message: string };
    gaps: Array<[number, number]>;
    onStart: (value: string) => void;
    onEnd: (value: string) => void;
    onGap: (from: number, to: number) => void;
    onCancel: () => void;
    onSubmit: () => void;
}) {
    return (
        <div className="grid gap-[var(--space-sm)]">
            <div className="flex flex-wrap gap-[var(--space-sm)]">
                <Field label="Hora de inicio" htmlFor="schedule-start-h" flush>
                    <Time24 id="schedule-start" value={start} onChange={onStart} blank={start === ''} />
                </Field>
                <Field label="Hora de fin" htmlFor="schedule-end-h" flush>
                    <Time24 id="schedule-end" value={end} onChange={onEnd} blank={end === ''} />
                </Field>
            </div>
            <p className={cn('m-0 text-sm', check.ok ? 'text-status-attended-ink' : 'text-status-absent-ink')} role="status">
                {check.message}
            </p>
            <div role="group" aria-labelledby="schedule-gaps-label" className="grid gap-[0.35rem]">
                <p id="schedule-gaps-label" className="text-ink m-0 text-sm leading-[1.3] font-medium">
                    Huecos libres
                </p>
                {gaps.length === 0 ? (
                    <p className="text-ink-2 m-0 text-sm">No quedan huecos libres de 30 min o más este día.</p>
                ) : (
                    <>
                        <div className="flex flex-wrap gap-[0.35rem]">
                            {gaps.flatMap(([from, to]) =>
                                splitByFranjas(from, to, franjas).map((part) => (
                                    <Btn
                                        key={`${part.from}-${part.to}`}
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        title={part.inside ? 'Dentro de franja' : 'Fuera de franja (sobreturno)'}
                                        className={cn(
                                            part.inside
                                                ? 'border-accent text-accent bg-[var(--tl-window-bg)]'
                                                : 'border-[var(--tl-out-border)] bg-[var(--tl-out-bg)] text-[var(--tl-out-ink)]',
                                        )}
                                        onClick={() => onGap(part.from, to)}
                                    >
                                        {fromMinutes(part.from)}–{fromMinutes(part.to)}
                                    </Btn>
                                )),
                            )}
                        </div>
                        <FranjaLegend />
                    </>
                )}
            </div>
            <DialogActions>
                <Btn type="button" variant="outline" onClick={onCancel}>
                    <Undo2 className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                    Volver
                </Btn>
                <Btn type="button" disabled={!check.ok} onClick={onSubmit}>
                    {submitLabel}
                </Btn>
            </DialogActions>
        </div>
    );
}

function SurgeryTimeline({
    date,
    now,
    surgeries,
    appointments = [],
    franjas: franjaRanges = null,
    preview,
    onOpen,
}: {
    date: string;
    now: string;
    surgeries: SurgeryRecord[];
    appointments?: AppointmentRecord[];
    /** d70: while scheduling, the doctor's franjas; the rest of the clinic hours is painted «fuera de franja». */
    franjas?: Array<[number, number]> | null;
    preview: { start: string; end: string; ok: boolean } | null;
    onOpen?: (id: number) => void;
}) {
    const clinic = useClinic();
    const hours = clinicHours(date, clinic);
    const dayStart = clockMinutes(hours?.opensAt ?? clinic.opensAt);
    const dayEnd = clockMinutes(hours?.closesAt ?? clinic.closesAt);
    const previewStart = preview ? toMinutes(preview.start) : null;
    const previewEnd = preview ? toMinutes(preview.end) : null;
    const busyMinutes = [
        ...surgeries.flatMap((surgery) =>
            surgery.starts_at && surgery.ends_at ? [toMinutes(surgery.starts_at.slice(11, 16)), toMinutes(surgery.ends_at.slice(11, 16))] : [],
        ),
        ...appointments.flatMap((appointment) => [toMinutes(appointment.starts_at.slice(11, 16)), toMinutes(appointment.ends_at.slice(11, 16))]),
    ];
    const firstHour = Math.floor(Math.min(dayStart, previewStart ?? dayStart, ...busyMinutes, dayStart) / 60);
    const lastHour = Math.ceil(Math.max(dayEnd, previewEnd ?? dayEnd, ...busyMinutes, dayEnd) / 60);
    const span = Math.max((lastHour - firstHour) * 60, 60);
    const top = (minutes: number) => `${((minutes - firstHour * 60) / span) * 100}%`;
    const height = (minutes: number) => `${(Math.max(minutes, 0) / span) * 100}%`;
    const nowMin = Math.min(nowMinutes(date, now), lastHour * 60);
    const franjas = franjaRanges ?? [];
    const outside = franjaRanges && hours ? splitByFranjas(dayStart, dayEnd, franjas).filter((part) => !part.inside) : [];

    return (
        <div className="timeline-wrap border-rule bg-paper min-h-[12rem] flex-1 overflow-y-auto rounded-[var(--radius-card)] border py-[0.5rem] pr-[0.25rem]">
            <div
                className="timeline relative my-[0.4rem]"
                style={{ height: `${(lastHour - firstHour) * 3}rem` } as CSSProperties}
                role="group"
                aria-label="Cirugías del día por hora"
            >
                {Array.from({ length: lastHour - firstHour + 1 }, (_, index) => firstHour + index).map((hour) => (
                    <div
                        key={hour}
                        className="tl-hour border-rule absolute right-0 left-[var(--tl-gutter)] border-t border-dashed"
                        style={{ top: top(hour * 60) }}
                    >
                        <span className="text-ink-2 absolute top-[-0.5rem] left-[-3rem] font-mono text-[0.68rem] leading-none">{pad2(hour)}:00</span>
                    </div>
                ))}
                {franjas.map(([from, to]) => (
                    <div
                        key={`franja-${from}-${to}`}
                        className="border-accent pointer-events-none absolute right-0 left-[var(--tl-gutter)] border-l-[3px] bg-[var(--tl-window-bg)]"
                        style={{ top: top(from), height: height(to - from) }}
                        aria-hidden
                    />
                ))}
                {outside.map((part) => (
                    <div
                        key={`out-${part.from}-${part.to}`}
                        className="pointer-events-none absolute right-0 left-[var(--tl-gutter)] border-l-[3px] border-[var(--tl-out-border)] bg-[var(--tl-out-bg)]"
                        style={{ top: top(part.from), height: height(part.to - part.from) }}
                        aria-hidden
                    />
                ))}
                {nowMin > firstHour * 60 ? (
                    <div
                        className="tl-past pointer-events-none absolute top-0 right-0 left-[var(--tl-gutter)] bg-[var(--tl-past-bg)]"
                        style={{ height: height(nowMin - firstHour * 60) }}
                    />
                ) : null}
                {surgeries.map((surgery) => {
                    if (!surgery.starts_at || !surgery.ends_at) {
                        return null;
                    }

                    const startMin = toMinutes(surgery.starts_at.slice(11, 16));
                    const endMin = toMinutes(surgery.ends_at.slice(11, 16));
                    const Tag = onOpen ? 'button' : 'div';

                    return (
                        <Tag
                            key={surgery.id}
                            {...(onOpen ? { type: 'button' as const, onClick: () => onOpen(surgery.id) } : {})}
                            className={cn(
                                'absolute right-[0.35rem] left-[var(--tl-inset)] overflow-hidden rounded-[var(--radius-input)] border px-[0.45rem] py-[0.2rem] text-left text-[length:var(--text-xs)] leading-[1.25]',
                                surgery.ends_at <= now
                                    ? 'border-rule text-ink-2 bg-[var(--tl-done-bg)]'
                                    : 'border-[var(--tl-busy-border)] bg-[var(--tl-busy-bg)] text-[var(--tl-busy-ink)]',
                                onOpen && 'cursor-pointer',
                            )}
                            style={{ top: top(startMin), height: `calc(${height(endMin - startMin)} - 2px)` }}
                        >
                            <strong className="font-mono">{surgeryRange(surgery.starts_at, surgery.ends_at)}</strong> {surgery.patient?.name} ·{' '}
                            {surgery.professional?.display_name}
                        </Tag>
                    );
                })}
                {appointments.map((appointment) => {
                    const startMin = toMinutes(appointment.starts_at.slice(11, 16));
                    const endMin = toMinutes(appointment.ends_at.slice(11, 16));
                    /* d70: a reservation no franja covers whole is a sobreturno. */
                    const inside = franjas.some(([from, to]) => from <= startMin && endMin <= to);

                    return (
                        <div
                            key={`appointment-${appointment.id}`}
                            className={cn(
                                inside
                                    ? 'border-accent text-accent bg-paper'
                                    : 'border-[var(--tl-out-border)] bg-[var(--tl-out-bg)] text-[var(--tl-out-ink)]',
                                'absolute right-[0.35rem] left-[var(--tl-inset)] overflow-hidden rounded-[var(--radius-input)] border border-dashed px-[0.45rem] py-[0.1rem] text-left text-[length:var(--text-xs)] leading-[1.2]',
                            )}
                            style={{ top: top(startMin), height: `calc(${height(endMin - startMin)} - 2px)` }}
                        >
                            <strong className="font-mono">{surgeryRange(appointment.starts_at, appointment.ends_at)}</strong>{' '}
                            {inside ? 'Turno' : 'Sobreturno'} · {appointment.patient?.name}
                        </div>
                    );
                })}
                {preview && previewEnd !== null && previewStart !== null && previewEnd > previewStart ? (
                    <div
                        className={cn(
                            'pointer-events-none absolute right-[0.35rem] left-[var(--tl-inset)] overflow-hidden rounded-[var(--radius-input)] border px-[0.45rem] py-[0.2rem] text-left text-[length:var(--text-xs)] leading-[1.25]',
                            preview.ok
                                ? 'border-ok bg-status-attended text-status-attended-ink'
                                : 'border-danger bg-status-absent text-status-absent-ink',
                        )}
                        style={{ top: top(previewStart), height: height(previewEnd - previewStart) }}
                    >
                        <strong className="font-mono">
                            {preview.start}–{preview.end}
                        </strong>{' '}
                        Esta cirugía
                    </div>
                ) : null}
            </div>
        </div>
    );
}

function scheduleCheck(
    date: string,
    start: string,
    end: string,
    now: string,
    busy: SurgeryRecord[],
    appointments: AppointmentRecord[],
    professionalName?: string,
): { ok: boolean; message: string } {
    if (start === '' || end === '') {
        return { ok: false, message: 'Elegí la hora de inicio y de fin.' };
    }

    const startMin = toMinutes(start);
    const endMin = toMinutes(end);

    if (endMin <= startMin) {
        return { ok: false, message: 'La hora de fin tiene que ser posterior a la de inicio.' };
    }

    if (endMin - startMin < 30) {
        return { ok: false, message: 'La cirugía tiene que durar al menos 30 minutos.' };
    }

    if (`${date} ${start}:00` <= now) {
        return { ok: false, message: 'Ese horario ya pasó. Programá un horario futuro.' };
    }

    const startStamp = `${date} ${start}:00`;
    const endStamp = `${date} ${end}:00`;
    const clash = busy.find(
        (other) => other.starts_at !== null && other.ends_at !== null && other.starts_at < endStamp && startStamp < other.ends_at,
    );

    if (clash?.starts_at && clash.ends_at) {
        return { ok: false, message: `Se solapa con ${surgeryRange(clash.starts_at, clash.ends_at)} (${clash.patient?.name}).` };
    }

    const booked = appointments.filter((appointment) => appointment.starts_at < endStamp && startStamp < appointment.ends_at);

    if (booked.length > 0) {
        const list = booked.map((appointment) => `${appointment.starts_at.slice(11, 16)} ${appointment.patient?.name ?? 'paciente'}`).join(', ');

        return {
            ok: false,
            message: `${professionalName ?? 'El profesional'} tiene ${booked.length === 1 ? 'un turno' : `${booked.length} turnos`} en ese horario (${list}). Reprogramá ${booked.length === 1 ? 'ese turno' : 'esos turnos'} o elegí otro momento.`,
        };
    }

    return { ok: true, message: `Libre · ${endMin - startMin} min.` };
}

function toMinutes(time: string): number {
    const [hour, minute] = time.split(':').map(Number);

    return (hour ?? 0) * 60 + (minute ?? 0);
}

function fromMinutes(total: number): string {
    const clamped = Math.max(0, Math.min(total, 23 * 60 + 55));

    return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`;
}

function nowMinutes(date: string, now: string): number {
    if (date < now.slice(0, 10)) {
        return 24 * 60;
    }

    if (date > now.slice(0, 10)) {
        return 0;
    }

    return toMinutes(now.slice(11, 16));
}

function FranjaLegend() {
    return (
        <div className="text-ink-2 flex flex-wrap gap-x-[var(--space-md)] gap-y-[0.25rem] text-[length:var(--text-xs)]">
            <span className="inline-flex items-center gap-[0.35rem]">
                <span className="border-accent inline-block size-[0.75rem] rounded-[3px] border bg-[var(--tl-window-bg)]" aria-hidden />
                Dentro de franja
            </span>
            <span className="inline-flex items-center gap-[0.35rem]">
                <span className="inline-block size-[0.75rem] rounded-[3px] border border-[var(--tl-out-border)] bg-[var(--tl-out-bg)]" aria-hidden />
                Fuera de franja (sobreturno)
            </span>
        </div>
    );
}

/** The day's franjas as minute ranges; one that runs past midnight ends at 24:00. */
function windowMinutes(date: string, windows: Interval[]): Array<[number, number]> {
    return windows
        .map((window): [number, number] => [
            window.starts_at.slice(0, 10) < date ? 0 : toMinutes(window.starts_at.slice(11, 16)),
            window.ends_at.slice(0, 10) > date ? 24 * 60 : toMinutes(window.ends_at.slice(11, 16)),
        ])
        .filter(([from, to]) => to > from)
        .sort((a, b) => a[0] - b[0]);
}

/** d70: cuts a free gap at the franja edges so each piece is either inside or outside a franja. */
function splitByFranjas(from: number, to: number, franjas: Array<[number, number]>): Array<{ from: number; to: number; inside: boolean }> {
    const cuts = new Set([from, to]);

    franjas.forEach(([start, end]) => {
        if (start > from && start < to) {
            cuts.add(start);
        }
        if (end > from && end < to) {
            cuts.add(end);
        }
    });

    const points = [...cuts].sort((a, b) => a - b);

    return points.slice(0, -1).map((start, index) => {
        const end = points[index + 1] ?? to;

        return { from: start, to: end, inside: franjas.some(([a, b]) => a <= start && end <= b) };
    });
}
