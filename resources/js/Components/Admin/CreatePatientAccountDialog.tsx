import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import TextInput from '@/Components/Form/TextInput';
import Hint from '@/Components/Surfaces/Hint';
import { canAutoFocus } from '@/lib/auto-focus';
import { useForm } from '@inertiajs/react';
import { UserPlus } from 'lucide-react';

/**
 * d89: «Crear cuenta» from the ficha of a patient without account. The email is asked only when the chart has none.
 * No password is loaded: the patient gets the invitation mail to create it (d88).
 */
export default function CreatePatientAccountDialog({
    patientId,
    name,
    email,
    onDismiss,
    onSaved,
}: {
    patientId: number;
    name: string;
    email: string | null;
    onDismiss: () => void;
    onSaved: () => void;
}) {
    const form = useForm({ email: email ?? '' });

    return (
        <ConfirmDialog title="Crear cuenta" message={name} onDismiss={onDismiss} kind="info">
            <form
                className="grid min-h-0"
                noValidate
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post(`/patients/${patientId}/account`, {
                        preserveScroll: true,
                        onSuccess: () => {
                            onSaved();
                            onDismiss();
                        },
                    });
                }}
            >
                {email ? (
                    <Hint>
                        Le enviamos un correo a <strong>{email}</strong> para que cree su contraseña con un enlace de un solo uso.
                    </Hint>
                ) : (
                    <>
                        <Field label="Correo" htmlFor="create_account_email" error={form.errors.email}>
                            <TextInput
                                id="create_account_email"
                                type="email"
                                value={form.data.email}
                                autoFocus={canAutoFocus()}
                                required
                                onChange={(event) => form.setData('email', event.target.value)}
                            />
                        </Field>
                        <Hint>
                            El paciente no tiene correo cargado. Lo guardamos en su ficha y le enviamos el enlace para que cree su contraseña.
                        </Hint>
                    </>
                )}
                <DialogActions>
                    <Btn type="submit" className="min-w-[6.5rem]" disabled={form.processing} aria-busy={form.processing}>
                        <UserPlus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        {form.processing ? 'Creando…' : 'Crear cuenta e invitar'}
                    </Btn>
                </DialogActions>
            </form>
        </ConfirmDialog>
    );
}
