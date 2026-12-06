import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import NativeSelect from '@/Components/Form/NativeSelect';
import TextInput from '@/Components/Form/TextInput';
import PatientProfileFields from '@/Components/Patients/PatientProfileFields';
import Empty from '@/Components/Surfaces/Empty';
import Hint from '@/Components/Surfaces/Hint';
import { getJson } from '@/lib/json';
import type { HealthInsurance, PatientRecord } from '@/types';
import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import { useEffect, useState } from 'react';

/** `GET /patients/{patient}`: staff (`patients.catalog.view`) también recibe el catálogo de obras sociales para editarla. */
type ProfilePayload = {
    patient: PatientRecord;
    healthInsuranceId?: number | null;
    healthInsurances?: HealthInsurance[];
};

type EditableProfile = Required<ProfilePayload>;

type Props = {
    patientId: number;
    onDismiss: () => void;
};

/**
 * Ficha del paciente (d71): read-only fields; what staff may change has an «Editar» next to it (same pattern as the
 * professional's ficha) that opens its own dialog with «Guardar». No «Ver agenda» here: it lives in the table's Acciones.
 */
export default function PatientInfoModal({ patientId, onDismiss }: Props) {
    const [profile, setProfile] = useState<ProfilePayload | null>(null);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [editing, setEditing] = useState(false);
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
    const editable = profile && isEditable(profile) ? profile : null;

    return (
        <>
            <ConfirmDialog title={patient?.name ?? 'Paciente'} message="Datos del paciente." onDismiss={onDismiss} kind="info">
                {failed ? (
                    <Empty>No se pudo cargar la ficha.</Empty>
                ) : loading && !patient ? (
                    <Hint>Cargando…</Hint>
                ) : patient ? (
                    <PatientProfileFields
                        patient={patient}
                        className="max-h-[min(60dvh,calc(100dvh-10rem))] overflow-y-auto"
                        healthInsuranceAction={
                            editable ? (
                                <Btn type="button" size="xs" variant="outline" className="shrink-0" onClick={() => setEditing(true)}>
                                    Editar
                                </Btn>
                            ) : undefined
                        }
                    />
                ) : null}
            </ConfirmDialog>
            {editing && editable ? (
                <PatientInsuranceEditor
                    profile={editable}
                    onDismiss={() => setEditing(false)}
                    onSaved={() => {
                        setEditing(false);
                        setReload((value) => value + 1);
                    }}
                />
            ) : null}
        </>
    );
}

function isEditable(profile: ProfilePayload): profile is EditableProfile {
    return profile.healthInsurances !== undefined;
}

/** «Obra social» dialog: the change is only saved with «Guardar». */
function PatientInsuranceEditor({ profile, onDismiss, onSaved }: { profile: EditableProfile; onDismiss: () => void; onSaved: () => void }) {
    const form = useForm({
        health_insurance_id: profile.healthInsuranceId ? String(profile.healthInsuranceId) : '',
        affiliate_number: profile.patient.affiliate_number ?? '',
    });

    return (
        <ConfirmDialog title="Obra social" message={profile.patient.name} onDismiss={onDismiss} kind="info">
            <form
                className="grid content-start gap-[var(--space-sm)]"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.patch(`/patients/${profile.patient.id}/health-insurance`, { preserveScroll: true, onSuccess: onSaved });
                }}
            >
                <Field label="Obra social (opcional)" htmlFor="modal_health_insurance_id" error={form.errors.health_insurance_id}>
                    <NativeSelect
                        id="modal_health_insurance_id"
                        value={form.data.health_insurance_id}
                        onChange={(event) => form.setData('health_insurance_id', event.target.value)}
                    >
                        <option value="">Particular</option>
                        {profile.healthInsurances.map((healthInsurance) => (
                            <option key={healthInsurance.id} value={healthInsurance.id}>
                                {healthInsurance.name}
                            </option>
                        ))}
                    </NativeSelect>
                </Field>
                {form.data.health_insurance_id !== '' ? (
                    <Field label="Número de afiliado" htmlFor="modal_affiliate_number" error={form.errors.affiliate_number}>
                        <TextInput
                            id="modal_affiliate_number"
                            value={form.data.affiliate_number}
                            onChange={(event) => form.setData('affiliate_number', event.target.value)}
                            required
                        />
                    </Field>
                ) : null}
                <DialogActions>
                    <Btn type="submit" disabled={form.processing} aria-busy={form.processing}>
                        <Save className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        {form.processing ? 'Guardando…' : 'Guardar'}
                    </Btn>
                </DialogActions>
            </form>
        </ConfirmDialog>
    );
}
