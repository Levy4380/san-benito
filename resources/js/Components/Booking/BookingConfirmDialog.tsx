import PatientPicker from '@/Components/Booking/PatientPicker';
import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import FieldError from '@/Components/Form/FieldError';
import Hint from '@/Components/Surfaces/Hint';
import type { BookingProfessional, Coverage, InsuranceOption, PatientOption } from '@/lib/booking';
import { formatDateLabel, wallTime } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import { router } from '@inertiajs/react';
import { NotebookPen, Plus, UserPlus } from 'lucide-react';
import { useState, type ReactNode } from 'react';

type Props = {
    professional: BookingProfessional;
    startsAt: string;
    endsAt?: string;
    /** Preselected specialty (wizard / page filter); with one specialty it is implied. */
    specialtyId?: number | null;
    /**
     * `self`: the signed-in patient books for themselves (no patient sent).
     * A patient: fixed (opened from that patient). `null`: pick one with `PatientPicker`.
     */
    patient: 'self' | PatientOption | null;
    /** Coverage already chosen upstream (booking wizard): shown in the summary, not asked again. */
    coverage?: Coverage | null;
    /** The signed-in patient's own obra social (`patient = self`); null = Particular only. */
    selfInsurance?: InsuranceOption | null;
    /** Outside the windows (sobreturno, staff or the agenda owner): changes copy, the server decides by capability. */
    overbook?: boolean;
    onDismiss: () => void;
    /** After a successful POST; defaults to `onDismiss`. */
    onBooked?: () => void;
};

/**
 * Last step of every booking (patient, own agenda, staff, sobreturno): summary + what is still missing
 * (patient, specialty, coverage) + one primary action. One endpoint: `POST /appointments` (d45, d40).
 */
export default function BookingConfirmDialog({
    professional,
    startsAt,
    endsAt,
    specialtyId,
    patient,
    coverage: fixedCoverage = null,
    selfInsurance = null,
    overbook = false,
    onDismiss,
    onBooked,
}: Props) {
    const onlySpecialty = professional.specialties.length === 1 ? professional.specialties[0] : null;
    const [chosenSpecialty, setChosenSpecialty] = useState<number | null>(specialtyId ?? onlySpecialty?.id ?? null);
    const [chosenPatient, setChosenPatient] = useState<PatientOption | null>(patient && patient !== 'self' ? patient : null);
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const fixedSpecialty =
        specialtyId != null || onlySpecialty ? professional.specialties.find((specialty) => specialty.id === chosenSpecialty) : null;
    const forSelf = patient === 'self';
    const [pickedCoverage, setPickedCoverage] = useState<Coverage | null>(null);
    /* d40: Particular always; «obra social» = the patient's own (0..1), only if the professional accepts it. */
    const insurance = forSelf ? selfInsurance : (chosenPatient?.health_insurance ?? null);
    const accepted = insurance !== null && (professional.healthInsuranceIds === undefined || professional.healthInsuranceIds.includes(insurance.id));
    const coverage: Coverage = fixedCoverage ?? pickedCoverage ?? (insurance && accepted ? 'health_insurance' : 'particular');
    const action = forSelf ? 'Reservar turno' : overbook ? 'Asignar sobreturno' : 'Asignar turno';
    const Icon = forSelf ? NotebookPen : overbook ? Plus : UserPlus;

    const submit = () => {
        if (!chosenSpecialty) {
            setError('Elegí una especialidad.');
            return;
        }
        if (!forSelf && !chosenPatient) {
            setError('Elegí un paciente.');
            return;
        }
        setError(null);
        router.post(
            '/appointments',
            {
                professional_id: professional.id,
                starts_at: startsAt,
                specialty_id: chosenSpecialty,
                coverage,
                ...(forSelf ? {} : { patient_id: chosenPatient?.id }),
            },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => (onBooked ?? onDismiss)(),
                onError: (errors) => setError(Object.values(errors)[0] ?? 'No se pudo reservar el turno.'),
            },
        );
    };

    const rows: [string, ReactNode][] = [
        ['Profesional', professional.name],
        [
            'Día',
            <span key="day" className="inline-block first-letter:uppercase">
                {formatDateLabel(startsAt.slice(0, 10))}
            </span>,
        ],
        ['Horario', endsAt ? `${wallTime(startsAt)} a ${wallTime(endsAt)} hs` : `${wallTime(startsAt)} hs`],
        ...(fixedSpecialty ? ([['Especialidad', fixedSpecialty.name]] as [string, ReactNode][]) : []),
        ...(patient && patient !== 'self' ? ([['Paciente', patient.name]] as [string, ReactNode][]) : []),
        ...(fixedCoverage
            ? ([['Cobertura', fixedCoverage === 'particular' ? 'Particular' : (insurance?.name ?? 'Obra social')]] as [string, ReactNode][])
            : []),
    ];

    return (
        <ConfirmDialog title={overbook ? 'Confirmar sobreturno' : 'Confirmar turno'} onDismiss={onDismiss} kind="info">
            <div className="grid min-h-0 gap-[var(--space-sm)]">
                <dl className="border-rule bg-paper-2 m-0 grid grid-cols-[auto_1fr] gap-x-[var(--space-sm)] gap-y-[0.35rem] rounded-lg border px-[0.85rem] py-[0.65rem]">
                    {rows.map(([term, value]) => (
                        <div key={term} className="contents">
                            <dt className="text-ink-2 text-sm">{term}</dt>
                            <dd className="text-ink m-0 min-w-0 font-medium">{value}</dd>
                        </div>
                    ))}
                </dl>
                {!fixedSpecialty ? (
                    <Field label="Especialidad" htmlFor="booking_specialty_id" flush>
                        <Combobox
                            id="booking_specialty_id"
                            value={chosenSpecialty != null ? String(chosenSpecialty) : ''}
                            placeholder="Elegí una especialidad"
                            onChange={(value) => {
                                setChosenSpecialty(value ? Number(value) : null);
                                setError(null);
                            }}
                            options={[
                                { value: '', label: 'Elegí una especialidad' },
                                ...professional.specialties.map((specialty) => ({ value: String(specialty.id), label: specialty.name })),
                            ]}
                        />
                    </Field>
                ) : null}
                {patient === null ? (
                    <PatientPicker
                        value={chosenPatient}
                        onChange={(next) => {
                            setChosenPatient(next);
                            setPickedCoverage(null);
                            setError(null);
                        }}
                    />
                ) : null}
                {!fixedCoverage && insurance ? (
                    <fieldset className="m-0 grid gap-[0.35rem] border-0 p-0">
                        <legend className="text-ink mb-[0.35rem] p-0 text-sm leading-[1.3] font-medium">Cobertura</legend>
                        <div className="grid grid-cols-2 gap-[var(--space-xs)]">
                            {(
                                [
                                    { value: 'particular', label: 'Particular', disabled: false },
                                    { value: 'health_insurance', label: insurance.name, disabled: !accepted },
                                ] as const
                            ).map((option) => (
                                <label
                                    key={option.value}
                                    className={cn(
                                        'border-rule-strong bg-paper has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-focus flex min-h-[var(--control-h)] cursor-pointer items-center gap-[0.55rem] rounded-lg border px-[0.85rem] py-[0.45rem] has-focus-visible:outline-2',
                                        option.disabled && 'cursor-not-allowed opacity-60',
                                    )}
                                >
                                    <input
                                        type="radio"
                                        name="booking_coverage"
                                        value={option.value}
                                        checked={coverage === option.value}
                                        disabled={option.disabled}
                                        className="size-[1.1rem] shrink-0 accent-[var(--color-accent)]"
                                        onChange={() => {
                                            setPickedCoverage(option.value);
                                            setError(null);
                                        }}
                                    />
                                    <span className="min-w-0 truncate">{option.label}</span>
                                </label>
                            ))}
                        </div>
                        {!accepted ? (
                            <Hint className="m-0">
                                {professional.name} no atiende {insurance.name}: el turno queda como Particular.
                            </Hint>
                        ) : null}
                    </fieldset>
                ) : null}
                <div aria-live="assertive">{error ? <FieldError className="m-0">{error}</FieldError> : null}</div>
            </div>
            <DialogActions>
                <Btn type="button" className="min-w-[6.5rem]" disabled={processing} aria-busy={processing} onClick={submit}>
                    <Icon className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                    {processing ? 'Guardando…' : action}
                </Btn>
            </DialogActions>
        </ConfirmDialog>
    );
}
