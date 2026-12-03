import AgendaDialog from '@/Components/Admin/AgendaDialog';
import EditDayWindowsDialog from '@/Components/Agenda/EditDayWindowsDialog';
import AppointmentDetailDialog from '@/Components/Appointments/AppointmentDetailDialog';
import BookingConfirmDialog from '@/Components/Booking/BookingConfirmDialog';
import DayTimeline from '@/Components/Calendar/DayTimeline';
import { Btn } from '@/Components/Form/Btn';
import { addMinutes } from '@/lib/booking';
import { clinicHours, clockMinutes, useClinic } from '@/lib/clinic';
import { wallDate } from '@/lib/datetime';
import { getJson } from '@/lib/json';
import { overbookSlots } from '@/lib/overbook';
import { hasPermission, Permission } from '@/lib/permissions';
import type { AppointmentRecord, AvailabilityWindowRecord, ProfessionalRecord, SharedData, Slot } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { CalendarPlus, Pencil } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

type AgendaPayload = {
    professional: ProfessionalRecord;
    selectedDate: string;
    slots: Slot[];
    specialtyId: number | null;
    timeline: {
        windows: AvailabilityWindowRecord[];
        appointments: AppointmentRecord[];
        now: string;
    };
    bookingTones: Record<string, 'empty' | 'has'>;
    acceptedHealthInsuranceIds: number[];
};

type Props = {
    professionalId: number;
    name: string;
    onDismiss: () => void;
};

type FreeSlot = Slot & { label?: string };

export default function ProfessionalAgendaModal({ professionalId, name, onDismiss }: Props) {
    const { auth } = usePage<SharedData>().props;
    const clinic = useClinic();
    const [date, setDate] = useState<string | null>(null);
    const [month, setMonth] = useState('');
    const [data, setData] = useState<AgendaPayload | null>(null);
    const [failed, setFailed] = useState(false);
    const [confirming, setConfirming] = useState<{ startsAt: string; overbook: boolean } | null>(null);
    const [openAppointmentId, setOpenAppointmentId] = useState<number | null>(null);
    const [editingDay, setEditingDay] = useState(false);
    const [version, setVersion] = useState(0);
    const reload = () => setVersion((current) => current + 1);

    useEffect(() => {
        const controller = new AbortController();
        const query = date ? `?date=${date}` : '';
        setFailed(false);

        getJson<AgendaPayload>(`/professionals/${professionalId}/agenda${query}`, controller.signal)
            .then((payload) => {
                setData(payload);
                setMonth(`${payload.selectedDate.slice(0, 7)}-01`);
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setFailed(true);
                }
            });

        return () => controller.abort();
    }, [professionalId, date, version]);

    const permissions = auth.user?.permissions;
    const canProgram = hasPermission(permissions, Permission.AvailabilityProgram);
    const assigning = hasPermission(permissions, Permission.AppointmentsAssign);
    const selectedDate = data?.selectedDate ?? null;
    const canEditDay = Boolean(canProgram && data && selectedDate && selectedDate >= wallDate(data.timeline.now));
    const openAppointment = data?.timeline.appointments.find((appointment) => appointment.id === openAppointmentId) ?? null;
    const hours = selectedDate ? clinicHours(selectedDate, clinic) : null;
    const openMinutes = clockMinutes(hours?.opensAt ?? clinic.opensAt);
    const closeMinutes = clockMinutes(hours?.closesAt ?? clinic.closesAt);
    const dayOpen = hours !== null;

    /* One timeline for everything: a free slot inside a franja assigns, a gap outside the franjas is a sobreturno. */
    const freeSlots = useMemo<FreeSlot[]>(() => {
        if (!data || !selectedDate || !assigning) {
            return [];
        }

        const assign = data.slots.map((slot) => ({ ...slot, label: '+ Asignar turno' }));
        const overbook = overbookSlots({
            date: data.selectedDate,
            now: data.timeline.now,
            stepMinutes: data.professional.slot_duration_minutes,
            openMinutes,
            closeMinutes,
            dayOpen,
            appointments: data.timeline.appointments,
            windows: data.timeline.windows,
        });

        return [...assign, ...overbook].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    }, [data, selectedDate, assigning, openMinutes, closeMinutes, dayOpen]);

    const pickSlot = (startsAt: string) => setConfirming({ startsAt, overbook: !data?.slots.some((slot) => slot.starts_at === startsAt) });

    const booked = () => {
        setConfirming(null);
        reload();
    };

    return (
        <>
            <AgendaDialog
                title={`Agenda de ${name}`}
                onDismiss={onDismiss}
                failed={failed}
                month={month}
                selected={selectedDate}
                tones={data?.bookingTones ?? {}}
                today={data?.timeline.now}
                legend={[
                    { tone: 'empty', label: 'Sin reservas' },
                    { tone: 'has', label: 'Con reservas' },
                ]}
                onSelect={setDate}
                onMonthChange={(next) => {
                    setMonth(next);
                    setDate(next);
                }}
                calendarActions={
                    canProgram ? (
                        <Btn asChild variant="outline">
                            <Link href={`/admin/profesionales/${professionalId}/programar`}>
                                <CalendarPlus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                Programar horarios
                            </Link>
                        </Btn>
                    ) : null
                }
                dayActions={
                    canEditDay ? (
                        <Btn
                            type="button"
                            variant="outline"
                            size="icon"
                            className="size-[var(--control-h)] min-h-[var(--control-h)]"
                            aria-label="Editar franjas del día"
                            title="Editar franjas del día"
                            onClick={() => setEditingDay(true)}
                        >
                            <Pencil className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        </Btn>
                    ) : null
                }
                timeline={
                    data && selectedDate ? (
                        <DayTimeline
                            className="min-h-[12rem] flex-1"
                            date={selectedDate}
                            now={data.timeline.now}
                            stepMinutes={data.professional.slot_duration_minutes}
                            bands={data.timeline.windows.map((window) => ({
                                key: window.id,
                                starts_at: window.starts_at,
                                ends_at: window.ends_at,
                            }))}
                            blocks={data.timeline.appointments.map((appointment) => ({
                                key: appointment.id,
                                starts_at: appointment.starts_at,
                                ends_at: appointment.ends_at,
                                title: appointment.patient?.name ?? 'Paciente',
                                subtitle: appointment.specialty?.name,
                            }))}
                            onBlockSelect={(key) => setOpenAppointmentId(Number(key))}
                            freeSlots={freeSlots}
                            onFreeSelect={assigning ? pickSlot : undefined}
                        />
                    ) : null
                }
            />
            {data && confirming ? (
                <BookingConfirmDialog
                    professional={{
                        id: data.professional.id,
                        name: data.professional.display_name,
                        specialties: data.professional.specialties,
                        healthInsuranceIds: data.acceptedHealthInsuranceIds,
                    }}
                    startsAt={confirming.startsAt}
                    endsAt={
                        data.slots.find((slot) => slot.starts_at === confirming.startsAt)?.ends_at ??
                        addMinutes(confirming.startsAt, data.professional.slot_duration_minutes)
                    }
                    specialtyId={data.specialtyId}
                    patient={null}
                    overbook={confirming.overbook}
                    onDismiss={() => setConfirming(null)}
                    onBooked={booked}
                />
            ) : null}
            {openAppointment ? (
                <AppointmentDetailDialog appointment={openAppointment} onDismiss={() => setOpenAppointmentId(null)} onChanged={reload} />
            ) : null}
            {data && editingDay && selectedDate ? (
                <EditDayWindowsDialog
                    date={selectedDate}
                    now={data.timeline.now}
                    windows={data.timeline.windows}
                    appointments={data.timeline.appointments}
                    slotMinutes={data.professional.slot_duration_minutes}
                    submitUrl={`/professionals/${professionalId}/windows/day`}
                    onDismiss={() => setEditingDay(false)}
                    onSaved={() => {
                        setEditingDay(false);
                        reload();
                    }}
                />
            ) : null}
        </>
    );
}
