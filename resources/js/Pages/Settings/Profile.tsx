import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import NativeSelect from '@/Components/Form/NativeSelect';
import Switch from '@/Components/Form/Switch';
import TextInput from '@/Components/Form/TextInput';
import ChangePasswordDialog from '@/Components/Settings/ChangePasswordDialog';
import Hint from '@/Components/Surfaces/Hint';
import Surface from '@/Components/Surfaces/Surface';
import { roleLabelFor } from '@/lib/nav';
import { primaryRole } from '@/lib/roles';
import { cn } from '@/lib/utils';
import { type HealthInsurance, type SharedData } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { KeyRound, Lock, Pencil, Save } from 'lucide-react';
import { FormEventHandler, ReactNode, useState } from 'react';

type Option = { value: string; label: string };

type Props = {
    mustVerifyEmail: boolean;
    status?: string;
    canEditBasic: boolean;
    canEditSensitive: boolean;
    notificationsEnabled: boolean;
    account: { name: string; email: string; phone: string | null };
    patient: {
        dni: string;
        birth_date: string | null;
        address: string | null;
        health_insurance_id: number | null;
        health_insurance: string | null;
        affiliate_number: string | null;
    } | null;
    professional: {
        dni: string | null;
        gender: string | null;
        degree: string | null;
        title: string;
        license_number: string | null;
        specialties: string[];
    } | null;
    healthInsurances: HealthInsurance[];
    degrees: Option[];
    genders: Option[];
};

const LOCKED_HINT = 'Lo modifica el sanatorio.';

/**
 * «Mi perfil» (d87): every field read-only with «Editar» and «Cambiar contraseña». «Editar» turns the fields the
 * user may change into inputs and shows «Guardar» at the bottom; the rest keep a lock. No «Eliminar cuenta».
 */
export default function Profile(props: Props) {
    const { mustVerifyEmail, status, canEditBasic, canEditSensitive, notificationsEnabled, account, patient, professional } = props;
    const { auth } = usePage<SharedData>().props;
    const role = primaryRole(auth.user?.roles ?? []);
    const [editing, setEditing] = useState(false);
    const [changingPassword, setChangingPassword] = useState(false);
    const canEdit = canEditBasic || canEditSensitive;

    const initial = {
        name: account.name,
        email: account.email,
        phone: account.phone ?? '',
        birth_date: patient?.birth_date ?? '',
        address: patient?.address ?? '',
        health_insurance_id: patient?.health_insurance_id ? String(patient.health_insurance_id) : '',
        affiliate_number: patient?.affiliate_number ?? '',
        dni: patient?.dni ?? professional?.dni ?? '',
        degree: professional?.degree ?? '',
        gender: professional?.gender ?? '',
        license_number: professional?.license_number ?? '',
    };

    const form = useForm(initial);
    const { data, setData, errors } = form;
    const hasProfileGroup = canEditBasic || (canEditSensitive && (patient !== null || professional !== null));

    form.transform((values) => {
        const payload: Record<string, string | null> = {};

        if (canEditBasic) {
            Object.assign(payload, { name: values.name, email: values.email, phone: values.phone });

            if (patient) {
                Object.assign(payload, {
                    birth_date: values.birth_date,
                    address: values.address,
                    health_insurance_id: values.health_insurance_id === '' ? null : values.health_insurance_id,
                    affiliate_number: values.affiliate_number,
                });
            }
        }

        if (canEditSensitive && professional) {
            Object.assign(payload, { dni: values.dni, degree: values.degree, gender: values.gender, license_number: values.license_number });
        } else if (canEditSensitive && patient) {
            payload.dni = values.dni;
        }

        return payload;
    });

    const finish = () => setEditing(false);

    const submit: FormEventHandler = (event) => {
        event.preventDefault();

        if (!hasProfileGroup) {
            finish();

            return;
        }

        form.patch('/settings/profile', {
            preserveScroll: true,
            onSuccess: finish,
        });
    };

    const cancel = () => {
        form.setData(initial);
        form.clearErrors();
        setEditing(false);
    };

    const basic = editing && canEditBasic;
    const sensitive = editing && canEditSensitive;
    const particular = data.health_insurance_id === '';
    const subtitle = professional ? professional.specialties.join(' · ') : patient ? (patient.health_insurance ?? 'Particular') : null;
    const displayName = professional ? `${professional.title} ${account.name}` : account.name;

    return (
        <>
            <Head title="Mi perfil" />
            <PageScreen header={<PageHeader title="Mi perfil" />}>
                <form onSubmit={submit} className="grid gap-[var(--space-md)] pb-[var(--space-md)]" noValidate>
                    <Surface className="gap-[var(--space-sm)]">
                        <div className="flex items-center gap-[var(--space-sm)]">
                            <span
                                aria-hidden
                                className="bg-accent text-accent-ink grid size-14 shrink-0 place-items-center rounded-full text-lg font-semibold"
                            >
                                {initials(account.name)}
                            </span>
                            <div className="min-w-0">
                                <p className="text-ink m-0 text-[length:var(--text-md)] leading-tight font-semibold">{displayName}</p>
                                <p className="m-0 mt-[0.2rem] flex flex-wrap items-center gap-[0.4rem] text-sm">
                                    <span className="bg-accent/10 text-accent rounded-full px-[0.55rem] py-[0.1rem] text-xs font-semibold">
                                        {roleLabelFor(role)}
                                    </span>
                                    {subtitle ? <span className="text-ink-2">{subtitle}</span> : null}
                                </p>
                            </div>
                        </div>
                        {editing ? null : (
                            <div className="flex flex-wrap gap-[var(--space-sm)]">
                                {canEdit ? (
                                    <Btn type="button" className="flex-[1_1_9rem]" onClick={() => setEditing(true)}>
                                        <Pencil className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                        Editar
                                    </Btn>
                                ) : null}
                                <Btn type="button" variant="outline" className="flex-[1_1_11rem]" onClick={() => setChangingPassword(true)}>
                                    <KeyRound className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    Cambiar contraseña
                                </Btn>
                            </div>
                        )}
                        {mustVerifyEmail ? (
                            <Hint>
                                Tu correo no está verificado.{' '}
                                <Link href="/email/verification-notification" method="post" as="button">
                                    Reenviar el correo de verificación.
                                </Link>
                                {status === 'verification-link-sent' ? <> Enviamos un nuevo enlace de verificación a tu correo.</> : null}
                            </Hint>
                        ) : null}
                    </Surface>

                    {patient ? (
                        <>
                            <Section title="Datos personales">
                                <Row
                                    id="name"
                                    label="Nombre/s y apellido/s"
                                    value={account.name}
                                    editable={basic}
                                    locked={editing && !canEditBasic}
                                    error={errors.name}
                                    input={
                                        <TextInput
                                            id="name"
                                            value={data.name}
                                            autoComplete="name"
                                            required
                                            onChange={(e) => setData('name', e.target.value)}
                                        />
                                    }
                                />
                                <Row
                                    id="dni"
                                    label="DNI"
                                    value={patient.dni}
                                    mono
                                    editable={sensitive}
                                    locked={editing && !canEditSensitive}
                                    error={errors.dni}
                                    input={
                                        <TextInput
                                            id="dni"
                                            value={data.dni}
                                            inputMode="numeric"
                                            required
                                            onChange={(e) => setData('dni', e.target.value)}
                                        />
                                    }
                                />
                                <Row
                                    id="birth_date"
                                    label="Fecha de nacimiento"
                                    value={formatDate(patient.birth_date)}
                                    editable={basic}
                                    locked={editing && !canEditBasic}
                                    error={errors.birth_date}
                                    input={
                                        <TextInput
                                            id="birth_date"
                                            type="date"
                                            value={data.birth_date}
                                            required
                                            onChange={(e) => setData('birth_date', e.target.value)}
                                        />
                                    }
                                />
                                <Row
                                    id="address"
                                    label="Domicilio"
                                    value={patient.address}
                                    editable={basic}
                                    locked={editing && !canEditBasic}
                                    error={errors.address}
                                    input={
                                        <TextInput
                                            id="address"
                                            value={data.address}
                                            autoComplete="street-address"
                                            required
                                            onChange={(e) => setData('address', e.target.value)}
                                        />
                                    }
                                />
                            </Section>
                            <ContactSection {...{ account, data, setData, errors, basic, locked: editing && !canEditBasic }} />
                            <Section title="Cobertura">
                                <Row
                                    id="health_insurance_id"
                                    label="Obra social"
                                    value={patient.health_insurance ?? 'Particular'}
                                    editable={basic}
                                    locked={editing && !canEditBasic}
                                    error={errors.health_insurance_id}
                                    input={
                                        <NativeSelect
                                            id="health_insurance_id"
                                            value={data.health_insurance_id}
                                            onChange={(e) => setData('health_insurance_id', e.target.value)}
                                        >
                                            <option value="">Particular</option>
                                            {props.healthInsurances.map((item) => (
                                                <option key={item.id} value={String(item.id)}>
                                                    {item.name}
                                                </option>
                                            ))}
                                        </NativeSelect>
                                    }
                                />
                                {(editing ? !particular : patient.health_insurance !== null) ? (
                                    <Row
                                        id="affiliate_number"
                                        label="N.º de afiliado / credencial"
                                        value={patient.affiliate_number}
                                        mono
                                        editable={basic}
                                        locked={editing && !canEditBasic}
                                        error={errors.affiliate_number}
                                        input={
                                            <TextInput
                                                id="affiliate_number"
                                                value={data.affiliate_number}
                                                required
                                                onChange={(e) => setData('affiliate_number', e.target.value)}
                                            />
                                        }
                                    />
                                ) : null}
                            </Section>
                        </>
                    ) : professional ? (
                        <>
                            <Section title="Datos profesionales">
                                <Row
                                    id="name"
                                    label="Nombre/s y apellido/s"
                                    value={account.name}
                                    editable={basic}
                                    locked={editing && !canEditBasic}
                                    error={errors.name}
                                    input={
                                        <TextInput
                                            id="name"
                                            value={data.name}
                                            autoComplete="name"
                                            required
                                            onChange={(e) => setData('name', e.target.value)}
                                        />
                                    }
                                />
                                <Row
                                    id="dni"
                                    label="DNI"
                                    value={professional.dni}
                                    mono
                                    editable={sensitive}
                                    locked={editing && !canEditSensitive}
                                    error={errors.dni}
                                    input={
                                        <TextInput
                                            id="dni"
                                            value={data.dni}
                                            inputMode="numeric"
                                            required
                                            onChange={(e) => setData('dni', e.target.value)}
                                        />
                                    }
                                />
                                <Row
                                    id="degree"
                                    label="Grado"
                                    value={labelOf(props.degrees, professional.degree)}
                                    editable={sensitive}
                                    locked={editing && !canEditSensitive}
                                    error={errors.degree}
                                    input={
                                        <OptionSelect
                                            id="degree"
                                            value={data.degree}
                                            options={props.degrees}
                                            onChange={(value) => setData('degree', value)}
                                        />
                                    }
                                />
                                <Row
                                    id="gender"
                                    label="Género"
                                    value={labelOf(props.genders, professional.gender)}
                                    editable={sensitive}
                                    locked={editing && !canEditSensitive}
                                    error={errors.gender}
                                    input={
                                        <OptionSelect
                                            id="gender"
                                            value={data.gender}
                                            options={props.genders}
                                            onChange={(value) => setData('gender', value)}
                                        />
                                    }
                                />
                                <Row
                                    id="license_number"
                                    label="Matrícula"
                                    value={professional.license_number}
                                    mono
                                    editable={sensitive}
                                    locked={editing && !canEditSensitive}
                                    error={errors.license_number}
                                    input={
                                        <TextInput
                                            id="license_number"
                                            value={data.license_number}
                                            required
                                            onChange={(e) => setData('license_number', e.target.value)}
                                        />
                                    }
                                />
                                <Row
                                    id="specialties"
                                    label="Especialidad"
                                    value={professional.specialties.join(', ') || null}
                                    editable={false}
                                    locked={editing}
                                    hint="Las asigna el sanatorio en Configuración."
                                />
                            </Section>
                            <ContactSection {...{ account, data, setData, errors, basic, locked: editing && !canEditBasic }} />
                        </>
                    ) : (
                        <Section title="Datos de la cuenta">
                            <Row
                                id="name"
                                label="Nombre/s y apellido/s"
                                value={account.name}
                                editable={basic}
                                locked={editing && !canEditBasic}
                                error={errors.name}
                                input={
                                    <TextInput
                                        id="name"
                                        value={data.name}
                                        autoComplete="name"
                                        required
                                        onChange={(e) => setData('name', e.target.value)}
                                    />
                                }
                            />
                            <EmailRow {...{ account, data, setData, errors, basic, locked: editing && !canEditBasic }} />
                            <PhoneRow {...{ account, data, setData, errors, basic, locked: editing && !canEditBasic }} />
                            <Row
                                id="role"
                                label="Rol"
                                value={roleLabelFor(role)}
                                editable={false}
                                locked={editing}
                                hint="No se cambia desde tu perfil."
                            />
                        </Section>
                    )}

                    <NotificationsSection enabled={notificationsEnabled} />

                    {editing ? (
                        <div className="border-rule bg-paper sticky bottom-0 z-10 -mx-[var(--space-sm)] flex gap-[var(--space-sm)] border-t px-[var(--space-sm)] py-[var(--space-sm)] md:static md:mx-0 md:justify-end md:border-0 md:bg-transparent md:p-0">
                            <Btn type="button" variant="outline" onClick={cancel}>
                                Cancelar
                            </Btn>
                            <Btn type="submit" className="flex-1 md:flex-none" disabled={form.processing} aria-busy={form.processing}>
                                <Save className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                {form.processing ? 'Guardando…' : 'Guardar'}
                            </Btn>
                        </div>
                    ) : null}
                </form>
            </PageScreen>
            {changingPassword ? <ChangePasswordDialog onDismiss={() => setChangingPassword(false)} /> : null}
        </>
    );
}

/** d109: personal switch for notification mails. Saves on its own; account mails (alta, contraseña) always arrive. */
function NotificationsSection({ enabled }: { enabled: boolean }) {
    const [saving, setSaving] = useState(false);

    return (
        <Surface>
            <h2 className="text-ink-2 m-0 mb-[var(--space-sm)] text-xs font-semibold tracking-[0.05em] uppercase">Notificaciones</h2>
            <div className="flex items-center gap-[var(--space-sm)]">
                <div className="min-w-0 flex-1">
                    <p className="text-ink m-0 text-base">Recibir notificaciones por mail</p>
                    <p className="text-ink-2 m-0 mt-[0.15rem] text-xs">
                        Los mails de tu cuenta (alta, contraseña, verificación) los vas a recibir siempre.
                    </p>
                </div>
                <Switch
                    checked={enabled}
                    label="Recibir notificaciones por mail"
                    disabled={saving}
                    onChange={(next) => {
                        setSaving(true);
                        router.patch('/settings/notifications', { enabled: next }, { preserveScroll: true, onFinish: () => setSaving(false) });
                    }}
                />
            </div>
        </Surface>
    );
}

type ContactProps = {
    account: Props['account'];
    data: { email: string; phone: string };
    setData: (key: 'email' | 'phone', value: string) => void;
    errors: Partial<Record<string, string>>;
    basic: boolean;
    locked: boolean;
};

function ContactSection(props: ContactProps) {
    return (
        <Section title="Contacto">
            <PhoneRow {...props} />
            <EmailRow {...props} />
        </Section>
    );
}

function EmailRow({ account, data, setData, errors, basic, locked }: ContactProps) {
    return (
        <Row
            id="email"
            label="Correo"
            value={account.email}
            editable={basic}
            locked={locked}
            error={errors.email}
            hint={basic ? 'Es tu usuario para ingresar.' : undefined}
            input={
                <TextInput
                    id="email"
                    type="email"
                    value={data.email}
                    autoComplete="username"
                    required
                    onChange={(e) => setData('email', e.target.value)}
                />
            }
        />
    );
}

function PhoneRow({ account, data, setData, errors, basic, locked }: ContactProps) {
    return (
        <Row
            id="phone"
            label="Teléfono"
            value={account.phone}
            mono
            editable={basic}
            locked={locked}
            error={errors.phone}
            input={<TextInput id="phone" type="tel" value={data.phone} autoComplete="tel" onChange={(e) => setData('phone', e.target.value)} />}
        />
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <Surface>
            <h2 className="text-ink-2 m-0 mb-[var(--space-sm)] text-xs font-semibold tracking-[0.05em] uppercase">{title}</h2>
            <dl className="m-0 grid gap-x-[var(--space-md)] gap-y-[var(--space-sm)] md:grid-cols-2">{children}</dl>
        </Surface>
    );
}

type RowProps = {
    id: string;
    label: string;
    value: ReactNode;
    editable: boolean;
    locked?: boolean;
    mono?: boolean;
    error?: string;
    hint?: string;
    input?: ReactNode;
};

/** A profile field: label + value, or its input while editing. `locked`: the user cannot change it (lock icon). */
function Row({ id, label, value, editable, locked = false, mono = false, error, hint, input }: RowProps) {
    if (editable && input) {
        return (
            <div className="min-w-0">
                <dt className="sr-only">{label}</dt>
                <dd className="m-0">
                    <Field label={label} htmlFor={id} error={error} hint={hint} flush>
                        {input}
                    </Field>
                </dd>
            </div>
        );
    }

    const empty = value === null || value === undefined || value === '';

    return (
        <div className="min-w-0">
            <dt className="text-ink-2 flex items-center gap-[0.3rem] text-sm">
                {label}
                {locked ? <Lock className="size-[0.8rem] shrink-0" role="img" aria-label="No editable" strokeWidth={2} /> : null}
            </dt>
            <dd className={cn('m-0 mt-[0.15rem] text-base break-words', empty || locked ? 'text-ink-2' : 'text-ink', mono && !empty && 'font-mono')}>
                {empty ? '—' : value}
            </dd>
            {locked ? <p className="text-ink-2 m-0 mt-[0.15rem] text-xs">{hint ?? LOCKED_HINT}</p> : null}
        </div>
    );
}

function OptionSelect({ id, value, options, onChange }: { id: string; value: string; options: Option[]; onChange: (value: string) => void }) {
    return (
        <NativeSelect id={id} value={value} required onChange={(e) => onChange(e.target.value)}>
            <option value="" disabled>
                Elegí una opción
            </option>
            {options.map((option) => (
                <option key={option.value} value={option.value}>
                    {option.label}
                </option>
            ))}
        </NativeSelect>
    );
}

function labelOf(options: Option[], value: string | null): string | null {
    return options.find((option) => option.value === value)?.label ?? null;
}

function formatDate(value: string | null): string | null {
    if (!value) {
        return null;
    }

    const [year, month, day] = value.slice(0, 10).split('-');

    return `${day}/${month}/${year}`;
}

function initials(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}
