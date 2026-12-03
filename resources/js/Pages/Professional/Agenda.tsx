import AgendaDayView from '@/Components/Agenda/AgendaDayView';
import {
    dayExceptionDraft,
    ExceptionEditor,
    ExceptionsPanel,
    PendingPanel,
    RuleEditor,
    RulesPanel,
    type ExceptionDraft,
    type ScheduleData,
    type ScheduleRule,
} from '@/Components/Agenda/SchedulePanels';
import WeekAgenda, { type WeekBlock, type WeekFreeSlot } from '@/Components/Agenda/WeekAgenda';
import AppointmentDetailDialog from '@/Components/Appointments/AppointmentDetailDialog';
import BookingConfirmDialog from '@/Components/Booking/BookingConfirmDialog';
import DayTimeline from '@/Components/Calendar/DayTimeline';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import { addMinutes } from '@/lib/booking';
import { clinicHours, clockMinutes, useClinic } from '@/lib/clinic';
import { addDays, formatDateLabel, wallDate } from '@/lib/datetime';
import { overbookSlots } from '@/lib/overbook';
import { hasPermission, Permission } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import type { AppointmentRecord, AvailabilityWindowRecord, ProfessionalRecord, SharedData, Slot, SurgeryRecord } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { CalendarClock, CalendarCog, CalendarOff, ListTodo } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

type Week = {
    start: string;
    days: number;
    windows: AvailabilityWindowRecord[];
    slots: Slot[];
    appointments: AppointmentRecord[];
    surgeries: SurgeryRecord[];
};

type Props = {
    professional: ProfessionalRecord;
    selectedDate: string;
    /** Legacy query (`panel=load`): ignored, the sobreturno now lives on the timeline. */
    panel?: string;
    windows: AvailabilityWindowRecord[];
    slots: Slot[];
    appointments: AppointmentRecord[];
    tones: Record<string, 'empty' | 'has' | 'full'>;
    month: string;
    now: string;
    /** d62: the 7 days shown as columns from lg up (and the phone strip). */
    week: Week;
    /** Staff page of one professional (d62); absent = the professional's own «Mi agenda». */
    staff?: { professionalId: number; name: string; acceptedHealthInsuranceIds: number[] };
    /** d63: weekly schedule, exceptions and «Turnos a reprogramar». */
    schedule: ScheduleData;
};

type Section = 'pend' | 'rules' | 'excs';
type Editor = { kind: 'rule'; rule: ScheduleRule | null } | { kind: 'exc'; draft: ExceptionDraft };

type FreeSlot = Slot & { label: string };

const overlapsDay = (date: string, item: { starts_at: string; ends_at: string }) =>
    wallDate(item.starts_at) <= date && wallDate(item.ends_at) >= date && item.ends_at > `${date} 00:00:00`;

/**
 * «Mi agenda» and the staff agenda page of a professional (d59, d62). From lg up: the week, one column per day,
 * with free slots, sobreturnos, reservations and the professional's surgeries (d61). Below lg: the day view
 * (`AgendaDayView`) with « » to jump a week and the 7-day strip. «Editar franjas» edits one day.
 */
export default function Agenda({
    professional,
    selectedDate,
    windows,
    slots,
    appointments,
    tones,
    month: serverMonth,
    now,
    week,
    staff,
    schedule,
}: Props) {
    const [month, setMonth] = useState(serverMonth);
    const requestedMonth = useRef(serverMonth);
    const pageUrl = usePage().url;
    /* `?seccion=horarios|excepciones|reprogramar` opens that panel on arrival (e.g. from the home). */
    const [section, setSection] = useState<Section | null>(() => {
        const requested = new URLSearchParams(pageUrl.split('?')[1] ?? '').get('seccion');
        return requested === 'horarios' ? 'rules' : requested === 'excepciones' ? 'excs' : requested === 'reprogramar' ? 'pend' : null;
    });
    const wide = useWide();
    const [editor, setEditor] = useState<Editor | null>(null);
    const [assigning, setAssigning] = useState<{ startsAt: string; overbook: boolean; endsAt?: string } | null>(null);
    const [openAppointmentId, setOpenAppointmentId] = useState<number | null>(null);
    const allAppointments = useMemo(() => {
        const byId = new Map<number, AppointmentRecord>();
        [...week.appointments, ...appointments, ...schedule.pending].forEach((appointment) => byId.set(appointment.id, appointment));

        return byId;
    }, [week.appointments, appointments, schedule.pending]);
    const openAppointment = openAppointmentId === null ? null : (allAppointments.get(openAppointmentId) ?? null);
    const permissions = usePage<SharedData>().props.auth.user?.permissions;
    const canProgram = hasPermission(permissions, staff ? Permission.AvailabilityProgram : Permission.OwnAvailabilityProgram);
    const canAssign = hasPermission(permissions, staff ? Permission.AppointmentsAssign : Permission.OwnAppointmentsAssign);
    const canOverbook = staff ? canAssign : hasPermission(permissions, Permission.OwnAvailabilityCreate);
    const clinic = useClinic();
    const step = professional.slot_duration_minutes;
    const basePath = staff ? `/admin/profesionales/${staff.professionalId}/agenda` : '/profesional/agenda';
    const scheduleUrl = staff ? `/professionals/${staff.professionalId}` : '/agenda';
    const surgeriesHref = staff ? '/admin/cirugias/calendario' : '/profesional/cirugias/calendario';
    const title = staff ? 'Agenda' : 'Mi agenda';
    const crumbs = staff ? [{ label: 'Profesionales', href: '/admin/profesionales' }, { label: staff.name }] : [];

    useEffect(() => {
        if (serverMonth === requestedMonth.current) {
            setMonth(serverMonth);
        }
    }, [serverMonth]);

    /* Free slots of one day: «+ Asignar turno» inside a franja, «+ Sobreturno» outside (never on a surgery, d61). */
    const freeSlotsOf = (
        date: string,
        daySlots: Slot[],
        dayWindows: AvailabilityWindowRecord[],
        dayAppointments: AppointmentRecord[],
    ): FreeSlot[] => {
        const hours = clinicHours(date, clinic);
        const assign = canAssign
            ? daySlots.filter((slot) => wallDate(slot.starts_at) === date).map((slot) => ({ ...slot, label: '+ Asignar turno' }))
            : [];
        const busy = [
            ...dayAppointments,
            ...week.surgeries.flatMap((surgery) =>
                surgery.starts_at && surgery.ends_at ? [{ starts_at: surgery.starts_at, ends_at: surgery.ends_at }] : [],
            ),
        ];
        const overbook = canOverbook
            ? overbookSlots({
                  date,
                  now,
                  stepMinutes: step,
                  openMinutes: clockMinutes(hours?.opensAt ?? clinic.opensAt),
                  closeMinutes: clockMinutes(hours?.closesAt ?? clinic.closesAt),
                  dayOpen: hours !== null,
                  appointments: busy,
                  windows: dayWindows,
              })
            : [];

        return [...assign, ...overbook].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    };

    const dayFreeSlots = freeSlotsOf(selectedDate, slots, windows, appointments);
    const weekFreeSlots: WeekFreeSlot[] = Array.from({ length: week.days }, (_, index) => addDays(week.start, index)).flatMap((date) =>
        freeSlotsOf(
            date,
            week.slots,
            week.windows.filter((window) => overlapsDay(date, window)),
            week.appointments.filter((appointment) => overlapsDay(date, appointment)),
        ),
    );

    const surgeryBlocks: WeekBlock[] = week.surgeries.flatMap((surgery) =>
        surgery.starts_at && surgery.ends_at
            ? [
                  {
                      key: `surgery-${surgery.id}`,
                      starts_at: surgery.starts_at,
                      ends_at: surgery.ends_at,
                      title: 'Cirugía',
                      subtitle: surgery.patient?.name,
                      tone: 'surgery' as const,
                  },
              ]
            : [],
    );
    const appointmentBlock = (appointment: AppointmentRecord): WeekBlock => ({
        key: appointment.id,
        starts_at: appointment.starts_at,
        ends_at: appointment.ends_at,
        title: appointment.patient?.name ?? 'Paciente',
        subtitle: appointment.specialty?.name,
    });

    const visit = (query: Record<string, string>) => router.get(basePath, query, { preserveState: true, preserveScroll: true });

    /* Phone: the strip keeps its 7 days while the picked day stays inside them. */
    const goDay = (date: string) => {
        const nextMonth = `${date.slice(0, 7)}-01`;
        requestedMonth.current = nextMonth;
        setMonth(nextMonth);
        const inside = date >= week.start && date <= addDays(week.start, week.days - 1);
        visit({ date, start: inside ? week.start : date, month: nextMonth });
    };

    /* Desktop: the range starts on `start` (also the selected day, so the phone lands on it). */
    const goStart = (start: string) => {
        const nextMonth = `${start.slice(0, 7)}-01`;
        requestedMonth.current = nextMonth;
        setMonth(nextMonth);
        visit({ date: start, start, month: nextMonth });
    };

    const changeMonth = (next: string) => {
        if (next === requestedMonth.current) {
            return;
        }
        requestedMonth.current = next;
        setMonth(next);
        router.get(
            basePath,
            { date: selectedDate, start: week.start, month: next },
            { preserveState: true, preserveScroll: true, replace: true, only: ['tones', 'month'] },
        );
    };

    const pickSlot = (startsAt: string) => {
        const slot = week.slots.find((item) => item.starts_at === startsAt) ?? slots.find((item) => item.starts_at === startsAt);
        setAssigning({ startsAt, overbook: !slot, endsAt: slot?.ends_at });
    };

    const selectBlock = (key: string | number) => {
        if (typeof key === 'string' && key.startsWith('surgery-')) {
            const surgery = week.surgeries.find((item) => `surgery-${item.id}` === key);
            router.visit(`${surgeriesHref}?date=${surgery?.starts_at?.slice(0, 10) ?? selectedDate}`);

            return;
        }
        setOpenAppointmentId(Number(key));
    };

    const legend = [
        { tone: 'empty' as const, label: 'Sin turnos' },
        { tone: 'has' as const, label: 'Con turnos libres' },
        { tone: 'full' as const, label: 'Sin turnos libres' },
    ];
    const todayKey = wallDate(now);
    const pendingCount = schedule.pending.length;
    const openSection = (next: Section) => {
        setEditor(null);
        setSection(next);
    };
    const closePanels = () => {
        setEditor(null);
        setSection(null);
    };
    const editDay = (date: string) => {
        setSection('excs');
        setEditor({ kind: 'exc', draft: dayExceptionDraft(date, schedule.exceptions, week.windows) });
    };
    const sections: { key: Section; label: string; short: string; icon: typeof ListTodo; count?: number }[] = [
        { key: 'pend', label: 'Turnos a reprogramar', short: 'Reprogramar', icon: ListTodo, count: pendingCount },
        ...(canProgram
            ? [
                  { key: 'rules' as const, label: 'Configurar horarios', short: 'Horario', icon: CalendarCog },
                  { key: 'excs' as const, label: 'Excepciones', short: 'Excepciones', icon: CalendarOff },
              ]
            : []),
    ];
    const countBadge = (count?: number) =>
        count ? (
            <span className="bg-status-pending text-status-pending-ink inline-flex min-w-[1.35rem] items-center justify-center rounded-full px-[0.35rem] font-mono text-[length:var(--text-xs)] font-semibold">
                {count}
            </span>
        ) : null;
    const deskActions = sections.map((item) => (
        <Btn key={item.key} type="button" variant="outline" onClick={() => openSection(item.key)}>
            <item.icon className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
            {item.label}
            {countBadge(item.count)}
        </Btn>
    ));
    const panelTitle = editor
        ? editor.kind === 'rule'
            ? editor.rule
                ? 'Editar horario'
                : 'Nuevo horario'
            : editor.draft.mode === 'custom' && editor.draft.id === null
              ? 'Otro horario para esos días'
              : editor.draft.id
                ? 'Editar excepción'
                : 'Nueva excepción'
        : (sections.find((item) => item.key === section)?.label ?? '');
    const panelBody = editor ? (
        editor.kind === 'rule' ? (
            <RuleEditor key={editor.rule?.id ?? 'new'} rule={editor.rule} baseUrl={scheduleUrl} slotMinutes={step} onDone={() => setEditor(null)} />
        ) : (
            <ExceptionEditor
                key={editor.draft.id ?? `new-${editor.draft.starts_on}`}
                draft={editor.draft}
                baseUrl={scheduleUrl}
                today={todayKey}
                onDone={() => setEditor(null)}
            />
        )
    ) : section === 'pend' ? (
        <PendingPanel pending={schedule.pending} onOpen={(appointment) => setOpenAppointmentId(appointment.id)} />
    ) : section === 'rules' ? (
        <RulesPanel
            rules={schedule.rules}
            opensAt={clinic.opensAt}
            closesAt={clinic.closesAt}
            onEdit={(rule) => setEditor({ kind: 'rule', rule })}
            onNew={() => setEditor({ kind: 'rule', rule: null })}
        />
    ) : section === 'excs' ? (
        <ExceptionsPanel
            exceptions={schedule.exceptions}
            baseUrl={scheduleUrl}
            onNew={() =>
                setEditor({
                    kind: 'exc',
                    draft: {
                        id: null,
                        mode: 'off',
                        starts_on: todayKey,
                        ends_on: todayKey,
                        all_day: true,
                        opens_at: null,
                        closes_at: null,
                        reason: 'Enfermedad',
                    },
                })
            }
        />
    ) : null;

    const stripDays = Array.from({ length: week.days }, (_, index) => addDays(week.start, index));
    const busyDays = new Set([
        ...week.appointments.map((item) => wallDate(item.starts_at)),
        ...surgeryBlocks.map((item) => wallDate(item.starts_at)),
    ]);
    const strip = (
        <div className="grid grid-cols-7 gap-[0.3rem]" role="group" aria-label="Días de la semana">
            {stripDays.map((date) => {
                const on = date === selectedDate;
                const [year, monthIndex, day] = date.split('-').map(Number);
                const label = new Date(year, (monthIndex ?? 1) - 1, day).toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', '');

                return (
                    <button
                        key={date}
                        type="button"
                        aria-pressed={on}
                        aria-label={formatDateLabel(date) + (date === todayKey ? ', hoy' : '')}
                        onClick={() => goDay(date)}
                        className={cn(
                            'focus-visible:outline-focus flex min-h-[3.25rem] min-w-0 cursor-pointer flex-col items-center justify-center gap-[0.1rem] rounded-[var(--radius-input)] border outline-none focus-visible:outline-2',
                            on ? 'border-accent bg-accent text-paper' : 'border-rule bg-paper text-ink hover:bg-paper-2',
                            clinicHours(date, clinic) === null && !on && 'bg-day-closed/50',
                        )}
                    >
                        <span className="text-[0.7rem] capitalize">{label}</span>
                        <span className={cn('font-mono text-sm font-semibold', date === todayKey && !on && 'underline')}>{day}</span>
                        <span
                            aria-hidden
                            className={cn('size-[0.3rem] rounded-full', busyDays.has(date) ? (on ? 'bg-paper' : 'bg-accent') : 'bg-transparent')}
                        />
                    </button>
                );
            })}
        </div>
    );

    const daySurgeries = surgeryBlocks.filter((block) => overlapsDay(selectedDate, block));

    return (
        <>
            <Head title={staff ? `Agenda de ${staff.name}` : 'Mi agenda'} />
            <PageScreen layout="split" header={<PageHeader title={title} crumbs={crumbs} />}>
                <div className="flex min-h-0 flex-1 flex-col max-lg:hidden">
                    <WeekAgenda
                        start={week.start}
                        days={week.days}
                        now={now}
                        stepMinutes={step}
                        bands={week.windows.map((window) => ({
                            key: window.id ?? window.starts_at,
                            starts_at: window.starts_at,
                            ends_at: window.ends_at,
                        }))}
                        blocks={[...week.appointments.map(appointmentBlock), ...surgeryBlocks]}
                        freeSlots={weekFreeSlots}
                        onFreeSelect={canAssign || canOverbook ? pickSlot : undefined}
                        onBlockSelect={(block) => selectBlock(block.key)}
                        onDayEdit={canProgram ? editDay : undefined}
                        onStartChange={goStart}
                        month={month}
                        tones={tones}
                        legend={legend}
                        onMonthChange={changeMonth}
                        actions={deskActions}
                    />
                </div>
                <div className="flex min-h-0 flex-1 flex-col gap-[var(--space-xs)] lg:hidden">
                    <div className="grid shrink-0 gap-[0.4rem]" style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }}>
                        {sections.map((item) => {
                            const on = section === item.key;

                            return (
                                <Btn
                                    key={item.key}
                                    type="button"
                                    variant={on ? 'primary' : 'outline'}
                                    aria-current={on ? 'page' : undefined}
                                    className="min-w-0 px-[0.5rem]"
                                    onClick={() => (on ? closePanels() : openSection(item.key))}
                                >
                                    <span className="truncate">{on ? 'Agenda' : item.short}</span>
                                    {on ? null : countBadge(item.count)}
                                </Btn>
                            );
                        })}
                    </div>
                    {section ? (
                        <section aria-label={panelTitle} className="flex min-h-0 flex-1 flex-col gap-[var(--space-xs)] overflow-y-auto">
                            {editor ? <h2 className="m-0 text-[length:var(--text-md)] font-semibold">{panelTitle}</h2> : null}
                            {panelBody}
                        </section>
                    ) : (
                        <AgendaDayView
                            compact
                            weekJump
                            strip={strip}
                            month={month}
                            selected={selectedDate}
                            tones={tones}
                            today={now}
                            legend={legend}
                            onSelect={goDay}
                            onMonthChange={changeMonth}
                            actions={
                                canProgram && clinicHours(selectedDate, clinic) !== null && selectedDate >= todayKey ? (
                                    <Btn type="button" variant="outline" className="col-span-2" onClick={() => editDay(selectedDate)}>
                                        <CalendarClock className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                        Otro horario este día
                                    </Btn>
                                ) : null
                            }
                            timeline={
                                <DayTimeline
                                    className="min-h-[12rem] flex-1"
                                    date={selectedDate}
                                    now={now}
                                    stepMinutes={step}
                                    bands={windows.map((window) => ({
                                        key: window.id ?? window.starts_at,
                                        starts_at: window.starts_at,
                                        ends_at: window.ends_at,
                                    }))}
                                    blocks={[...appointments.map(appointmentBlock), ...daySurgeries]}
                                    onBlockSelect={selectBlock}
                                    freeSlots={dayFreeSlots}
                                    onFreeSelect={dayFreeSlots.length > 0 ? pickSlot : undefined}
                                />
                            }
                        />
                    )}
                </div>
            </PageScreen>
            {section && wide ? (
                <>
                    <ConfirmDialog title={panelTitle} onDismiss={closePanels} kind="workspace" className="md:w-[min(36rem,calc(100vw-3rem))]">
                        <div className="flex flex-col gap-[var(--space-xs)]">
                            {editor && section !== null ? (
                                <button
                                    type="button"
                                    className="text-ink-2 hover:text-ink cursor-pointer self-start border-0 bg-transparent p-0 text-sm"
                                    onClick={() => setEditor(null)}
                                >
                                    ‹ Volver
                                </button>
                            ) : null}
                            {panelBody}
                        </div>
                    </ConfirmDialog>
                </>
            ) : null}
            {assigning ? (
                <BookingConfirmDialog
                    professional={{
                        id: professional.id,
                        name: professional.display_name,
                        specialties: professional.specialties,
                        healthInsuranceIds: staff?.acceptedHealthInsuranceIds,
                    }}
                    startsAt={assigning.startsAt}
                    endsAt={assigning.endsAt ?? addMinutes(assigning.startsAt, step)}
                    patient={null}
                    overbook={assigning.overbook}
                    onDismiss={() => setAssigning(null)}
                />
            ) : null}
            {openAppointment ? <AppointmentDetailDialog appointment={openAppointment} onDismiss={() => setOpenAppointmentId(null)} /> : null}
        </>
    );
}

/** lg (1024px) and up: the week grid; panels open as modals there, as full screens below (d63). */
function useWide(): boolean {
    const query = '(min-width: 1024px)';
    const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);

    useEffect(() => {
        const media = window.matchMedia(query);
        const update = () => setWide(media.matches);
        update();
        media.addEventListener('change', update);

        return () => media.removeEventListener('change', update);
    }, []);

    return wide;
}
