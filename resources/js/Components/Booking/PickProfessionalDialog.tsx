import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import { ArrowRight } from 'lucide-react';
import { useState, type FormEvent } from 'react';

export type ProfessionalOption = { id: number; name: string };

type Props = {
    patientName: string;
    professionals: ProfessionalOption[];
    onPick: (professionalId: number) => void;
    onDismiss: () => void;
};

/** Staff «Asignar turno» from a patient (d67): first which professional, then `BookingDialog` on that agenda. */
export default function PickProfessionalDialog({ patientName, professionals, onPick, onDismiss }: Props) {
    const [value, setValue] = useState('');

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (value !== '') {
            onPick(Number(value));
        }
    };

    return (
        <ConfirmDialog title="Asignar turno" message={`Elegí el profesional para el turno de ${patientName}.`} onDismiss={onDismiss} kind="info">
            <form className="mb-0 flex flex-col gap-[var(--space-md)]" onSubmit={submit}>
                <Field label="Profesional" htmlFor="assign_professional_id" flush className="min-w-0">
                    <Combobox
                        id="assign_professional_id"
                        value={value}
                        onChange={setValue}
                        placeholder="Elegí un profesional"
                        empty="No hay profesionales."
                        options={professionals.map((professional) => ({ value: String(professional.id), label: professional.name }))}
                    />
                </Field>
                <DialogActions>
                    <Btn type="submit" disabled={value === ''}>
                        Continuar
                        <ArrowRight className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                    </Btn>
                </DialogActions>
            </form>
        </ConfirmDialog>
    );
}
