import PatientPicker from '@/Components/Booking/PatientPicker';
import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import FieldError from '@/Components/Form/FieldError';
import type { BookingProfessional, PatientOption } from '@/lib/booking';
import { formatDateLabel, wallTime } from '@/lib/datetime';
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
    /** Outside the windows (staff only): changes copy, the server decides by capability. */
    overbook?: boolean;
    onDismiss: () => void;
    /** After a successful POST; defaults to `onDismiss`. */
    onBooked?: () => void;
};

/**
 * Last step of every booking (patient, own agenda, staff, sobreturno): summary + what is still missing
 * (patient, specialty) + one primary action. One endpoint: `POST /appointments` (d45).
 */
export default function BookingConfirmDialog({ professional, startsAt, endsAt, specialtyId, patient, overbook = false, onDismiss, onBooked }: Props) {
    const onlySpecialty = professional.specialties.length === 1 ? professional.specialties[0] : null;
    const [chosenSpecialty, setChosenSpecialty] = useState<number | null>(specialtyId ?? onlySpecialty?.id ?? null);
    const [chosenPatient, setChosenPatient] = useState<PatientOption | null>(patient && patient !== 'self' ? patient : null);
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const fixedSpecialty = specialtyId != null || onlySpecialty ? professional.specialties.find((specialty) => specialty.id === chosenSpecialty) : null;
    const forSelf = patient === 'self';
    const action = forSelf ? 'Reservar turno' : overbook ? 'Cargar sobreturno' : 'Asignar turno';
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
        ['Día', <span key="day" className="inline-block first-letter:uppercase">{formatDateLabel(startsAt.slice(0, 10))}</span>],
        ['Horario', endsAt ? `${wallTime(startsAt)} a ${wallTime(endsAt)} hs` : `${wallTime(startsAt)} hs`],
        ...(fixedSpecialty ? ([['Especialidad', fixedSpecialty.name]] as [string, ReactNode][]) : []),
        ...(patient && patient !== 'self' ? ([['Paciente', patient.name]] as [string, ReactNode][]) : []),
    ];

    return (
        <ConfirmDialog title={overbook ? 'Confirmar sobreturno' : 'Confirmar turno'} onDismiss={onDismiss} kind="info">
            <div className="grid min-h-0 gap-[var(--space-sm)]">
                <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-[var(--space-sm)] gap-y-[0.35rem] rounded-lg border border-rule bg-paper-2 px-[0.85rem] py-[0.65rem]">
                    {rows.map(([term, value]) => (
                        <div key={term} className="contents">
                            <dt className="text-sm text-ink-2">{term}</dt>
                            <dd className="m-0 min-w-0 font-medium text-ink">{value}</dd>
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
                            setError(null);
                        }}
                    />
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
