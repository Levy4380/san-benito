import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import CheckLabel from '@/Components/Form/CheckLabel';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import NativeSelect from '@/Components/Form/NativeSelect';
import TextInput from '@/Components/Form/TextInput';
import type { HealthInsurance, Specialty } from '@/types';
import { useJsonResource } from '@/lib/use-json-resource';
import { useForm } from '@inertiajs/react';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';

type Option = { value: string; label: string };

type CreateProfessionalOptions = {
    specialties: Specialty[];
    healthInsurances: HealthInsurance[];
    genders: Option[];
    degrees: Option[];
};

type Props = {
    onDismiss: () => void;
};

export default function CreateProfessionalModal({ onDismiss }: Props) {
    const form = useForm({
        with_account: false,
        name: '',
        dni: '',
        gender: '',
        degree: '',
        email: '',
        phone: '',
        password: '',
        license_number: '',
        specialty_ids: [] as number[],
        health_insurance_ids: [] as number[],
    });
    const resource = useJsonResource<CreateProfessionalOptions>('/professionals/create');
    const { data: options, loading, failed: loadFailed } = resource;
    const [errors, setErrors] = useState<Record<string, string>>({});

    return (
        <ConfirmDialog title="Crear profesional" message="Alta de profesionales." onDismiss={onDismiss} kind="info">
            <form
                className="grid min-h-0"
                onSubmit={(event) => {
                    event.preventDefault();
                    setErrors({});
                    form.post('/professionals', {
                        preserveScroll: true,
                        onSuccess: () => onDismiss(),
                        onError: (next) => setErrors(next),
                    });
                }}
            >
                <div className="grid max-h-[60dvh] content-start gap-x-[var(--space-md)] overflow-auto md:grid-cols-2">
                    <Field label="Nombre" htmlFor="create_professional_name" error={errors.name}>
                        <TextInput
                            id="create_professional_name"
                            value={form.data.name}
                            onChange={(event) => form.setData('name', event.target.value)}
                            required
                        />
                    </Field>
                    <Field label="DNI" htmlFor="create_professional_dni" error={errors.dni}>
                        <TextInput
                            id="create_professional_dni"
                            value={form.data.dni}
                            onChange={(event) => form.setData('dni', event.target.value)}
                            required
                        />
                    </Field>
                    <Field label="Género" htmlFor="create_professional_gender" error={errors.gender}>
                        <NativeSelect
                            id="create_professional_gender"
                            value={form.data.gender}
                            disabled={loading || loadFailed}
                            onChange={(event) => form.setData('gender', event.target.value)}
                            required
                        >
                            <option value="">Elegí</option>
                            {(options?.genders ?? []).map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </NativeSelect>
                    </Field>
                    <Field label="Grado" htmlFor="create_professional_degree" error={errors.degree}>
                        <NativeSelect
                            id="create_professional_degree"
                            value={form.data.degree}
                            disabled={loading || loadFailed}
                            onChange={(event) => form.setData('degree', event.target.value)}
                            required
                        >
                            <option value="">Elegí</option>
                            {(options?.degrees ?? []).map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </NativeSelect>
                    </Field>
                    <Field
                        label={form.data.with_account ? 'Correo' : 'Correo (opcional)'}
                        htmlFor="create_professional_email"
                        error={errors.email}
                    >
                        <TextInput
                            id="create_professional_email"
                            type="email"
                            value={form.data.email}
                            onChange={(event) => form.setData('email', event.target.value)}
                            required={form.data.with_account}
                        />
                    </Field>
                    <Field label="Teléfono (opcional)" htmlFor="create_professional_phone" error={errors.phone}>
                        <TextInput
                            id="create_professional_phone"
                            value={form.data.phone}
                            onChange={(event) => form.setData('phone', event.target.value)}
                        />
                    </Field>
                    <CheckLabel
                        checked={form.data.with_account}
                        onChange={(checked) => form.setData('with_account', checked)}
                        className="mb-[var(--space-sm)] md:col-span-2"
                    >
                        Crear cuenta (puede ingresar al portal)
                    </CheckLabel>
                    {form.data.with_account ? (
                        <Field label="Contraseña" htmlFor="create_professional_password" error={errors.password} className="md:col-span-2">
                            <TextInput
                                id="create_professional_password"
                                type="password"
                                value={form.data.password}
                                onChange={(event) => form.setData('password', event.target.value)}
                                required
                            />
                        </Field>
                    ) : null}
                    <Field label="Matrícula" htmlFor="create_professional_license_number" error={errors.license_number}>
                        <TextInput
                            id="create_professional_license_number"
                            value={form.data.license_number}
                            onChange={(event) => form.setData('license_number', event.target.value)}
                            required
                        />
                    </Field>
                    <Field
                        label="Especialidades"
                        htmlFor="specialty_ids"
                        error={loadFailed ? 'No se pudieron cargar los datos.' : errors.specialty_ids}
                    >
                        <Combobox
                            id="specialty_ids"
                            multiple
                            disabled={loading || loadFailed}
                            value={form.data.specialty_ids.map(String)}
                            placeholder={loading ? 'Cargando…' : 'Elegí especialidades'}
                            searchLabel="Buscar especialidad"
                            empty="Todavía no hay especialidades."
                            emptyFiltered="No hay especialidades con ese nombre."
                            onChange={(values) => form.setData('specialty_ids', values.map(Number))}
                            options={(options?.specialties ?? []).map((specialty) => ({
                                value: String(specialty.id),
                                label: specialty.name,
                            }))}
                        />
                    </Field>
                    <Field label="Obras sociales (opcional)" htmlFor="health_insurance_ids" error={errors.health_insurance_ids}>
                        <Combobox
                            id="health_insurance_ids"
                            multiple
                            disabled={loading || loadFailed}
                            value={form.data.health_insurance_ids.map(String)}
                            placeholder={loading ? 'Cargando…' : 'Elegí obras sociales'}
                            searchLabel="Buscar obra social"
                            empty="Todavía no hay obras sociales."
                            emptyFiltered="No hay obras sociales con ese nombre."
                            onChange={(values) => form.setData('health_insurance_ids', values.map(Number))}
                            options={(options?.healthInsurances ?? []).map((healthInsurance) => ({
                                value: String(healthInsurance.id),
                                label: healthInsurance.name,
                            }))}
                        />
                    </Field>
                </div>
                <DialogActions>
                    <Btn type="submit" className="min-w-[6.5rem]" disabled={form.processing || loading || loadFailed}>
                        <UserPlus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        Crear profesional
                    </Btn>
                </DialogActions>
            </form>
        </ConfirmDialog>
    );
}
