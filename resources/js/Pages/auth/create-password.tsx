import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import TextInput from '@/Components/Form/TextInput';
import Hint from '@/Components/Surfaces/Hint';
import AuthLayout from '@/Layouts/auth-layout';
import { canAutoFocus } from '@/lib/auto-focus';
import { Head, Link, useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import { FormEventHandler } from 'react';

type Props = {
    token: string;
    email: string;
    name: string | null;
    /** false: the link is wrong, was already used or expired (d88). */
    valid: boolean;
};

/** d88: landing of the «se dio de alta tu cuenta» mail. Creating the password also signs the person in. */
export default function CreatePassword({ token, email, name, valid }: Props) {
    const { data, setData, post, processing, errors, reset } = useForm({
        token,
        email,
        password: '',
        password_confirmation: '',
    });

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        post('/crear-contrasena', { onFinish: () => reset('password', 'password_confirmation') });
    };

    if (!valid) {
        return (
            <AuthLayout title="Enlace no válido" description="El enlace ya se usó o venció.">
                <Head title="Enlace no válido" />
                <Hint>
                    Pedile al sanatorio que te reenvíe la invitación. Si ya creaste tu contraseña,{' '}
                    <Link href="/login" className="underline">
                        ingresá desde acá
                    </Link>
                    .
                </Hint>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout
            title="Creá tu contraseña"
            description={name ? `Hola, ${name}. Elegí la contraseña con la que vas a ingresar.` : 'Elegí la contraseña con la que vas a ingresar.'}
        >
            <Head title="Creá tu contraseña" />

            <form onSubmit={submit}>
                <Field label="Correo" htmlFor="email" error={errors.email} flush>
                    <TextInput id="email" type="email" name="email" autoComplete="email" value={data.email} readOnly />
                </Field>
                <Field label="Contraseña" htmlFor="password" error={errors.password} flush>
                    <TextInput
                        id="password"
                        type="password"
                        name="password"
                        autoComplete="new-password"
                        value={data.password}
                        autoFocus={canAutoFocus()}
                        onChange={(event) => setData('password', event.target.value)}
                    />
                </Field>
                <Field label="Confirmar contraseña" htmlFor="password_confirmation" error={errors.password_confirmation} flush>
                    <TextInput
                        id="password_confirmation"
                        type="password"
                        name="password_confirmation"
                        autoComplete="new-password"
                        value={data.password_confirmation}
                        onChange={(event) => setData('password_confirmation', event.target.value)}
                    />
                </Field>
                <Btn type="submit" block disabled={processing}>
                    <Save className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                    Crear contraseña y entrar
                </Btn>
            </form>
        </AuthLayout>
    );
}
