import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import TextInput from '@/Components/Form/TextInput';
import Hint from '@/Components/Surfaces/Hint';
import { useForm } from '@inertiajs/react';
import { UserPlus } from 'lucide-react';

/** Alta de administradores over the list (d35), same chrome as Crear paciente / profesional. */
export default function CreateAdminModal({ onDismiss }: { onDismiss: () => void }) {
    const form = useForm({ name: '', email: '', role: 'admin' });

    return (
        <ConfirmDialog title="Crear administrador" message="Alta de admins. Solo super admin." onDismiss={onDismiss} kind="info">
            <form
                className="grid min-h-0"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post('/admins', { preserveScroll: true, onSuccess: () => onDismiss() });
                }}
            >
                <div className="grid max-h-[60dvh] content-start gap-x-[var(--space-md)] overflow-auto md:grid-cols-2">
                    <Field label="Nombre" htmlFor="create_admin_name" error={form.errors.name}>
                        <TextInput
                            id="create_admin_name"
                            value={form.data.name}
                            autoComplete="name"
                            onChange={(event) => form.setData('name', event.target.value)}
                            required
                        />
                    </Field>
                    <Field label="Correo" htmlFor="create_admin_email" error={form.errors.email}>
                        <TextInput
                            id="create_admin_email"
                            type="email"
                            value={form.data.email}
                            onChange={(event) => form.setData('email', event.target.value)}
                            required
                        />
                    </Field>
                    <Field label="Rol" htmlFor="create_admin_role" error={form.errors.role}>
                        <Combobox
                            id="create_admin_role"
                            value={form.data.role}
                            onChange={(role) => form.setData('role', role)}
                            options={[
                                { value: 'admin', label: 'Admin' },
                                { value: 'super_admin', label: 'Super admin' },
                            ]}
                        />
                    </Field>
                    <Hint className="md:col-span-2">
                        No se carga contraseña: le enviamos un correo para que cree la suya con un enlace de un solo uso.
                    </Hint>
                </div>
                <DialogActions>
                    <Btn type="submit" className="min-w-[6.5rem]" disabled={form.processing} aria-busy={form.processing}>
                        <UserPlus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        {form.processing ? 'Guardando…' : 'Crear administrador'}
                    </Btn>
                </DialogActions>
            </form>
        </ConfirmDialog>
    );
}
