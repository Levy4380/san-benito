import CreatePatientAccountDialog from '@/Components/Admin/CreatePatientAccountDialog';
import EditPersonDataDialog from '@/Components/Admin/EditPersonDataDialog';
import PendingInvitation from '@/Components/Admin/PendingInvitation';
import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import PatientProfileFields from '@/Components/Patients/PatientProfileFields';
import Empty from '@/Components/Surfaces/Empty';
import Hint from '@/Components/Surfaces/Hint';
import { getJson } from '@/lib/json';
import type { HealthInsurance, PatientRecord } from '@/types';
import { Pencil, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';

/** `GET /patients/{patient}`: staff (`patients.catalog.view`) también recibe el catálogo de obras sociales para editarla. */
type ProfilePayload = {
    patient: PatientRecord;
    healthInsuranceId?: number | null;
    healthInsurances?: HealthInsurance[];
    /** d87: what the viewer may change in this ficha. */
    canEditBasic?: boolean;
    canEditSensitive?: boolean;
    /** d88: staff may resend the invitation while the account has no password. */
    canInvite?: boolean;
    /** d89: the ficha has no account yet and staff may create it. */
    canCreateAccount?: boolean;
};

type Props = {
    patientId: number;
    onDismiss: () => void;
};

/**
 * Ficha del paciente (d71): read-only fields; «Editar» in the header (d87) opens the data editor with the groups the
 * viewer may change (basic / sensitive) and «Guardar». No «Ver agenda» here: it lives in the table's Acciones.
 */
export default function PatientInfoModal({ patientId, onDismiss }: Props) {
    const [profile, setProfile] = useState<ProfilePayload | null>(null);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [editing, setEditing] = useState(false);
    const [creatingAccount, setCreatingAccount] = useState(false);
    const [reload, setReload] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setFailed(false);

        getJson<ProfilePayload>(`/patients/${patientId}`, controller.signal)
            .then((payload) => {
                setProfile(payload);
                setLoading(false);
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setFailed(true);
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [patientId, reload]);

    const patient = profile?.patient;
    const editable = profile && (profile.canEditBasic || profile.canEditSensitive) ? profile : null;

    return (
        <>
            <ConfirmDialog
                title={patient?.name ?? 'Paciente'}
                onDismiss={onDismiss}
                kind="info"
                headerAction={
                    editable ? (
                        <Btn type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
                            <Pencil className="size-[1rem] shrink-0" aria-hidden strokeWidth={2} />
                            Editar
                        </Btn>
                    ) : undefined
                }
            >
                {failed ? (
                    <Empty>No se pudo cargar la ficha.</Empty>
                ) : loading && !patient ? (
                    <Hint>Cargando…</Hint>
                ) : patient ? (
                    <>
                        {profile?.canInvite && patient.user?.invitation_pending ? (
                            <PendingInvitation endpoint={`/patients/${patient.id}/invitation`} email={patient.user.email} />
                        ) : null}
                        {profile?.canCreateAccount && !patient.user ? (
                            <div className="border-rule bg-paper-2 mb-[var(--space-sm)] grid gap-[var(--space-xs)] rounded-lg border p-[var(--space-sm)]">
                                <Hint>Sin cuenta: tiene ficha, turnos y agenda, pero no puede ingresar al portal.</Hint>
                                <div>
                                    <Btn type="button" size="sm" variant="outline" onClick={() => setCreatingAccount(true)}>
                                        <UserPlus className="size-[1rem] shrink-0" aria-hidden strokeWidth={2} />
                                        Crear cuenta
                                    </Btn>
                                </div>
                            </div>
                        ) : null}
                        <PatientProfileFields patient={patient} className="max-h-[min(60dvh,calc(100dvh-10rem))] overflow-y-auto" />
                    </>
                ) : null}
            </ConfirmDialog>
            {creatingAccount && patient ? (
                <CreatePatientAccountDialog
                    patientId={patient.id}
                    name={patient.name}
                    email={patient.email}
                    onDismiss={() => setCreatingAccount(false)}
                    onSaved={() => setReload((value) => value + 1)}
                />
            ) : null}
            {editing && editable ? (
                <EditPersonDataDialog
                    title="Editar datos"
                    name={editable.patient.name}
                    endpoint={`/patients/${editable.patient.id}/data`}
                    canEditBasic={Boolean(editable.canEditBasic)}
                    canEditSensitive={Boolean(editable.canEditSensitive)}
                    initial={{
                        name: editable.patient.name,
                        dni: editable.patient.dni,
                        birth_date: (editable.patient.birth_date ?? '').slice(0, 10),
                        address: editable.patient.address ?? '',
                        phone: editable.patient.phone ?? '',
                        email: editable.patient.email ?? '',
                        health_insurance_id: editable.healthInsuranceId ? String(editable.healthInsuranceId) : '',
                        affiliate_number: editable.patient.affiliate_number ?? '',
                    }}
                    fields={[
                        { key: 'name', label: 'Nombre/s y apellido/s', group: 'basic', required: true },
                        { key: 'dni', label: 'DNI', group: 'sensitive', required: true, mono: true },
                        {
                            key: 'birth_date',
                            label: 'Fecha de nacimiento',
                            group: 'basic',
                            type: 'date',
                            required: true,
                            display: birthDateText(editable.patient.birth_date),
                        },
                        { key: 'address', label: 'Domicilio', group: 'basic', required: true },
                        { key: 'phone', label: 'Teléfono', group: 'basic', type: 'tel', mono: true },
                        {
                            key: 'email',
                            label: editable.patient.user ? 'Correo' : 'Correo (opcional)',
                            group: 'basic',
                            type: 'email',
                            required: editable.patient.user !== null,
                        },
                        {
                            key: 'health_insurance_id',
                            label: 'Obra social',
                            group: 'basic',
                            options: [
                                { value: '', label: 'Particular' },
                                ...(editable.healthInsurances ?? []).map((item) => ({ value: String(item.id), label: item.name })),
                            ],
                        },
                        {
                            key: 'affiliate_number',
                            label: 'N.º de afiliado / credencial',
                            group: 'basic',
                            required: true,
                            mono: true,
                            when: (data) => data.health_insurance_id !== '',
                        },
                    ]}
                    onDismiss={() => setEditing(false)}
                    onSaved={() => setReload((value) => value + 1)}
                />
            ) : null}
        </>
    );
}

function birthDateText(value: string | null | undefined): string | null {
    const match = value ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null;

    return match ? `${match[3]}/${match[2]}/${match[1]}` : null;
}
