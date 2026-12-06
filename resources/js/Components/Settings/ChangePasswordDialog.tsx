import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import TextInput from '@/Components/Form/TextInput';
import { useForm } from '@inertiajs/react';
import { KeyRound } from 'lucide-react';
import { useRef } from 'react';

/** «Cambiar contraseña» from «Mi perfil» (d87): bottom sheet on phones, centered dialog from md. */
export default function ChangePasswordDialog({ onDismiss }: { onDismiss: () => void }) {
    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);

    const { data, setData, errors, put, reset, processing } = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    return (
        <ConfirmDialog title="Cambiar contraseña" onDismiss={onDismiss} kind="confirm">
            <form
                className="grid content-start"
                onSubmit={(event) => {
                    event.preventDefault();
                    put('/settings/password', {
                        preserveScroll: true,
                        onSuccess: () => {
                            reset();
                            onDismiss();
                        },
                        onError: (formErrors) => {
                            if (formErrors.password) {
                                reset('password', 'password_confirmation');
                                passwordInput.current?.focus();
                            }

                            if (formErrors.current_password) {
                                reset('current_password');
                                currentPasswordInput.current?.focus();
                            }
                        },
                    });
                }}
            >
                <Field label="Contraseña actual" htmlFor="current_password" error={errors.current_password}>
                    <TextInput
                        id="current_password"
                        ref={currentPasswordInput}
                        type="password"
                        value={data.current_password}
                        autoComplete="current-password"
                        onChange={(event) => setData('current_password', event.target.value)}
                        required
                    />
                </Field>
                <Field label="Nueva contraseña" htmlFor="password" error={errors.password}>
                    <TextInput
                        id="password"
                        ref={passwordInput}
                        type="password"
                        value={data.password}
                        autoComplete="new-password"
                        onChange={(event) => setData('password', event.target.value)}
                        required
                    />
                </Field>
                <Field label="Repetir nueva contraseña" htmlFor="password_confirmation" error={errors.password_confirmation}>
                    <TextInput
                        id="password_confirmation"
                        type="password"
                        value={data.password_confirmation}
                        autoComplete="new-password"
                        onChange={(event) => setData('password_confirmation', event.target.value)}
                        required
                    />
                </Field>
                <DialogActions>
                    <Btn type="button" variant="outline" onClick={onDismiss}>
                        Cancelar
                    </Btn>
                    <Btn type="submit" disabled={processing} aria-busy={processing}>
                        <KeyRound className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        {processing ? 'Guardando…' : 'Actualizar contraseña'}
                    </Btn>
                </DialogActions>
            </form>
        </ConfirmDialog>
    );
}
