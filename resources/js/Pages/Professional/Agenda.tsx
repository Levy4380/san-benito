import AgendaDayView from '@/Components/Agenda/AgendaDayView';
import DayWindowsEditor from '@/Components/Agenda/DayWindowsEditor';
import AppointmentDetailDialog from '@/Components/Appointments/AppointmentDetailDialog';
import BookingConfirmDialog from '@/Components/Booking/BookingConfirmDialog';
import DayTimeline from '@/Components/Calendar/DayTimeline';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import { useConfirm } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import { clinicHours, clockMinutes, useClinic } from '@/lib/clinic';
import { wallTime } from '@/lib/datetime';
import { overbookSlots } from '@/lib/overbook';
import { hasPermission, Permission } from '@/lib/permissions';
import type { AppointmentRecord, AvailabilityWindowRecord, ProfessionalRecord, SharedData, Slot } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { CalendarClock, CalendarPlus, Pencil } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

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
};

type FreeSlot = Slot & { label: string };

/**
 * «Mi agenda»: the same day view as the staff «Ver agenda» modal (`AgendaDayView`). Everything for the
 * day happens on its timeline: a free slot inside a franja assigns, a gap outside the franjas loads a
 * sobreturno (short franja, d16) and then assigns it. «Editar franjas» swaps the timeline for the day editor.
 */
export default function Agenda({ professional, selectedDate, windows, slots, appointments, tones, month: serverMonth, now }: Props) {
    const [month, setMonth] = useState(serverMonth);
    const requestedMonth = useRef(serverMonth);
    const [editing, setEditing] = useState(false);
    const [assignStartsAt, setAssignStartsAt] = useState<string | null>(null);
    const [openAppointmentId, setOpenAppointmentId] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);
    const openAppointment = appointments.find((appointment) => appointment.id === openAppointmentId) ?? null;
    const { ask, dialog } = useConfirm();
    const permissions = usePage<SharedData>().props.auth.user?.permissions;
    const canProgram = hasPermission(permissions, Permission.OwnAvailabilityProgram);
    const canAssign = hasPermission(permissions, Permission.OwnAppointmentsAssign);
    const canOverbook = hasPermission(permissions, Permission.OwnAvailabilityCreate);
    const clinic = useClinic();
    const hours = clinicHours(selectedDate, clinic);
    const openMinutes = clockMinutes(hours?.opensAt ?? clinic.opensAt);
    const closeMinutes = clockMinutes(hours?.closesAt ?? clinic.closesAt);

    useEffect(() => {
        if (serverMonth === requestedMonth.current) {
            setMonth(serverMonth);
        }
    }, [serverMonth]);

    const freeSlots = useMemo<FreeSlot[]>(() => {
        const assign = canAssign ? slots.map((slot) => ({ ...slot, label: '+ Asignar turno' })) : [];
        const overbook = canOverbook
            ? overbookSlots({
                  date: selectedDate,
                  now,
                  stepMinutes: professional.slot_duration_minutes,
                  openMinutes,
                  closeMinutes,
                  dayOpen: hours !== null,
                  appointments,
                  windows,
              })
            : [];

        return [...assign, ...overbook].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    }, [
        canAssign,
        canOverbook,
        slots,
        selectedDate,
        now,
        professional.slot_duration_minutes,
        openMinutes,
        closeMinutes,
        hours,
        appointments,
        windows,
    ]);

    const go = (date: string) => {
        const nextMonth = `${date.slice(0, 7)}-01`;
        requestedMonth.current = nextMonth;
        setMonth(nextMonth);
        router.get('/profesional/agenda', { date, month: nextMonth }, { preserveState: true, preserveScroll: true });
    };

    const changeMonth = (next: string) => {
        if (next === requestedMonth.current) {
            return;
        }
        requestedMonth.current = next;
        setMonth(next);
        router.get(
            '/profesional/agenda',
            { date: selectedDate, month: next },
            { preserveState: true, preserveScroll: true, replace: true, only: ['tones', 'month'] },
        );
    };

    /* Outside the franjas: confirm, store the short franja (d16), then assign it right away. */
    const loadOverbook = async (startsAt: string) => {
        if (loading) {
            return;
        }
        const ok = await ask({
            title: 'Cargar sobreturno',
            message: `¿Cargar un sobreturno a las ${wallTime(startsAt)}? Queda fuera de tus franjas y después elegís el paciente.`,
            confirmLabel: 'Cargar sobreturno',
        });
        if (!ok) {
            return;
        }
        router.post(
            '/agenda/windows',
            { starts_at: startsAt },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => setLoading(true),
                onFinish: () => setLoading(false),
                onSuccess: () => setAssignStartsAt(startsAt),
            },
        );
    };

    const pickSlot = (startsAt: string) => {
        if (slots.some((slot) => slot.starts_at === startsAt)) {
            setAssignStartsAt(startsAt);

            return;
        }
        void loadOverbook(startsAt);
    };

    return (
        <>
            <Head title="Mi agenda" />
            <PageScreen layout="split" header={<PageHeader title="Mi agenda" />}>
                <AgendaDayView
                    month={month}
                    selected={selectedDate}
                    tones={tones}
                    today={now}
                    legend={[
                        { tone: 'empty', label: 'Sin turnos' },
                        { tone: 'has', label: 'Con turnos libres' },
                        { tone: 'full', label: 'Sin turnos libres' },
                    ]}
                    onSelect={go}
                    onMonthChange={changeMonth}
                    actions={
                        canProgram ? (
                            <>
                                <Btn type="button" variant="outline" aria-pressed={editing} onClick={() => setEditing((on) => !on)}>
                                    {editing ? (
                                        <CalendarClock className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    ) : (
                                        <Pencil className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    )}
                                    {editing ? 'Ver turnos' : 'Editar franjas'}
                                </Btn>
                                <Btn asChild variant="outline">
                                    <Link href="/profesional/programar">
                                        <CalendarPlus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                        Programar horarios
                                    </Link>
                                </Btn>
                            </>
                        ) : null
                    }
                    timeline={
                        editing ? (
                            <DayWindowsEditor
                                key={selectedDate}
                                date={selectedDate}
                                now={now}
                                windows={windows}
                                appointments={appointments}
                                slotMinutes={professional.slot_duration_minutes}
                                submitUrl="/agenda/windows/day"
                                onSaved={() => setEditing(false)}
                            />
                        ) : (
                            <DayTimeline
                                className="min-h-[12rem] flex-1"
                                date={selectedDate}
                                now={now}
                                stepMinutes={professional.slot_duration_minutes}
                                bands={windows.map((window) => ({ key: window.id, starts_at: window.starts_at, ends_at: window.ends_at }))}
                                blocks={appointments.map((appointment) => ({
                                    key: appointment.id,
                                    starts_at: appointment.starts_at,
                                    ends_at: appointment.ends_at,
                                    title: appointment.patient?.name ?? 'Paciente',
                                    subtitle: appointment.specialty?.name,
                                }))}
                                onBlockSelect={(key) => setOpenAppointmentId(Number(key))}
                                freeSlots={freeSlots}
                                onFreeSelect={freeSlots.length > 0 ? pickSlot : undefined}
                            />
                        )
                    }
                />
            </PageScreen>
            {assignStartsAt ? (
                <BookingConfirmDialog
                    professional={{ id: professional.id, name: professional.display_name, specialties: professional.specialties }}
                    startsAt={assignStartsAt}
                    endsAt={slots.find((slot) => slot.starts_at === assignStartsAt)?.ends_at}
                    patient={null}
                    onDismiss={() => setAssignStartsAt(null)}
                />
            ) : null}
            {openAppointment ? <AppointmentDetailDialog appointment={openAppointment} onDismiss={() => setOpenAppointmentId(null)} /> : null}
            {dialog}
        </>
    );
}
