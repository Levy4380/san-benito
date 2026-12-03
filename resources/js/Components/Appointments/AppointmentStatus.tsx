import StatusBadge, { type StatusTone } from '@/Components/Common/StatusBadge';
import { Btn } from '@/Components/Form/Btn';
import { APPOINTMENT_STATUS_LABEL, appointmentStatus } from '@/lib/appointment-status';
import { hasPermission, Permission } from '@/lib/permissions';
import type { AppointmentAttendance, AppointmentRecord, AppointmentStatusName, SharedData } from '@/types';
import { router, usePage } from '@inertiajs/react';
import { Check, RotateCcw, UserX } from 'lucide-react';
import { useState } from 'react';

/** Shared with the surgery badge for Pasada / Atendida / Ausente (d52). */
export const APPOINTMENT_BADGE_STYLE: Record<AppointmentStatusName, StatusTone> = {
    scheduled: { background: 'var(--color-status-scheduled)', color: 'var(--color-status-scheduled-ink)' },
    past: { background: 'var(--color-status-past)', color: 'var(--color-status-past-ink)' },
    attended: { background: 'var(--color-status-attended)', color: 'var(--color-status-attended-ink)' },
    absent: { background: 'var(--color-status-absent)', color: 'var(--color-status-absent-ink)' },
};

export function AppointmentStatusBadge({ status, className }: { status: AppointmentStatusName; className?: string }) {
    return (
        <StatusBadge tone={APPOINTMENT_BADGE_STYLE[status]} status={status} className={className}>
            {APPOINTMENT_STATUS_LABEL[status]}
        </StatusBadge>
    );
}

/** Staff (`appointments.attendance`) or the professional of the agenda (`own.appointments.attendance`; server checks ownership). */
export function useCanMarkAttendance(): boolean {
    const permissions = usePage<SharedData>().props.auth.user?.permissions;

    return (
        hasPermission(permissions, Permission.AppointmentsAttendance) ||
        hasPermission(permissions, Permission.OwnAppointmentsAttendance)
    );
}

/**
 * Local attendance state for a dialog: starts from the server value and follows the PATCH
 * (pages fed by JSON — agenda modals — don't reload their data after `back()`).
 */
/**
 * PATCH `{url}` with `{ attendance }` (appointments d50, surgeries d52): pending flag, double-submit guard,
 * and the last saved value kept locally so the dialog updates without a page reload.
 */
export function useAttendance(url: string, initial: AppointmentAttendance | null, onChanged?: () => void) {
    const [local, setLocal] = useState<{ attendance: AppointmentAttendance | null } | null>(null);
    const [saving, setSaving] = useState(false);
    const attendance = local ? local.attendance : initial;

    const mark = (next: AppointmentAttendance | null) => {
        if (saving) {
            return;
        }
        router.patch(
            url,
            { attendance: next },
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => {
                    setLocal({ attendance: next });
                    onChanged?.();
                },
            },
        );
    };

    return { attendance, saving, mark };
}

export function useAppointmentAttendance(appointment: AppointmentRecord, onChanged?: () => void) {
    const { attendance, saving, mark } = useAttendance(`/appointments/${appointment.id}/attendance`, appointment.attendance, onChanged);
    const status = attendance === appointment.attendance ? appointment.status : appointmentStatus(appointment.starts_at, attendance);

    return { attendance, status, saving, mark };
}

type MarkProps = {
    attendance: AppointmentAttendance | null;
    saving: boolean;
    onMark: (next: AppointmentAttendance | null) => void;
};

type ControlsProps = MarkProps & {
    /** Hidden until the appointment / surgery started. */
    started: boolean;
    /** «Atendido» for appointments, «Atendida» for surgeries (d52). */
    attendedLabel?: string;
};

/** Atendido / Ausente, as footer actions of «Detalle del turno» and «Detalle de la cirugía». */
const OK_TONE =
    'border-ok/35 bg-ok-faint text-ok hover:border-ok hover:bg-ok-soft hover:text-ok disabled:hover:border-ok/35 disabled:hover:bg-ok-faint disabled:hover:text-ok';
const DANGER_TONE =
    'border-danger/35 bg-danger-faint text-danger hover:border-danger hover:bg-danger-soft hover:text-danger disabled:hover:border-danger/35 disabled:hover:bg-danger-faint disabled:hover:text-danger';

export function AttendanceControls({ started, attendance, saving, onMark, attendedLabel = 'Atendido' }: ControlsProps) {
    if (!started) {
        return null;
    }

    return (
        <>
            <Btn
                type="button"
                variant={attendance === 'attended' ? 'primary' : 'outline'}
                aria-pressed={attendance === 'attended'}
                disabled={saving || attendance === 'attended'}
                className={attendance === 'attended' ? undefined : OK_TONE}
                onClick={() => onMark('attended')}
            >
                <Check className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                {attendedLabel}
            </Btn>
            <Btn
                type="button"
                variant={attendance === 'absent' ? 'primary' : 'outline'}
                aria-pressed={attendance === 'absent'}
                disabled={saving || attendance === 'absent'}
                className={attendance === 'absent' ? undefined : DANGER_TONE}
                onClick={() => onMark('absent')}
            >
                <UserX className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                Ausente
            </Btn>
        </>
    );
}

/** Small «Quitar marca» shown next to the status badge while there is an explicit mark. */
export function ClearAttendanceBtn({ attendance, saving, onMark }: MarkProps) {
    if (!attendance) {
        return null;
    }

    return (
        <Btn type="button" size="xs" variant="outline" disabled={saving} onClick={() => onMark(null)}>
            <RotateCcw className="size-3 shrink-0" aria-hidden strokeWidth={2} />
            Quitar marca
        </Btn>
    );
}
