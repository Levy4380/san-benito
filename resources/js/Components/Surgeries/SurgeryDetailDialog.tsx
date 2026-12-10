import { APPOINTMENT_BADGE_STYLE, AttendanceControls, ClearAttendanceBtn, useAttendance } from '@/Components/Appointments/AppointmentStatus';
import { DetailBlock, DetailBlocks, type DetailRow } from '@/Components/Common/DetailList';
import StatusBadge, { type StatusTone } from '@/Components/Common/StatusBadge';
import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import { appointmentStarted, appointmentStatus } from '@/lib/appointment-status';
import { formatDateLabel } from '@/lib/datetime';
import { hasPermission, Permission } from '@/lib/permissions';
import { canSeeAppointmentPatient, canSeeAppointmentProfessional } from '@/lib/roles';
import { SURGERY_ATTENDANCE_LABEL, SURGERY_STATUS_LABEL, surgeryRange } from '@/lib/surgery';
import type { SharedData, SurgeryRecord, SurgerySection } from '@/types';
import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';

type Props = {
    surgery: SurgeryRecord;
    section: SurgerySection;
    onDismiss: () => void;
    onApprove?: (surgery: SurgeryRecord) => void;
    basePath?: string;
    canMarkRequested?: boolean;
    canApprove?: boolean;
    canSchedule?: boolean;
};

/**
 * Workflow status; on a scheduled surgery the attendance mark (Atendida / Ausente) wins, and an unmarked
 * one shows «Pasada» from `starts_at` + 24 h (same rule as appointments, D7 / d52).
 */
export function SurgeryStatusBadge({
    surgery,
    className,
}: {
    surgery: Pick<SurgeryRecord, 'status' | 'starts_at' | 'attendance'>;
    className?: string;
}) {
    const { status } = surgery;
    const shown = status === 'scheduled' && surgery.starts_at ? appointmentStatus(surgery.starts_at, surgery.attendance) : null;

    if (shown && shown !== 'scheduled') {
        return (
            <StatusBadge tone={APPOINTMENT_BADGE_STYLE[shown]} status={shown} className={className}>
                {SURGERY_ATTENDANCE_LABEL[shown]}
            </StatusBadge>
        );
    }

    return (
        <StatusBadge tone={badgeStyle(status)} status={status} className={className}>
            {SURGERY_STATUS_LABEL[status]}
        </StatusBadge>
    );
}

export type SurgeryActionOverrides = Pick<Props, 'canMarkRequested' | 'canApprove' | 'canSchedule'>;

/**
 * What the viewer may do with a surgery (detail footer and the table's «Acciones», d71): one place for the rules.
 * Overrides: the professional's portal passes its own `own.*` capabilities.
 */
export function useSurgeryActionFlags(surgery: SurgeryRecord, { canMarkRequested, canApprove, canSchedule }: SurgeryActionOverrides = {}) {
    const permissions = usePage<SharedData>().props.auth.user?.permissions;
    const allowMarkRequested = canMarkRequested ?? hasPermission(permissions, Permission.SurgeriesRequest);
    const allowApprove = canApprove ?? hasPermission(permissions, Permission.SurgeriesApprove);
    const allowSchedule = canSchedule ?? hasPermission(permissions, Permission.SurgeriesSchedule);
    /** d52: staff (`surgeries.attendance`) or the requesting professional (`own.surgeries.attendance`; server checks ownership). */
    const allowAttendance =
        hasPermission(permissions, Permission.SurgeriesAttendance) || hasPermission(permissions, Permission.OwnSurgeriesAttendance);
    const started = surgery.status === 'scheduled' && surgery.starts_at !== null && appointmentStarted(surgery.starts_at);

    return {
        showMarkRequested: allowMarkRequested && surgery.status === 'pending',
        showApprove: allowApprove && surgery.status === 'requested',
        showSchedule: allowSchedule && surgery.status === 'to_schedule',
        /** d51: a scheduled surgery that has not started can be moved (same screen and rules as Programar). */
        showReschedule: allowSchedule && surgery.status === 'scheduled' && surgery.starts_at !== null && !appointmentStarted(surgery.starts_at),
        showAttendance: allowAttendance && started,
        started,
    };
}

export default function SurgeryDetailDialog({
    surgery,
    section,
    onDismiss,
    onApprove,
    basePath = '/admin/cirugias',
    canMarkRequested,
    canApprove,
    canSchedule,
}: Props) {
    const { auth } = usePage<SharedData>().props;
    const { showMarkRequested, showApprove, showSchedule, showReschedule, showAttendance, started } = useSurgeryActionFlags(surgery, {
        canMarkRequested,
        canApprove,
        canSchedule,
    });
    const {
        attendance: surgeryAttendance,
        saving: attendanceSaving,
        mark: markAttendance,
    } = useAttendance(`/surgeries/${surgery.id}/attendance`, surgery.attendance);
    const [saving, setSaving] = useState(false);
    const patient = surgery.patient;
    const professional = surgery.professional;
    const showProfessional = canSeeAppointmentProfessional(auth.user?.roles ?? []);
    /* The patient (d83) is looking at their own cirugía: no «Paciente» block. */
    const showPatient = canSeeAppointmentPatient(auth.user?.roles ?? []);
    const scheduled = surgery.starts_at && surgery.ends_at ? { starts: surgery.starts_at, ends: surgery.ends_at } : null;

    return (
        <ConfirmDialog title="Detalle de la cirugía" onDismiss={onDismiss} kind="info">
            <DetailBlocks>
                <DetailBlock
                    title="Cirugía"
                    rows={[
                        ['Fecha', scheduled ? formatDateLabel(scheduled.starts.slice(0, 10)) : 'Sin horario'],
                        ...(scheduled
                            ? ([
                                  [
                                      'Horario',
                                      <span key="time" className="font-mono">
                                          {surgeryRange(scheduled.starts, scheduled.ends)}
                                      </span>,
                                  ],
                              ] as DetailRow[])
                            : []),
                        ...(surgery.process ? ([['Proceso', surgery.process]] as DetailRow[]) : []),
                        ['Obra social', surgery.health_insurance?.name ?? 'Particular'],
                        [
                            'Estado',
                            <span key="status" className="inline-flex flex-wrap items-center gap-[0.4rem]">
                                <SurgeryStatusBadge surgery={surgery} />
                                {showAttendance ? (
                                    <ClearAttendanceBtn attendance={surgeryAttendance} saving={attendanceSaving} onMark={markAttendance} />
                                ) : null}
                            </span>,
                        ],
                    ]}
                />
                {showPatient ? (
                    <DetailBlock
                        title="Paciente"
                        rows={[
                            ['Nombre', patient?.name ?? ''],
                            ['DNI', patient?.dni ?? ''],
                            ['Correo', patient?.email || '—'],
                        ]}
                    />
                ) : null}
                {showProfessional ? (
                    <DetailBlock
                        title="Profesional"
                        rows={[
                            ['Nombre', professional?.display_name ?? ''],
                            ['Especialidades', professional?.specialties?.map((specialty) => specialty.name).join(', ') || '—'],
                        ]}
                    />
                ) : null}
                {surgery.codes && surgery.codes.length > 0 ? <DetailBlock title="Códigos" rows={[['Códigos', surgery.codes.join(', ')]]} /> : null}
                {surgery.note ? (
                    <DetailBlock title="Notas">
                        <p className="text-ink-2 m-0 whitespace-pre-wrap">{surgery.note}</p>
                    </DetailBlock>
                ) : null}
            </DetailBlocks>
            <DialogActions>
                {showAttendance ? (
                    <AttendanceControls
                        started={started}
                        attendance={surgeryAttendance}
                        saving={attendanceSaving}
                        onMark={markAttendance}
                        attendedLabel="Atendida"
                    />
                ) : null}
                {showMarkRequested ? (
                    <Btn
                        type="button"
                        disabled={saving}
                        aria-busy={saving}
                        onClick={() =>
                            router.post(
                                `${basePath}/${surgery.id}/solicitar`,
                                {},
                                { preserveState: false, onStart: () => setSaving(true), onFinish: () => setSaving(false) },
                            )
                        }
                    >
                        {saving ? 'Guardando…' : 'Marcar como solicitada'}
                    </Btn>
                ) : null}
                {showApprove && onApprove ? (
                    <Btn type="button" onClick={() => onApprove(surgery)}>
                        Aprobar
                    </Btn>
                ) : null}
                {showSchedule ? (
                    <Btn type="button" onClick={() => router.visit(`${basePath}/${surgery.id}/programar?from=${section}`)}>
                        Programar
                    </Btn>
                ) : null}
                {showReschedule ? (
                    <Btn type="button" onClick={() => router.visit(`${basePath}/${surgery.id}/programar?from=${section}`)}>
                        Reprogramar
                    </Btn>
                ) : null}
            </DialogActions>
        </ConfirmDialog>
    );
}

function badgeStyle(status: SurgeryRecord['status']): StatusTone {
    if (status === 'pending') {
        return { background: 'var(--color-status-pending)', color: 'var(--color-status-pending-ink)' };
    }

    if (status === 'requested') {
        return { background: 'var(--color-status-requested)', color: 'var(--color-status-requested-ink)' };
    }

    if (status === 'to_schedule') {
        return { background: 'var(--color-status-scheduled)', color: 'var(--color-status-scheduled-ink)' };
    }

    return { background: 'var(--color-status-attended)', color: 'var(--color-status-attended-ink)' };
}
