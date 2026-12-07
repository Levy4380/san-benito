import Agenda from '@/Components/Agenda/Agenda';
import BookingConfirmDialog from '@/Components/Booking/BookingConfirmDialog';
import DayTimeline from '@/Components/Calendar/DayTimeline';
import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import Empty from '@/Components/Surfaces/Empty';
import Hint from '@/Components/Surfaces/Hint';
import { useSlotOptions, type PatientOption } from '@/lib/booking';
import { clinicHours, clockMinutes, useClinic } from '@/lib/clinic';
import { formatDateLabel } from '@/lib/datetime';
import { overbookSlots } from '@/lib/overbook';
import { cn } from '@/lib/utils';
import type { Slot } from '@/types';
import { useMemo, useState } from 'react';

type Pick = Slot & { overbook: boolean };

type Props = {
    professionalId: number;
    /** Fixed patient (opened from that patient); otherwise the confirm step asks for one. */
    patient?: PatientOption;
    onDismiss: () => void;
};

/**
 * Pick day + slot for a professional, then confirm (`BookingConfirmDialog`). Same component for the
 * agenda owner and staff: `slot-options` says what each one may offer (d42, d45). Inside a franja the
 * timeline offers «+ Asignar turno»; outside every franja, with `canOverbook`, «+ Asignar sobreturno» (d66),
 * so a day without franjas still lets the doctor or staff pick any free time.
 */
export default function BookingDialog({ professionalId, patient, onDismiss }: Props) {
    const [day, setDay] = useState<string | null>(null);
    const [month, setMonth] = useState<string | null>(null);
    const [picked, setPicked] = useState<Pick | null>(null);
    const clinic = useClinic();
    const { data, loading, failed } = useSlotOptions(professionalId, day, month);
    const ready = Boolean(data && (!day || data.date === day));
    const shownDay = data?.date ?? day;
    const timeline = ready ? data?.timeline : null;
    const surgeries = useMemo(
        () =>
            (timeline?.surgeries ?? []).flatMap((surgery) =>
                surgery.starts_at && surgery.ends_at ? [{ ...surgery, starts_at: surgery.starts_at, ends_at: surgery.ends_at }] : [],
            ),
        [timeline],
    );

    const freeSlots = useMemo(() => {
        if (!data || !ready) {
            return [];
        }

        if ((data.offDays ?? []).includes(data.date)) {
            return [];
        }

        const assign = data.slots.map((slot) => ({ ...slot, label: '+ Asignar turno' }));

        if (!data.canOverbook || !timeline) {
            return assign;
        }

        const hours = clinicHours(data.date, clinic);
        const overbook = overbookSlots({
            date: data.date,
            now: timeline.now,
            stepMinutes: data.professional.slotMinutes,
            openMinutes: clockMinutes(hours?.opensAt ?? clinic.opensAt),
            closeMinutes: clockMinutes(hours?.closesAt ?? clinic.closesAt),
            dayOpen: hours !== null,
            appointments: [...timeline.appointments, ...surgeries],
            windows: timeline.windows,
        }).map((slot) => ({ ...slot, label: '+ Asignar sobreturno' }));

        return [...assign, ...overbook].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    }, [data, ready, timeline, surgeries, clinic]);

    const pick = (startsAt: string) => {
        const slot = freeSlots.find((candidate) => candidate.starts_at === startsAt);
        if (slot) {
            setPicked({ starts_at: slot.starts_at, ends_at: slot.ends_at, overbook: slot.label === '+ Asignar sobreturno' });
        }
    };

    return (
        <>
            <ConfirmDialog
                title="Asignar turno"
                message={[patient?.name, shownDay ? formatDateLabel(shownDay) : null].filter(Boolean).join(' · ') || 'Elegí un día en el calendario.'}
                onDismiss={onDismiss}
                kind="workspace"
            >
                {failed ? (
                    <Empty>No se pudieron cargar los horarios.</Empty>
                ) : (
                    <div className="flex min-h-0 flex-1 flex-col gap-[var(--space-sm)]">
                        {loading && !data ? <Hint className="m-0">Cargando horarios…</Hint> : null}
                        {data && shownDay ? (
                            <Agenda
                                month={month ?? data.month}
                                selected={shownDay}
                                tones={data.tones}
                                marks={Object.keys(data.tones).filter((date) => data.tones[date] === 'has')}
                                today={data.today}
                                minDate={data.today}
                                offDates={data.offDays}
                                onSelect={(next) => {
                                    setDay(next);
                                    setMonth(`${next.slice(0, 7)}-01`);
                                }}
                                onMonthChange={setMonth}
                                legend={[
                                    { tone: 'empty', label: 'Sin turnos' },
                                    { tone: 'has', label: 'Con turnos libres' },
                                    { tone: 'full', label: 'Sin turnos libres' },
                                ]}
                            >
                                <DayTimeline
                                    className={cn('min-h-[12rem] flex-1', !ready && 'pointer-events-none opacity-60')}
                                    date={shownDay}
                                    now={timeline?.now}
                                    stepMinutes={data.professional.slotMinutes}
                                    label="Franjas, reservas y horarios libres del día"
                                    bands={(timeline?.windows ?? []).map((window) => ({
                                        key: window.id ?? window.starts_at,
                                        starts_at: window.starts_at,
                                        ends_at: window.ends_at,
                                    }))}
                                    blocks={[
                                        ...(timeline?.appointments ?? []).map((appointment) => ({
                                            key: appointment.id,
                                            starts_at: appointment.starts_at,
                                            ends_at: appointment.ends_at,
                                            title: appointment.patient?.name ?? 'Paciente',
                                            subtitle: appointment.specialty?.name,
                                        })),
                                        ...surgeries.map((surgery) => ({
                                            key: `surgery-${surgery.id}`,
                                            starts_at: surgery.starts_at,
                                            ends_at: surgery.ends_at,
                                            title: 'Cirugía',
                                            subtitle: surgery.patient?.name,
                                            tone: 'surgery' as const,
                                        })),
                                    ]}
                                    freeSlots={freeSlots}
                                    offLabel={(data.offDays ?? []).includes(shownDay) ? 'No atiende' : undefined}
                                    onFreeSelect={pick}
                                />
                            </Agenda>
                        ) : (
                            <div className="border-rule bg-paper min-h-[12rem] flex-1 rounded-lg border" aria-hidden />
                        )}
                    </div>
                )}
            </ConfirmDialog>
            {data && picked ? (
                <BookingConfirmDialog
                    professional={data.professional}
                    startsAt={picked.starts_at}
                    endsAt={picked.ends_at}
                    patient={patient ?? null}
                    overbook={picked.overbook}
                    onDismiss={() => setPicked(null)}
                    onBooked={onDismiss}
                />
            ) : null}
        </>
    );
}
