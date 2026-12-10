import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import SearchPicker from '@/Components/Form/SearchPicker';
import TextInput from '@/Components/Form/TextInput';
import { controlClass, focusVisibleClass } from '@/lib/clinico-control';
import { useJsonResource } from '@/lib/use-json-resource';
import { cn } from '@/lib/utils';
import type { HealthInsurance, ProfessionalRecord } from '@/types';
import { useForm } from '@inertiajs/react';
import { Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';

type PatientHit = {
    id: number;
    name: string;
    dni: string;
    email: string;
    health_insurance_id: number | null;
    /** Obra social's name (d40); null = Particular. */
    health_insurance?: string | null;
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

const MAX_CODES = 20;

/** Cobertura choice (d108): Particular or the patient's own obra social; a toggle button, not a select. */
function CoverageButton({ selected, disabled, onClick, children }: { selected: boolean; disabled: boolean; onClick: () => void; children: string }) {
    return (
        <button
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            onClick={onClick}
            className={cn(
                'box-border flex h-[var(--control-h)] min-w-0 flex-1 cursor-pointer items-center justify-center truncate rounded-md border px-3 text-sm transition-colors disabled:cursor-not-allowed',
                focusVisibleClass,
                selected
                    ? 'border-accent bg-accent/10 text-accent font-semibold'
                    : 'border-rule-strong bg-paper text-ink hover:border-accent disabled:hover:border-rule-strong',
                disabled && !selected && 'bg-paper-2 text-ink-2 border-rule',
            )}
        >
            {children}
        </button>
    );
}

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
        process: '',
        codes: [] as string[],
        note: '',
    });
    const { data: options, loading, failed: loadFailed } = useJsonResource<CreateOptions>(`${basePath}/crear`);
    const [query, setQuery] = useState('');
    const [professionalQuery, setProfessionalQuery] = useState('');
    const [codeDraft, setCodeDraft] = useState('');
    const [results, setResults] = useState<PatientHit[]>([]);
    const [searched, setSearched] = useState('');
    const [picked, setPicked] = useState<PatientHit | null>(null);
    const needle = query.trim();
    const tooShort = [...needle].length < 2;
    const fixedInsuranceId = fixed?.healthInsuranceName
        ? options?.healthInsurances.find((insurance) => insurance.name === fixed.healthInsuranceName)?.id
        : undefined;
    const setInsurance = form.setData;
    const hasPatient = fixed !== undefined || picked !== null;
    /* Obra social of the chosen patient (null = none → only Particular). */
    const patientInsuranceId = picked ? picked.health_insurance_id : (fixedInsuranceId ?? null);
    const patientInsuranceName = picked ? picked.health_insurance : (fixed?.healthInsuranceName ?? null);
    const insuranceSelected = form.data.health_insurance_id !== 'particular';

    useEffect(() => {
        if (fixedInsuranceId !== undefined) {
            setInsurance('health_insurance_id', String(fixedInsuranceId));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the matched obra social changes
    }, [fixedInsuranceId]);

    useEffect(() => {
        if (fixed || picked || tooShort) {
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
    }, [basePath, fixed, needle, picked, tooShort]);

    const choose = (patient: PatientHit) => {
        setPicked(patient);
        setQuery('');
        form.setData({
            ...form.data,
            patient_id: patient.id,
            health_insurance_id: patient.health_insurance_id != null ? String(patient.health_insurance_id) : 'particular',
        });
    };

    const clearPatient = () => {
        setPicked(null);
        form.setData({ ...form.data, patient_id: '', health_insurance_id: 'particular' });
    };

    const professionals = options?.professionals ?? [];
    const pickedProfessional = professionals.find((professional) => String(professional.id) === form.data.professional_id) ?? null;
    const professionalNeedle = professionalQuery.trim().toLowerCase();
    const professionalOptions = professionals
        .filter((professional) => professionalNeedle === '' || professional.display_name.toLowerCase().includes(professionalNeedle))
        .slice(0, 25)
        .map((professional) => ({ id: professional.id, label: professional.display_name }));

    const addCode = () => {
        const code = codeDraft.trim();

        if (code !== '' && form.data.codes.length < MAX_CODES && !form.data.codes.includes(code)) {
            form.setData('codes', [...form.data.codes, code]);
        }

        setCodeDraft('');
    };

    const subtitle = fixed
        ? `${fixed.name} · cobertura, proceso y datos de la cirugía. Sin horario.`
        : hideProfessional
          ? 'Paciente, cobertura, proceso y datos de la cirugía. Sin horario.'
          : 'Paciente, cobertura, profesional, proceso y datos de la cirugía. Sin horario.';

    return (
        <ConfirmDialog title="Solicitar cirugía" message={subtitle} onDismiss={onDismiss} kind="info">
            <form
                className="grid min-h-0"
                onSubmit={(event) => {
                    event.preventDefault();
                    const pending = codeDraft.trim();
                    form.transform((data) => {
                        const codes = pending !== '' && !data.codes.includes(pending) ? [...data.codes, pending] : data.codes;
                        const payload: Record<string, unknown> = {
                            patient_id: data.patient_id,
                            health_insurance_id:
                                data.health_insurance_id === '' || data.health_insurance_id === 'particular'
                                    ? null
                                    : Number(data.health_insurance_id),
                            process: data.process,
                            codes,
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
                {/* Side padding so the focus ring of the controls is not cut by the scroll box. */}
                <div className="-mx-1 grid max-h-[60dvh] content-start gap-[var(--space-md)] overflow-auto px-1 py-1">
                    <Field label="Paciente" htmlFor="patient-q" error={form.errors.patient_id} flush>
                        <SearchPicker
                            id="patient-q"
                            picked={
                                fixed
                                    ? { id: fixed.id, label: fixed.name, detail: `DNI ${fixed.dni}` }
                                    : picked
                                      ? { id: picked.id, label: picked.name, detail: `DNI ${picked.dni}` }
                                      : null
                            }
                            query={query}
                            onQueryChange={setQuery}
                            options={results.map((patient) => ({
                                id: patient.id,
                                label: patient.name,
                                detail: `DNI ${patient.dni}${patient.email ? ` · ${patient.email}` : ''}`,
                            }))}
                            onPick={(option) => {
                                const patient = results.find((hit) => hit.id === option.id);

                                if (patient) {
                                    choose(patient);
                                }
                            }}
                            onClear={clearPatient}
                            placeholder="Nombre, DNI o correo"
                            emptyText={tooShort || searched !== needle ? 'Escribí al menos 2 caracteres.' : 'No hay pacientes con ese criterio.'}
                            disabled={fixed !== undefined}
                            clearLabel="Cambiar paciente"
                        />
                    </Field>
                    <Field label="Cobertura" error={form.errors.health_insurance_id} flush>
                        <div className="flex gap-2" role="group" aria-label="Cobertura">
                            <CoverageButton
                                selected={hasPatient && !insuranceSelected}
                                disabled={!hasPatient}
                                onClick={() => form.setData('health_insurance_id', 'particular')}
                            >
                                Particular
                            </CoverageButton>
                            <CoverageButton
                                selected={hasPatient && insuranceSelected}
                                disabled={!hasPatient || patientInsuranceId == null}
                                onClick={() => patientInsuranceId != null && form.setData('health_insurance_id', String(patientInsuranceId))}
                            >
                                {hasPatient && patientInsuranceName ? `Obra social · ${patientInsuranceName}` : 'Obra social'}
                            </CoverageButton>
                        </div>
                    </Field>
                    {hideProfessional ? null : (
                        <Field
                            label="Profesional"
                            htmlFor="professional-id"
                            error={loadFailed ? 'No se pudieron cargar los datos.' : form.errors.professional_id}
                            flush
                        >
                            <SearchPicker
                                id="professional-id"
                                picked={pickedProfessional ? { id: pickedProfessional.id, label: pickedProfessional.display_name } : null}
                                query={professionalQuery}
                                onQueryChange={setProfessionalQuery}
                                options={professionalOptions}
                                onPick={(option) => {
                                    form.setData('professional_id', String(option.id));
                                    setProfessionalQuery('');
                                }}
                                onClear={() => form.setData('professional_id', '')}
                                placeholder={loading ? 'Cargando…' : 'Buscar profesional'}
                                emptyText="No hay profesionales con ese nombre."
                                openOnFocus
                                disabled={loading || loadFailed}
                                clearLabel="Cambiar profesional"
                            />
                        </Field>
                    )}
                    {hideProfessional && loadFailed ? <p className="text-danger m-0 text-sm">No se pudieron cargar los datos.</p> : null}
                    <Field label="Códigos de la cirugía" htmlFor="surgery-code" error={form.errors.codes} flush>
                        <div className="grid gap-2">
                            <div className="flex gap-2">
                                <TextInput
                                    id="surgery-code"
                                    value={codeDraft}
                                    maxLength={60}
                                    autoComplete="off"
                                    onChange={(event) => setCodeDraft(event.target.value)}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter') {
                                            event.preventDefault();
                                            addCode();
                                        }
                                    }}
                                />
                                <Btn
                                    type="button"
                                    variant="outline"
                                    className="shrink-0"
                                    disabled={codeDraft.trim() === '' || form.data.codes.length >= MAX_CODES}
                                    onClick={addCode}
                                >
                                    <Plus className="size-[1.05rem]" aria-hidden />
                                    Agregar
                                </Btn>
                            </div>
                            {form.data.codes.length > 0 ? (
                                <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                                    {form.data.codes.map((code) => (
                                        <li
                                            key={code}
                                            className="bg-accent/10 text-accent inline-flex items-center gap-1 rounded-full py-1 pr-1 pl-3 text-sm font-semibold"
                                        >
                                            {code}
                                            <button
                                                type="button"
                                                aria-label={`Quitar código ${code}`}
                                                className="text-accent hover:bg-accent/15 grid size-6 cursor-pointer place-items-center rounded-full border-0 bg-transparent"
                                                onClick={() =>
                                                    form.setData(
                                                        'codes',
                                                        form.data.codes.filter((existing) => existing !== code),
                                                    )
                                                }
                                            >
                                                <X className="size-[0.9rem]" aria-hidden />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            ) : null}
                        </div>
                    </Field>
                    <Field label="Proceso" htmlFor="surgery-process" error={form.errors.process} flush>
                        <TextInput
                            id="surgery-process"
                            required
                            maxLength={255}
                            value={form.data.process}
                            onChange={(event) => form.setData('process', event.target.value)}
                        />
                    </Field>
                    <Field label="Notas (opcional)" htmlFor="surgery-note" error={form.errors.note} flush>
                        <textarea
                            id="surgery-note"
                            rows={3}
                            value={form.data.note}
                            onChange={(event) => form.setData('note', event.target.value)}
                            className={cn(controlClass(), 'h-auto min-h-[5.5rem] py-2')}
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
