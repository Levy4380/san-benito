import AgendaDialog from '@/Components/Admin/AgendaDialog';
import { useMonthTones } from '@/Components/Admin/useMonthTones';
import AppointmentDetailDialog from '@/Components/Appointments/AppointmentDetailDialog';
import DayTimeline from '@/Components/Calendar/DayTimeline';
import { getJson } from '@/lib/json';
import type { AppointmentRecord } from '@/types';
import { useEffect, useState } from 'react';

type AgendaPayload = {
    selectedDate: string;
    bookingTones: Record<string, 'empty' | 'has'>;
    timeline: {
        appointments: AppointmentRecord[];
        now: string;
    };
};

type Props = {
    patientId: number;
    name: string;
    onDismiss: () => void;
};

export default function PatientAgendaModal({ patientId, name, onDismiss }: Props) {
    const [date, setDate] = useState<string | null>(null);
    const [data, setData] = useState<AgendaPayload | null>(null);
    const { month, tones, syncToDay, changeMonth } = useMonthTones(`/patients/${patientId}/agenda`, data?.bookingTones);
    const [failed, setFailed] = useState(false);
    const [openAppointmentId, setOpenAppointmentId] = useState<number | null>(null);
    const [version, setVersion] = useState(0);
    const reload = () => setVersion((current) => current + 1);

    useEffect(() => {
        const controller = new AbortController();
        const query = date ? `?date=${date}` : '';
        setFailed(false);

        getJson<AgendaPayload>(`/patients/${patientId}/agenda${query}`, controller.signal)
            .then((payload) => {
                setData(payload);
                syncToDay(payload.selectedDate);
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setFailed(true);
                }
            });

        return () => controller.abort();
    }, [patientId, date, version, syncToDay]);

    const selectedDate = data?.selectedDate ?? null;
    const openAppointment = data?.timeline.appointments.find((appointment) => appointment.id === openAppointmentId) ?? null;

    return (
        <>
            <AgendaDialog
                title={`Agenda de ${name}`}
                onDismiss={onDismiss}
                failed={failed}
                month={month}
                selected={selectedDate}
                tones={tones}
                today={data?.timeline.now}
                legend={[
                    { tone: 'empty', label: 'Sin turnos' },
                    { tone: 'has', label: 'Con turnos' },
                ]}
                onSelect={setDate}
                onMonthChange={changeMonth}
                timeline={
                    data && selectedDate ? (
                        <DayTimeline
                            className="min-h-[12rem] flex-1"
                            date={selectedDate}
                            now={data.timeline.now}
                            stepMinutes={20}
                            bands={[]}
                            blocks={data.timeline.appointments.map((appointment) => ({
                                key: appointment.id,
                                starts_at: appointment.starts_at,
                                ends_at: appointment.ends_at,
                                title: appointment.professional?.display_name ?? 'Profesional',
                                subtitle: appointment.specialty?.name,
                            }))}
                            onBlockSelect={(key) => setOpenAppointmentId(Number(key))}
                        />
                    ) : null
                }
            />
            {openAppointment ? (
                <AppointmentDetailDialog appointment={openAppointment} onDismiss={() => setOpenAppointmentId(null)} onChanged={reload} />
            ) : null}
        </>
    );
}
