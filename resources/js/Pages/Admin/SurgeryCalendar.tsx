import Agenda from '@/Components/Agenda/Agenda';
import WeekAgenda, { type WeekAgendaBlock, type WeekFreeSlot } from '@/Components/Agenda/WeekAgenda';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import { DialogActions, useConfirm } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import NativeSelect from '@/Components/Form/NativeSelect';
import Time24 from '@/Components/Form/Time24';
import RequestSurgeryModal from '@/Components/Surgeries/RequestSurgeryModal';
import SurgeryDetailDialog from '@/Components/Surgeries/SurgeryDetailDialog';
import { clinicHours, clockMinutes, useClinic } from '@/lib/clinic';
import { addDays, formatDateLabel, pad2, wallDate } from '@/lib/datetime';
import { hasPermission, Permission, type PermissionName } from '@/lib/permissions';
import { surgeryRange } from '@/lib/surgery';
import { cn } from '@/lib/utils';
import type { AppointmentRecord, SharedData, SurgeryRecord, SurgerySection } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { Plus, Undo2 } from 'lucide-react';
import { type CSSProperties, useRef, useState } from 'react';

type Suggestion = { starts_at: string; ends_at: string };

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
    /** d68: first day of the week shown when the calendar has room. */
    weekStart?: string;
    /** d68: scheduled surgeries of that week (painted). */
    weekSurgeries?: SurgeryRecord[];
    /** d68: institutional busy of the week for free cells while scheduling; defaults to weekSurgeries. */
    weekBusySurgeries?: SurgeryRecord[];
    /** d68: while scheduling, the requesting professional's reservations of the week. */
    weekDoctorAppointments?: AppointmentRecord[];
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
    weekStart = date,
    weekSurgeries = [],
    weekBusySurgeries,
    weekDoctorAppointments = [],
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
    /* The surgery is scheduled by its length: the start is picked, the end is start + duration. */
    const [duration, setDuration] = useState(() => initialDuration(surgery));
    const endMinutes = start === '' ? null : toMinutes(start) + duration;
    const end = endMinutes !== null && endMinutes < 24 * 60 ? fromMinutes(endMinutes) : '';
    const seenDate = useRef(date);
    /* A free cell picked on another day of the week: applied once that day arrives (instead of the suggestion). */
    const pendingPick = useRef<{ date: string; start: string } | null>(null);
    const { ask, dialog } = useConfirm();
    const canCreate = !scheduling && hasPermission(page.props.auth.user?.permissions, createPermission);
    const clashBusy = busySurgeries ?? daySurgeries;
    const clinic = useClinic();

    if (seenDate.current !== date) {
        seenDate.current = date;
        const pick = pendingPick.current?.date === date ? pendingPick.current : null;
        pendingPick.current = null;
        setStart(pick?.start ?? suggestion?.starts_at ?? '');
    }

    const visit = (next: { date?: string; month?: string; start?: string }) => {
        const path = scheduling && surgery ? `${basePath}/${surgery.id}/programar` : `${basePath}/calendario`;
        router.get(
            path,
            { date: next.date ?? date, month: next.month ?? month, start: next.start ?? weekStart, from },
            { preserveState: true, preserveScroll: true },
        );
    };

    /** d51: moving a surgery that is already scheduled (same screen and rules). */
    const rescheduling = scheduling && surgery?.status === 'scheduled';
    const check = scheduling ? scheduleCheck(date, start, duration, now, clashBusy, doctorAppointments, surgery?.professional?.display_name) : null;
    const openSurgery = [...daySurgeries, ...weekSurgeries].find((item) => item.id === openId) ?? null;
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
                date={date}
                start={start}
                submitLabel={rescheduling ? 'Reprogramar' : 'Programar'}
                end={end}
                duration={duration}
                check={check}
                gaps={gaps.filter(([fromMinute, toMinute]) => toMinute - fromMinute >= duration)}
                onStart={setStart}
                onDuration={setDuration}
                onGap={(fromMinute) => setStart(fromMinutes(fromMinute))}
                onCancel={() => router.visit(`${basePath}?section=${from}&surgery=${surgery.id}`)}
                onSubmit={() => {
                    if (!check.ok || end === '') {
                        return;
                    }

                    router.post(`${basePath}/${surgery.id}/programar`, {
                        starts_at: `${date} ${start}:00`,
                        ends_at: `${date} ${end}:00`,
                    });
                }}
            />
        ) : null;

    const legend = [
        { tone: 'empty' as const, label: 'Sin cirugías' },
        { tone: 'has' as const, label: 'Con cirugías' },
        { tone: 'full' as const, label: '3 o más' },
    ];

    /* d68: the week. Surgeries as blocks; while scheduling, the doctor's turnos, the preview and free cells too. */
    const weekBlocks: WeekAgendaBlock[] = [
        ...weekSurgeries.flatMap((item) =>
            item.starts_at && item.ends_at
                ? [
                      {
                          key: `surgery-${item.id}`,
                          starts_at: item.starts_at,
                          ends_at: item.ends_at,
                          title: item.patient?.name ?? 'Cirugía',
                          subtitle: hideProfessional ? null : item.professional?.display_name,
                      },
                  ]
                : [],
        ),
        ...(scheduling
            ? weekDoctorAppointments.map((appointment) => ({
                  key: `appointment-${appointment.id}`,
                  starts_at: appointment.starts_at,
                  ends_at: appointment.ends_at,
                  title: `Turno · ${appointment.patient?.name ?? 'paciente'}`,
                  tone: 'appointment' as const,
              }))
            : []),
        ...(scheduling && check && start !== '' && end !== '' && toMinutes(end) > toMinutes(start)
            ? [
                  {
                      key: 'preview',
                      starts_at: `${date} ${start}:00`,
                      ends_at: `${date} ${end}:00`,
                      title: 'Esta cirugía',
                      tone: check.ok ? ('ok' as const) : ('danger' as const),
                  },
              ]
            : []),
    ];
    /* Free 30-minute cells of a day: open hours, in the future, with no surgery or turno of the doctor on top. */
    const freeCells = (day: string, busyItems: { starts_at: string | null; ends_at: string | null }[]): WeekFreeSlot[] => {
        const hours = clinicHours(day, clinic);
        if (!hours || day < today) {
            return [];
        }
        const busy = busyItems.filter((item) => item.starts_at && item.ends_at && wallDate(item.starts_at) <= day && wallDate(item.ends_at) >= day);
        const cells: WeekFreeSlot[] = [];
        for (let minute = clockMinutes(hours.opensAt); minute + 30 <= clockMinutes(hours.closesAt); minute += 30) {
            const from = `${day} ${fromMinutes(minute)}:00`;
            const to = `${day} ${fromMinutes(minute + 30)}:00`;
            if (from <= now || busy.some((item) => (item.starts_at as string) < to && from < (item.ends_at as string))) {
                continue;
            }
            cells.push({ starts_at: from, ends_at: to, label: '+ Programar' });
        }

        return cells;
    };
    const weekFree: WeekFreeSlot[] = scheduling
        ? Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)).flatMap((day) =>
              freeCells(day, [...(weekBusySurgeries ?? weekSurgeries), ...weekDoctorAppointments]),
          )
        : [];
    /* The same cells in the one-day view (small screens), so picking works there too. */
    const dayFree: WeekFreeSlot[] = scheduling
        ? freeCells(date, [...(weekBusySurgeries ?? weekSurgeries), ...doctorAppointments, ...weekDoctorAppointments])
        : [];

    /* A free cell: the surgery starts there and keeps the chosen duration (the preview turns red if it does not fit). */
    const pickCell = (startsAt: string) => {
        const day = startsAt.slice(0, 10);
        const next = { date: day, start: startsAt.slice(11, 16) };

        if (day === date) {
            setStart(next.start);

            return;
        }
        pendingPick.current = next;
        visit({ date: day, month: `${day.slice(0, 7)}-01` });
    };

    /* «Solicitar cirugía» sits where «Configurar horarios» does in Mi agenda: in the week bar, right side. */
    const actions = canCreate ? (
        <Btn type="button" onClick={() => setRequesting(true)}>
            <Plus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
            Solicitar cirugía
        </Btn>
    ) : null;

    const week = (
        <WeekAgenda
            start={weekStart}
            days={7}
            now={now}
            stepMinutes={30}
            bands={[]}
            blocks={weekBlocks}
            freeSlots={weekFree}
            onFreeSelect={scheduling ? pickCell : undefined}
            onBlockSelect={
                scheduling
                    ? undefined
                    : (block) => {
                          if (typeof block.key === 'string' && block.key.startsWith('surgery-')) {
                              setOpenId(Number(block.key.slice('surgery-'.length)));
                          }
                      }
            }
            onStartChange={(next) => visit({ date: next, start: next, month: `${next.slice(0, 7)}-01` })}
            month={month}
            tones={tones}
            legend={legend}
            onMonthChange={(next) => visit({ month: next })}
            minDate={scheduling ? today : undefined}
            actions={actions}
        />
    );

    /* The shared agenda (« [fecha ▾] », the week strip and the day; the week with room, d68). Today on arrival. */
    const agenda = (
        <Agenda
            month={month}
            selected={date}
            tones={tones}
            today={today}
            minDate={scheduling ? today : undefined}
            weekStart={weekStart}
            onSelect={(next, stripStart) => visit({ date: next, start: stripStart, month: `${next.slice(0, 7)}-01` })}
            onMonthChange={(next) => visit({ month: next })}
            legend={legend}
            week={week}
            actions={actions}
            dayClassName={controls ? undefined : 'mx-auto max-w-[48rem]'}
        >
            <SurgeryTimeline
                date={date}
                now={now}
                surgeries={daySurgeries}
                appointments={scheduling ? doctorAppointments : []}
                preview={scheduling && start !== '' && end !== '' && check ? { start, end, ok: check.ok } : null}
                freeSlots={dayFree}
                onPick={scheduling ? pickCell : undefined}
                onOpen={scheduling ? undefined : setOpenId}
            />
        </Agenda>
    );

    return (
        <>
            <Head title="Calendario de cirugías" />
            <PageScreen
                layout="split"
                header={<PageHeader title="Calendario" crumbs={[{ label: hideProfessional ? 'Mis cirugías' : 'Cirugías' }]} description={subtitle} />}
            >
                {controls ? (
                    /* Scheduling: the day and the hour controls side by side from lg; stacked (scrolling) below. */
                    <div className="flex min-h-0 flex-1 flex-col gap-[var(--space-md)] overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)] lg:overflow-hidden">
                        <div className="flex min-h-[28rem] flex-col lg:min-h-0">{agenda}</div>
                        <div className="shrink-0 lg:overflow-y-auto">{controls}</div>
                    </div>
                ) : (
                    <div className="flex min-h-0 w-full flex-1 flex-col">{agenda}</div>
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
    date,
    start,
    end,
    duration,
    check,
    gaps,
    onStart,
    onDuration,
    onGap,
    onCancel,
    onSubmit,
    submitLabel,
}: {
    submitLabel: string;
    date: string;
    start: string;
    end: string;
    duration: number;
    check: { ok: boolean; message: string };
    gaps: Array<[number, number]>;
    onStart: (value: string) => void;
    onDuration: (minutes: number) => void;
    onGap: (from: number) => void;
    onCancel: () => void;
    onSubmit: () => void;
}) {
    return (
        <div className="grid gap-[var(--space-sm)]">
            <p className="text-ink m-0 text-sm font-medium first-letter:uppercase">{formatDateLabel(date)}</p>
            <div className="flex flex-wrap gap-[var(--space-sm)]">
                <Field label="Hora de inicio" htmlFor="schedule-start-h" flush>
                    <Time24 id="schedule-start" value={start} onChange={onStart} blank={start === ''} />
                </Field>
                <Field label="Duración" htmlFor="schedule-duration" flush>
                    <NativeSelect
                        id="schedule-duration"
                        className="w-auto min-w-[8rem] tabular-nums"
                        value={duration}
                        onChange={(event) => onDuration(Number(event.currentTarget.value))}
                    >
                        {durationOptions(duration).map((minutes) => (
                            <option key={minutes} value={minutes}>
                                {formatDuration(minutes)}
                            </option>
                        ))}
                    </NativeSelect>
                </Field>
            </div>
            {end !== '' ? (
                <p className="text-ink-2 m-0 text-sm">
                    Termina a las <strong className="text-ink font-mono">{end}</strong>.
                </p>
            ) : null}
            <p className={cn('m-0 text-sm', check.ok ? 'text-status-attended-ink' : 'text-status-absent-ink')} role="status">
                {check.message}
            </p>
            <div role="group" aria-labelledby="schedule-gaps-label" className="grid gap-[0.35rem]">
                <p id="schedule-gaps-label" className="text-ink m-0 text-sm leading-[1.3] font-medium">
                    Huecos libres
                </p>
                {gaps.length === 0 ? (
                    <p className="text-ink-2 m-0 text-sm">No quedan huecos libres de {formatDuration(duration)} o más este día.</p>
                ) : (
                    <div className="flex flex-wrap gap-[0.35rem]">
                        {gaps.map(([from, to]) => (
                            <Btn key={`${from}-${to}`} type="button" variant="outline" size="sm" onClick={() => onGap(from)}>
                                {fromMinutes(from)}–{fromMinutes(to)}
                            </Btn>
                        ))}
                    </div>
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
    preview,
    freeSlots = [],
    onPick,
    onOpen,
}: {
    date: string;
    now: string;
    surgeries: SurgeryRecord[];
    appointments?: AppointmentRecord[];
    preview: { start: string; end: string; ok: boolean } | null;
    freeSlots?: { starts_at: string; ends_at: string; label?: string }[];
    onPick?: (startsAt: string) => void;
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
                {nowMin > firstHour * 60 ? (
                    <div
                        className="tl-past pointer-events-none absolute top-0 right-0 left-[var(--tl-gutter)] bg-[var(--tl-past-bg)]"
                        style={{ height: height(nowMin - firstHour * 60) }}
                    />
                ) : null}
                {onPick
                    ? freeSlots.map((slot) => {
                          const from = toMinutes(slot.starts_at.slice(11, 16));
                          const to = toMinutes(slot.ends_at.slice(11, 16));

                          return (
                              <button
                                  key={`free-${slot.starts_at}`}
                                  type="button"
                                  onClick={() => onPick(slot.starts_at)}
                                  aria-label={`Programar a las ${slot.starts_at.slice(11, 16)}`}
                                  className="text-ink-2 hover:bg-paper-2 hover:text-accent absolute right-[0.35rem] left-[var(--tl-inset)] cursor-pointer overflow-hidden rounded-[var(--radius-input)] border border-transparent px-[0.45rem] text-left font-mono text-[length:var(--text-xs)] hover:border-dashed"
                                  style={{ top: top(from), height: height(to - from) }}
                              >
                                  <span className="opacity-60">{slot.starts_at.slice(11, 16)}</span> {slot.label ?? '+ Programar'}
                              </button>
                          );
                      })
                    : null}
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

                    return (
                        <div
                            key={`appointment-${appointment.id}`}
                            className="border-accent text-accent bg-paper absolute right-[0.35rem] left-[var(--tl-inset)] overflow-hidden rounded-[var(--radius-input)] border border-dashed px-[0.45rem] py-[0.1rem] text-left text-[length:var(--text-xs)] leading-[1.2]"
                            style={{ top: top(startMin), height: `calc(${height(endMin - startMin)} - 2px)` }}
                        >
                            <strong className="font-mono">{surgeryRange(appointment.starts_at, appointment.ends_at)}</strong> Turno ·{' '}
                            {appointment.patient?.name}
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
    duration: number,
    now: string,
    busy: SurgeryRecord[],
    appointments: AppointmentRecord[],
    professionalName?: string,
): { ok: boolean; message: string } {
    if (start === '') {
        return { ok: false, message: 'Elegí la hora de inicio.' };
    }

    if (duration < 30) {
        return { ok: false, message: 'La cirugía tiene que durar al menos 30 minutos.' };
    }

    const startMin = toMinutes(start);
    const endMin = startMin + duration;

    if (endMin >= 24 * 60) {
        return { ok: false, message: 'La cirugía tiene que terminar el mismo día. Elegí un inicio más temprano o menos duración.' };
    }

    const end = fromMinutes(endMin);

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

    return { ok: true, message: `Libre · ${start}–${end} (${formatDuration(duration)}).` };
}

/** Durations offered: 30 min to 12 h in half hours, plus the current one if it is off that grid. */
const MAX_DURATION_MINUTES = 12 * 60;

function durationOptions(current: number): number[] {
    const options = Array.from({ length: MAX_DURATION_MINUTES / 30 }, (_, index) => (index + 1) * 30);

    return options.includes(current) ? options : [...options, current].sort((a, b) => a - b);
}

/** 30 → «30 min», 60 → «1 h», 90 → «1 h 30 min». */
function formatDuration(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;

    if (hours === 0) {
        return `${rest} min`;
    }

    return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** Rescheduling keeps the surgery's current length; a new one starts at 1 h. */
function initialDuration(surgery: SurgeryRecord | null): number {
    if (surgery?.status !== 'scheduled' || !surgery.starts_at || !surgery.ends_at) {
        return 60;
    }

    const length = toMinutes(surgery.ends_at.slice(11, 16)) - toMinutes(surgery.starts_at.slice(11, 16));

    return length >= 30 ? length : 60;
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
