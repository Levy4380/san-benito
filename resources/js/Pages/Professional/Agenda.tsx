import AgendaView from '@/Components/Agenda/Agenda';
import AgendaToolbar from '@/Components/Agenda/AgendaToolbar';
import {
    AgendaSettingsPanel,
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
import { useAgendaMode } from '@/Components/Agenda/useAgendaMode';
import WeekAgenda, { type WeekBlock, type WeekFreeSlot } from '@/Components/Agenda/WeekAgenda';
import AppointmentDetailDialog from '@/Components/Appointments/AppointmentDetailDialog';
import BookingConfirmDialog from '@/Components/Booking/BookingConfirmDialog';
import DayTimeline from '@/Components/Calendar/DayTimeline';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import Tabs from '@/Components/Common/Tabs';
import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import { addMinutes } from '@/lib/booking';
import { clinicHours, clockMinutes, useClinic } from '@/lib/clinic';
import { addDays, wallDate } from '@/lib/datetime';
import { overbookSlots } from '@/lib/overbook';
import { hasPermission, Permission } from '@/lib/permissions';
import type { AppointmentRecord, AvailabilityWindowRecord, ProfessionalRecord, SharedData, Slot, SurgeryRecord } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { CalendarClock, CalendarCog, CalendarOff, ChevronRight, SlidersHorizontal, TriangleAlert } from 'lucide-react';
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
    /** d62: the 7 days shown as columns when the agenda has room (d68), and the strip otherwise. */
    week: Week;
    /** Staff page of one professional (d62); absent = the professional's own «Mi agenda». */
    staff?: { professionalId: number; name: string; acceptedHealthInsuranceIds: number[] };
    /** d63: weekly schedule, exceptions and «Turnos a reprogramar». */
    schedule: ScheduleData;
};

/** `config` = «Configurar horarios» (tabs Horarios / Excepciones / Configurar agenda, d91); `pend` = «Turnos a reprogramar». */
type Section = 'pend' | 'config';
type ConfigTab = 'rules' | 'excs' | 'agenda';
type Editor = { kind: 'rule'; rule: ScheduleRule | null } | { kind: 'exc'; draft: ExceptionDraft };

type FreeSlot = Slot & { label: string };

const overlapsDay = (date: string, item: { starts_at: string; ends_at: string }) =>
    wallDate(item.starts_at) <= date && wallDate(item.ends_at) >= date && item.ends_at > `${date} 00:00:00`;

/**
 * «Mi agenda» and the staff agenda page of a professional (d59, d62). With room for it (d68): the week, one column
 * per day, with free slots, sobreturnos, reservations and the professional's surgeries (d61). Otherwise: the day view
 * (`Agenda`: « » to jump a week, the 7-day strip and the day), with the section bar (`AgendaToolbar`) above and
 * «Otro horario este día» below.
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
    /* `?seccion=horarios|excepciones|agenda|reprogramar` opens that panel (and tab) on arrival (e.g. from the home). */
    const requestedSection = new URLSearchParams(pageUrl.split('?')[1] ?? '').get('seccion');
    const [section, setSection] = useState<Section | null>(() =>
        requestedSection === 'horarios' || requestedSection === 'excepciones' || requestedSection === 'agenda'
            ? 'config'
            : requestedSection === 'reprogramar'
              ? 'pend'
              : null,
    );
    const [configTab, setConfigTab] = useState<ConfigTab>(() =>
        requestedSection === 'excepciones' ? 'excs' : requestedSection === 'agenda' ? 'agenda' : 'rules',
    );
    const [agendaRef, agendaMode] = useAgendaMode();
    const wide = agendaMode === 'week';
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
    const canOverbook = hasPermission(permissions, staff ? Permission.AppointmentsOverbook : Permission.OwnAppointmentsOverbook);
    const canSettings = hasPermission(permissions, staff ? Permission.AvailabilityProgram : Permission.OwnAgendaSettingsUpdate);
    const clinic = useClinic();
    const step = professional.slot_duration_minutes;
    const basePath = staff ? `/admin/profesionales/${staff.professionalId}/agenda` : '/profesional/agenda';
    const scheduleUrl = staff ? `/professionals/${staff.professionalId}` : '/agenda';
    const title = staff ? 'Agenda' : 'Mi agenda';
    const crumbs = staff ? [{ label: 'Profesionales', href: '/admin/profesionales' }, { label: staff.name }] : [];

    useEffect(() => {
        if (serverMonth === requestedMonth.current) {
            setMonth(serverMonth);
        }
    }, [serverMonth]);

    /* Free slots of one day: «+ Asignar turno» inside a franja, «+ Sobreturno» outside (never on a surgery, d61). */
    /* d95: a day with «No atiende» all day shows orange and offers no slots or sobreturnos. */
    const isOffDay = (date: string) =>
        schedule.exceptions.some(
            (exception) =>
                exception.mode === 'off' && exception.all_day && exception.starts_on.slice(0, 10) <= date && exception.ends_on.slice(0, 10) >= date,
        );
    const freeSlotsOf = (
        date: string,
        daySlots: Slot[],
        dayWindows: AvailabilityWindowRecord[],
        dayAppointments: AppointmentRecord[],
    ): FreeSlot[] => {
        if (isOffDay(date)) {
            return [];
        }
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
        /* d95: a reservation waiting to be rescheduled shows orange; tapping it opens it to reschedule. */
        tone: schedule.pending.some((item) => item.id === appointment.id) ? ('pending' as const) : undefined,
    });

    const visit = (query: Record<string, string>) => router.get(basePath, query, { preserveState: true, preserveScroll: true });

    /* Phone: `Agenda` says which 7 days the strip shows after the change. */
    const goDay = (date: string, start: string) => {
        const nextMonth = `${date.slice(0, 7)}-01`;
        requestedMonth.current = nextMonth;
        setMonth(nextMonth);
        visit({ date, start, month: nextMonth });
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
            /* The professional has no surgeries calendar: the detail opens in their list. */
            router.visit(
                staff
                    ? `/admin/cirugias/calendario?date=${surgery?.starts_at?.slice(0, 10) ?? selectedDate}`
                    : `/profesional/cirugias?section=approved&surgery=${surgery?.id ?? ''}`,
            );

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
    const changeConfigTab = (next: ConfigTab) => {
        setEditor(null);
        setConfigTab(next);
    };
    const closePanels = () => {
        setEditor(null);
        setSection(null);
    };
    const editDay = (date: string) => {
        setSection('config');
        setConfigTab('excs');
        setEditor({ kind: 'exc', draft: dayExceptionDraft(date, schedule.exceptions, week.windows) });
    };
    const configLabel = 'Configurar horarios';
    const configTabs = [
        { value: 'rules' as const, label: 'Horarios', icon: CalendarCog },
        { value: 'excs' as const, label: 'Excepciones', icon: CalendarOff },
        ...(canSettings ? [{ value: 'agenda' as const, label: 'Configurar agenda', icon: SlidersHorizontal }] : []),
    ];
    const deskActions = canProgram ? (
        <Btn type="button" variant="outline" onClick={() => openSection('config')}>
            <CalendarCog className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
            {configLabel}
        </Btn>
    ) : null;
    /* «Turnos a reprogramar» leaves the bar: a notice above the agenda, only while there are any. */
    const pendingNotice =
        pendingCount > 0 ? (
            <button
                type="button"
                className="border-status-pending-ink/30 bg-status-pending text-status-pending-ink flex w-full shrink-0 cursor-pointer items-center gap-[0.5rem] rounded-md border px-[0.75rem] py-[0.5rem] text-left text-sm font-medium"
                onClick={() => openSection('pend')}
            >
                <TriangleAlert className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                <span className="min-w-0 flex-1">{pendingCount === 1 ? '1 turno a reprogramar' : `${pendingCount} turnos a reprogramar`}</span>
                <span className="inline-flex shrink-0 items-center gap-[0.15rem] underline-offset-2">
                    Ver
                    <ChevronRight className="size-[1rem]" aria-hidden strokeWidth={2} />
                </span>
            </button>
        ) : null;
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
        : section === 'pend'
          ? 'Turnos a reprogramar'
          : configLabel;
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
    ) : section === 'config' && configTab === 'rules' ? (
        <RulesPanel
            rules={schedule.rules}
            opensAt={clinic.opensAt}
            closesAt={clinic.closesAt}
            onEdit={(rule) => setEditor({ kind: 'rule', rule })}
            onNew={() => setEditor({ kind: 'rule', rule: null })}
        />
    ) : section === 'config' && configTab === 'agenda' ? (
        <AgendaSettingsPanel
            url={staff ? `${scheduleUrl}/agenda/settings` : '/agenda/settings'}
            slotMinutes={professional.slot_duration_minutes}
            visibleSlots={professional.patient_visible_slots}
        />
    ) : section === 'config' ? (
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
                        ranges: null,
                        reason: 'Enfermedad',
                    },
                })
            }
        />
    ) : null;
    /* Configurar horarios: the tabs sit above the list; an open editor replaces both (Cancelar goes back to its tab). */
    const sectionBody =
        section === 'config' && !editor ? (
            <>
                <Tabs options={configTabs} value={configTab} onChange={changeConfigTab} label={configLabel} idPrefix="config-horarios" />
                <div
                    id="config-horarios-panel"
                    role="tabpanel"
                    aria-labelledby={`config-horarios-${configTab}`}
                    className="flex flex-col gap-[var(--space-xs)]"
                >
                    {panelBody}
                </div>
            </>
        ) : (
            panelBody
        );

    const busyDays = [...week.appointments.map((item) => wallDate(item.starts_at)), ...surgeryBlocks.map((item) => wallDate(item.starts_at))];

    const daySurgeries = surgeryBlocks.filter((block) => overlapsDay(selectedDate, block));

    return (
        <>
            <Head title={staff ? `Agenda de ${staff.name}` : 'Mi agenda'} />
            <PageScreen layout="split" header={<PageHeader title={title} crumbs={crumbs} />}>
                <div ref={agendaRef} className="flex min-h-0 flex-1 flex-col">
                    {wide ? (
                        <div className="flex min-h-0 flex-1 flex-col gap-[var(--space-xs)]">
                            {pendingNotice}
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
                                offDates={Array.from({ length: week.days }, (_, index) => addDays(week.start, index)).filter(isOffDay)}
                                onStartChange={goStart}
                                month={month}
                                tones={tones}
                                legend={legend}
                                onMonthChange={changeMonth}
                                actions={deskActions}
                            />
                        </div>
                    ) : (
                        <div className="flex min-h-0 flex-1 flex-col gap-[var(--space-xs)]">
                            <AgendaToolbar
                                items={canProgram ? [{ key: 'config' as const, label: configLabel }] : []}
                                active={section === 'config' ? 'config' : null}
                                onToggle={() => (section === 'config' ? closePanels() : openSection('config'))}
                            />
                            {section === 'config' ? (
                                <section aria-label={panelTitle} className="flex min-h-0 flex-1 flex-col gap-[var(--space-xs)] overflow-y-auto">
                                    {editor ? <h2 className="m-0 text-[length:var(--text-md)] font-semibold">{panelTitle}</h2> : null}
                                    {sectionBody}
                                </section>
                            ) : (
                                <>
                                    {pendingNotice}
                                    <AgendaView
                                        weekStart={week.start}
                                        marks={busyDays}
                                        month={month}
                                        selected={selectedDate}
                                        tones={tones}
                                        today={now}
                                        legend={legend}
                                        onSelect={goDay}
                                        onMonthChange={changeMonth}
                                    >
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
                                            offLabel={isOffDay(selectedDate) ? 'No atiende' : undefined}
                                            onFreeSelect={dayFreeSlots.length > 0 ? pickSlot : undefined}
                                        />
                                    </AgendaView>
                                    {canProgram &&
                                    clinicHours(selectedDate, clinic) !== null &&
                                    !isOffDay(selectedDate) &&
                                    selectedDate >= todayKey ? (
                                        <Btn type="button" variant="outline" className="w-full shrink-0" onClick={() => editDay(selectedDate)}>
                                            <CalendarClock className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                            Otro horario este día
                                        </Btn>
                                    ) : null}
                                </>
                            )}
                        </div>
                    )}
                </div>
            </PageScreen>
            {(section === 'config' && wide) || section === 'pend' ? (
                <>
                    <ConfirmDialog title={panelTitle} onDismiss={closePanels} kind="workspace" className="md:w-[min(36rem,calc(100vw-3rem))]">
                        <div className="flex flex-col gap-[var(--space-xs)]">{sectionBody}</div>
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
