import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import TextInput from '@/Components/Form/TextInput';
import { controlClass } from '@/lib/clinico-control';
import { useJsonResource } from '@/lib/use-json-resource';
import { cn } from '@/lib/utils';
import type { HealthInsurance, ProfessionalRecord } from '@/types';
import { useForm } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';

type PatientHit = {
    id: number;
    name: string;
    dni: string;
    email: string;
    health_insurance_id: number | null;
};

type CreateOptions = {
    professionals?: ProfessionalRecord[];
    healthInsurances: HealthInsurance[];
};

/** Patient fixed upstream (e.g. «Solicitar» on a patient card): no search, obra social matched by name. */
type FixedPatient = { id: number; name: string; dni: string; healthInsuranceName?: string | null };

type Props = {
    onDismiss: () => void;
    basePath?: string;
    hideProfessional?: boolean;
    patient?: FixedPatient;
    /** Professional preselected (e.g. «Solicitar cirugía» on a professional row); still editable. */
    professionalId?: number;
};

export default function RequestSurgeryModal({
    onDismiss,
    basePath = '/admin/cirugias',
    hideProfessional = false,
    patient: fixed,
    professionalId,
}: Props) {
    const form = useForm({
        patient_id: (fixed?.id ?? '') as number | '',
        health_insurance_id: 'particular',
        professional_id: professionalId ? String(professionalId) : '',
        note: '',
    });
    const { data: options, loading, failed: loadFailed } = useJsonResource<CreateOptions>(`${basePath}/crear`);
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<PatientHit[]>([]);
    const [searched, setSearched] = useState('');
    const [picked, setPicked] = useState<PatientHit | null>(null);
    const needle = query.trim();
    const tooShort = [...needle].length < 2;
    const fixedInsuranceId = fixed?.healthInsuranceName
        ? options?.healthInsurances.find((insurance) => insurance.name === fixed.healthInsuranceName)?.id
        : undefined;
    const setInsurance = form.setData;

    useEffect(() => {
        if (fixedInsuranceId !== undefined) {
            setInsurance('health_insurance_id', String(fixedInsuranceId));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the matched obra social changes
    }, [fixedInsuranceId]);

    useEffect(() => {
        if (fixed || tooShort) {
            setResults([]);
            setSearched('');

            return;
        }

        const controller = new AbortController();
        const handle = window.setTimeout(() => {
            fetch(`${basePath}/pacientes?q=${encodeURIComponent(needle)}`, {
                headers: { Accept: 'application/json' },
                signal: controller.signal,
            })
                .then((response) => response.json())
                .then((body: { patients?: PatientHit[] }) => {
                    setResults(body.patients ?? []);
                    setSearched(needle);
                })
                .catch(() => undefined);
        }, 200);

        return () => {
            window.clearTimeout(handle);
            controller.abort();
        };
    }, [basePath, fixed, needle, tooShort]);

    const choose = (patient: PatientHit) => {
        setPicked(patient);
        form.setData({
            ...form.data,
            patient_id: patient.id,
            health_insurance_id: patient.health_insurance_id != null ? String(patient.health_insurance_id) : 'particular',
        });
    };

    return (
        <ConfirmDialog
            title="Solicitar cirugía"
            message={
                fixed
                    ? `${fixed.name} · obra social y nota. Sin horario.`
                    : hideProfessional
                      ? 'Paciente, obra social y nota. Sin horario.'
                      : 'Paciente, obra social, profesional y nota. Sin horario.'
            }
            onDismiss={onDismiss}
            kind="info"
        >
            <form
                className="grid min-h-0"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.transform((data) => {
                        const payload: Record<string, unknown> = {
                            patient_id: data.patient_id,
                            health_insurance_id:
                                data.health_insurance_id === '' || data.health_insurance_id === 'particular'
                                    ? null
                                    : Number(data.health_insurance_id),
                            note: data.note,
                        };

                        if (!hideProfessional) {
                            payload.professional_id = data.professional_id;
                        }

                        return payload;
                    });
                    form.post(basePath, {
                        preserveScroll: true,
                        onSuccess: () => onDismiss(),
                    });
                }}
            >
                <div className="grid max-h-[60dvh] content-start gap-[var(--space-sm)] overflow-auto">
                    {fixed ? (
                        <Field label="Paciente" htmlFor="patient-fixed" error={form.errors.patient_id}>
                            <TextInput id="patient-fixed" value={`${fixed.name} · DNI ${fixed.dni}`} readOnly />
                        </Field>
                    ) : (
                        <>
                            <Field label="Paciente" htmlFor="patient-q" error={form.errors.patient_id}>
                                <TextInput
                                    id="patient-q"
                                    value={query}
                                    placeholder="Nombre, DNI o correo"
                                    autoComplete="off"
                                    onChange={(event) => setQuery(event.target.value)}
                                />
                            </Field>
                            <p className="text-ink-2 m-0 text-sm">
                                {tooShort
                                    ? 'Mínimo 2 caracteres.'
                                    : searched === needle && results.length === 0
                                      ? 'No hay pacientes con ese criterio.'
                                      : null}
                            </p>
                            {results.length > 0 ? (
                                <div className="grid gap-[0.35rem]">
                                    {results.map((patient) => (
                                        <button
                                            key={patient.id}
                                            type="button"
                                            className="border-rule bg-paper hover:border-accent rounded-md border px-[0.7rem] py-[0.45rem] text-left"
                                            onClick={() => choose(patient)}
                                        >
                                            <strong className="text-ink block text-sm">{patient.name}</strong>
                                            <span className="text-ink-2 text-sm">
                                                DNI {patient.dni}
                                                {patient.email ? ` · ${patient.email}` : ''}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            ) : null}
                        </>
                    )}
                    {picked ? <p className="text-ink m-0 text-sm">Paciente elegido: {picked.name}</p> : null}
                    <Field label="Obra social" htmlFor="health-insurance-id" error={form.errors.health_insurance_id}>
                        <Combobox
                            id="health-insurance-id"
                            disabled={loading || loadFailed}
                            value={form.data.health_insurance_id}
                            placeholder={loading ? 'Cargando…' : undefined}
                            onChange={(value) => form.setData('health_insurance_id', value)}
                            options={[
                                { value: 'particular', label: 'Particular' },
                                ...(options?.healthInsurances ?? []).map((insurance) => ({
                                    value: String(insurance.id),
                                    label: insurance.name,
                                })),
                            ]}
                        />
                    </Field>
                    {hideProfessional ? null : (
                        <Field
                            label="Profesional"
                            htmlFor="professional-id"
                            error={loadFailed ? 'No se pudieron cargar los datos.' : form.errors.professional_id}
                        >
                            <Combobox
                                id="professional-id"
                                disabled={loading || loadFailed}
                                value={form.data.professional_id}
                                onChange={(value) => form.setData('professional_id', value)}
                                placeholder={loading ? 'Cargando…' : 'Elegí un profesional'}
                                options={(options?.professionals ?? []).map((professional) => ({
                                    value: String(professional.id),
                                    label: professional.display_name,
                                }))}
                            />
                        </Field>
                    )}
                    {hideProfessional && loadFailed ? <p className="text-danger m-0 text-sm">No se pudieron cargar los datos.</p> : null}
                    <Field label="Nota" htmlFor="surgery-note" error={form.errors.note}>
                        <textarea
                            id="surgery-note"
                            rows={4}
                            required
                            value={form.data.note}
                            onChange={(event) => form.setData('note', event.target.value)}
                            className={cn(controlClass(), 'h-auto min-h-[6.5rem] py-2')}
                        />
                    </Field>
                </div>
                <DialogActions>
                    <Btn type="submit" className="min-w-[6.5rem]" disabled={form.processing || loading || loadFailed}>
                        <Plus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        Solicitar cirugía
                    </Btn>
                </DialogActions>
            </form>
        </ConfirmDialog>
    );
}
