import { useAppointmentActionFlags, useCancelAppointment } from '@/Components/Appointments/AppointmentDetailDialog';
import {
    AppointmentStatusBadge,
    AttendanceControls,
    useAppointmentAttendance,
    useCanMarkAttendance,
} from '@/Components/Appointments/AppointmentStatus';
import RescheduleAppointmentModal from '@/Components/Appointments/RescheduleAppointmentModal';
import PatientInfoModal from '@/Components/Patients/PatientInfoModal';
import DataTable, { TableRowActions, type RowAction } from '@/Components/Surfaces/DataTable';
import { appointmentStarted } from '@/lib/appointment-status';
import { dayHeading, shortDateLabel, wallTime } from '@/lib/datetime';
import { canSeeAppointmentPatient, canSeeAppointmentProfessional } from '@/lib/roles';
import type { AppointmentRecord, SharedData } from '@/types';
import { usePage } from '@inertiajs/react';
import { CalendarClock, IdCard, X } from 'lucide-react';
import { useState } from 'react';

type Props = {
    appointments: AppointmentRecord[];
    /** «Ver»: the turno detail. */
    onOpen: (id: number) => void;
};

/** Turnos lists (buscador, historial) as a table (d71): Ver = detalle del turno, Acciones = what the viewer may do. */
export default function AppointmentTable({ appointments, onOpen }: Props) {
    const roles = usePage<SharedData>().props.auth.user?.roles ?? [];
    const showProfessional = canSeeAppointmentProfessional(roles);
    const showPatient = canSeeAppointmentPatient(roles);

    return (
        <DataTable
            label="Turnos"
            rows={appointments}
            rowKey={(appointment) => appointment.id}
            /* Phones (d80): cards grouped by day, start time on the left, who as the title. */
            cardGroup={(appointment) => dayHeading(appointment.starts_at)}
            columns={[
                {
                    key: 'date',
                    header: 'Fecha',
                    primary: true,
                    fit: true,
                    card: { role: 'hidden' },
                    cell: (appointment) => shortDateLabel(appointment.starts_at),
                },
                {
                    key: 'time',
                    header: 'Hora',
                    mono: true,
                    fit: true,
                    card: { role: 'lead', render: (appointment) => wallTime(appointment.starts_at) },
                    cell: (appointment) => `${wallTime(appointment.starts_at)} — ${wallTime(appointment.ends_at)}`,
                },
                ...(showPatient
                    ? [
                          {
                              key: 'patient',
                              header: 'Paciente',
                              card: { role: 'title' as const },
                              cell: (appointment: AppointmentRecord) => appointment.patient?.name,
                          },
                      ]
                    : []),
                ...(showProfessional
                    ? [
                          {
                              key: 'professional',
                              header: 'Profesional',
                              /* Without the patient column (patient's own turnos) the professional is the title. */
                              card: showPatient ? undefined : { role: 'title' as const },
                              cell: (appointment: AppointmentRecord) => appointment.professional?.display_name,
                          },
                      ]
                    : []),
                { key: 'specialty', header: 'Especialidad', cell: (appointment) => appointment.specialty?.name },
                {
                    key: 'status',
                    header: 'Estado',
                    fit: true,
                    card: { role: 'status' },
                    cell: (appointment) => <AppointmentStatusBadge status={appointment.status} />,
                },
                {
                    key: 'actions',
                    header: 'Acciones',
                    fit: true,
                    cell: (appointment) => <AppointmentRowActions appointment={appointment} onOpen={onOpen} />,
                },
            ]}
        />
    );
}

function AppointmentRowActions({ appointment, onOpen }: { appointment: AppointmentRecord; onOpen: (id: number) => void }) {
    const { canViewPatient, canCancel, canReschedule } = useAppointmentActionFlags(appointment);
    const canMarkAttendance = useCanMarkAttendance() && appointmentStarted(appointment.starts_at);
    const { cancel, dialog } = useCancelAppointment(appointment);
    const [rescheduling, setRescheduling] = useState(false);
    const [viewingPatient, setViewingPatient] = useState(false);
    const actions: RowAction[] = [
        ...(canViewPatient ? [{ key: 'patient', label: 'Ver paciente', icon: IdCard, onSelect: () => setViewingPatient(true) }] : []),
        ...(canReschedule ? [{ key: 'reschedule', label: 'Reprogramar', icon: CalendarClock, onSelect: () => setRescheduling(true) }] : []),
        ...(canCancel ? [{ key: 'cancel', label: 'Cancelar turno', icon: X, danger: true, onSelect: () => void cancel() }] : []),
    ];

    return (
        <>
            <TableRowActions
                name={`Turno del ${shortDateLabel(appointment.starts_at)} a las ${wallTime(appointment.starts_at)}`}
                view={{ onClick: () => onOpen(appointment.id) }}
                actions={actions}
                extra={canMarkAttendance ? () => <AppointmentAttendance appointment={appointment} /> : undefined}
            />
            {rescheduling ? <RescheduleAppointmentModal appointment={appointment} onDismiss={() => setRescheduling(false)} /> : null}
            {viewingPatient ? <PatientInfoModal patientId={appointment.patient_id} onDismiss={() => setViewingPatient(false)} /> : null}
            {dialog}
        </>
    );
}

/** Atendido / Ausente inside «Acciones» (d50), same controls as the detail footer. */
function AppointmentAttendance({ appointment }: { appointment: AppointmentRecord }) {
    const { attendance, saving, mark } = useAppointmentAttendance(appointment);

    return <AttendanceControls started attendance={attendance} saving={saving} onMark={mark} />;
}
