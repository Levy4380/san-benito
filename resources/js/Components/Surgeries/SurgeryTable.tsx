import { AttendanceControls, useAttendance } from '@/Components/Appointments/AppointmentStatus';
import PatientInfoModal from '@/Components/Patients/PatientInfoModal';
import DataTable, { TableRowActions, type RowAction } from '@/Components/Surfaces/DataTable';
import { SurgeryStatusBadge, useSurgeryActionFlags, type SurgeryActionOverrides } from '@/Components/Surgeries/SurgeryDetailDialog';
import { hasPermission, Permission } from '@/lib/permissions';
import { canSeeAppointmentPatient, canSeeAppointmentProfessional } from '@/lib/roles';
import { surgeryRange, surgeryShortDate } from '@/lib/surgery';
import type { SharedData, SurgeryRecord, SurgerySection } from '@/types';
import { router, usePage } from '@inertiajs/react';
import { CalendarClock, CalendarPlus, CheckCheck, IdCard, Send } from 'lucide-react';
import { useState } from 'react';

type Props = SurgeryActionOverrides & {
    surgeries: SurgeryRecord[];
    section: SurgerySection;
    basePath: string;
    /** «Ver»: the surgery detail. */
    onOpen: (id: number) => void;
    /** Staff: «Aprobar» asks for confirmation in the page. */
    onApprove?: (surgery: SurgeryRecord) => void;
    /** Approved section: «Programadas» band before the first scheduled one. */
    grouped?: boolean;
};

/** Every surgery list (sections and buscador) as a table (d71): Ver = detalle, Acciones = what the viewer may do. */
export default function SurgeryTable({ surgeries, section, basePath, onOpen, onApprove, grouped = false, ...overrides }: Props) {
    const user = usePage<SharedData>().props.auth.user;
    const showProfessional = canSeeAppointmentProfessional(user?.roles ?? []);
    /* A patient (d83) sees only their own cirugías: no Paciente / DNI, the doctor is the main column. */
    const showPatient = canSeeAppointmentPatient(user?.roles ?? []);
    const canViewPatient =
        hasPermission(user?.permissions, Permission.PatientsCatalogView) || hasPermission(user?.permissions, Permission.OwnPatientsView);
    const [patientId, setPatientId] = useState<number | null>(null);

    return (
        <>
            <DataTable
                label="Cirugías"
                rows={surgeries}
                rowKey={(surgery) => surgery.id}
                groupLabel={grouped ? (surgery) => (surgery.opens_scheduled_group ? 'Programadas' : null) : undefined}
                columns={[
                    ...(showPatient
                        ? [
                              { key: 'patient', header: 'Paciente', primary: true, cell: (surgery: SurgeryRecord) => surgery.patient?.name },
                              {
                                  key: 'dni',
                                  header: 'DNI',
                                  mono: true,
                                  fit: true,
                                  card: { prefix: 'DNI' },
                                  cell: (surgery: SurgeryRecord) => surgery.patient?.dni,
                              },
                          ]
                        : []),
                    {
                        key: 'date',
                        header: 'Fecha',
                        fit: true,
                        card: { line: 1 },
                        cell: (surgery) =>
                            surgery.starts_at && surgery.ends_at ? (
                                <>
                                    {surgeryShortDate(surgery.starts_at.slice(0, 10))} ·{' '}
                                    <span className="font-mono">{surgeryRange(surgery.starts_at, surgery.ends_at)}</span>
                                </>
                            ) : (
                                <span className="text-ink-2">Sin horario</span>
                            ),
                    },
                    ...(showProfessional
                        ? [
                              {
                                  key: 'professional',
                                  header: showPatient ? 'Solicita' : 'Profesional',
                                  primary: !showPatient,
                                  card: showPatient ? { line: 2 as const, prefix: 'Solicita' } : undefined,
                                  cell: (surgery: SurgeryRecord) => surgery.professional?.display_name,
                              },
                          ]
                        : []),
                    { key: 'insurance', header: 'Obra social', card: { line: 2 }, cell: (surgery) => surgery.health_insurance?.name ?? 'Particular' },
                    {
                        key: 'status',
                        header: 'Estado',
                        fit: true,
                        card: { role: 'status' },
                        cell: (surgery) => <SurgeryStatusBadge surgery={surgery} />,
                    },
                    {
                        key: 'actions',
                        header: 'Acciones',
                        fit: true,
                        cell: (surgery) => (
                            <SurgeryRowActions
                                surgery={surgery}
                                section={section}
                                basePath={basePath}
                                onOpen={onOpen}
                                onApprove={onApprove}
                                onViewPatient={canViewPatient ? setPatientId : undefined}
                                overrides={overrides}
                            />
                        ),
                    },
                ]}
            />
            {patientId !== null ? <PatientInfoModal patientId={patientId} onDismiss={() => setPatientId(null)} /> : null}
        </>
    );
}

function SurgeryRowActions({
    surgery,
    section,
    basePath,
    onOpen,
    onApprove,
    onViewPatient,
    overrides,
}: {
    surgery: SurgeryRecord;
    section: SurgerySection;
    basePath: string;
    onOpen: (id: number) => void;
    onApprove?: (surgery: SurgeryRecord) => void;
    onViewPatient?: (id: number) => void;
    overrides: SurgeryActionOverrides;
}) {
    const flags = useSurgeryActionFlags(surgery, overrides);
    const program = () => router.visit(`${basePath}/${surgery.id}/programar?from=${section}`);
    const actions: RowAction[] = [
        ...(onViewPatient ? [{ key: 'patient', label: 'Ver paciente', icon: IdCard, onSelect: () => onViewPatient(surgery.patient_id) }] : []),
        ...(flags.showMarkRequested
            ? [
                  {
                      key: 'request',
                      label: 'Marcar como solicitada',
                      icon: Send,
                      onSelect: () => router.post(`${basePath}/${surgery.id}/solicitar`, {}, { preserveState: false }),
                  },
              ]
            : []),
        ...(flags.showApprove && onApprove ? [{ key: 'approve', label: 'Aprobar', icon: CheckCheck, onSelect: () => onApprove(surgery) }] : []),
        ...(flags.showSchedule ? [{ key: 'schedule', label: 'Programar', icon: CalendarPlus, onSelect: program }] : []),
        ...(flags.showReschedule ? [{ key: 'reschedule', label: 'Reprogramar', icon: CalendarClock, onSelect: program }] : []),
    ];

    return (
        <TableRowActions
            name={surgery.patient?.name ?? surgery.professional?.display_name ?? 'Cirugía'}
            view={{ onClick: () => onOpen(surgery.id) }}
            actions={actions}
            extra={flags.showAttendance ? () => <SurgeryAttendance surgery={surgery} /> : undefined}
        />
    );
}

/** Atendida / Ausente inside «Acciones» (d52), same controls as the detail footer. */
function SurgeryAttendance({ surgery }: { surgery: SurgeryRecord }) {
    const { attendance, saving, mark } = useAttendance(`/surgeries/${surgery.id}/attendance`, surgery.attendance);

    return <AttendanceControls started attendance={attendance} saving={saving} onMark={mark} attendedLabel="Atendida" />;
}
