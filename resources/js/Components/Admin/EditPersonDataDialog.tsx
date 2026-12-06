import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import NativeSelect from '@/Components/Form/NativeSelect';
import TextInput from '@/Components/Form/TextInput';
import { cn } from '@/lib/utils';
import { useForm } from '@inertiajs/react';
import { Lock, Save } from 'lucide-react';

export type PersonDataGroup = 'basic' | 'sensitive';

export type PersonDataField = {
    key: string;
    label: string;
    group: PersonDataGroup;
    type?: 'text' | 'email' | 'tel' | 'date';
    /** A select; `''` is a valid option only if listed. */
    options?: { value: string; label: string }[];
    required?: boolean;
    mono?: boolean;
    /** Shown only while this returns true (e.g. afiliado only with an obra social). */
    when?: (data: Record<string, string>) => boolean;
    /** Read-only text for a field the viewer cannot edit. */
    display?: string | null;
};

type Props = {
    title: string;
    name: string;
    endpoint: string;
    fields: PersonDataField[];
    initial: Record<string, string>;
    canEditBasic: boolean;
    canEditSensitive: boolean;
    onDismiss: () => void;
    onSaved?: () => void;
};

export const DEGREE_OPTIONS = [
    { value: 'doctor', label: 'Médico/a' },
    { value: 'licentiate', label: 'Licenciado/a' },
];

export const GENDER_OPTIONS = [
    { value: 'female', label: 'Femenino' },
    { value: 'male', label: 'Masculino' },
];

/**
 * «Editar» from a ficha (d87): the fields of the groups the viewer may change become inputs; the rest stay
 * read-only with a lock. Only the allowed groups are sent (the server rejects the others).
 */
export default function EditPersonDataDialog({ title, name, endpoint, fields, initial, canEditBasic, canEditSensitive, onDismiss, onSaved }: Props) {
    const form = useForm<Record<string, string>>(initial);
    const allowed = (group: PersonDataGroup) => (group === 'basic' ? canEditBasic : canEditSensitive);

    form.transform((values) => {
        const payload: Record<string, string | null> = {};

        for (const field of fields) {
            if (allowed(field.group)) {
                payload[field.key] = values[field.key] === '' ? null : (values[field.key] ?? null);
            }
        }

        return payload;
    });

    return (
        <ConfirmDialog title={title} message={name} onDismiss={onDismiss} kind="info">
            <form
                className="grid min-h-0"
                noValidate
                onSubmit={(event) => {
                    event.preventDefault();
                    form.patch(endpoint, {
                        preserveScroll: true,
                        onSuccess: () => {
                            onSaved?.();
                            onDismiss();
                        },
                    });
                }}
            >
                <div className="grid max-h-[60dvh] content-start gap-x-[var(--space-md)] overflow-auto md:grid-cols-2">
                    {fields
                        .filter((field) => !field.when || field.when(form.data))
                        .map((field) => {
                            const id = `person_data_${field.key}`;
                            const value = form.data[field.key] ?? '';

                            if (!allowed(field.group)) {
                                const text = field.display ?? (field.options?.find((option) => option.value === value)?.label || value);

                                return (
                                    <div key={field.key} className="mb-[var(--space-sm)] grid content-start gap-[0.35rem]">
                                        <span className="text-ink-2 flex items-center gap-[0.3rem] text-sm font-medium">
                                            {field.label}
                                            <Lock className="size-[0.8rem] shrink-0" role="img" aria-label="No editable" strokeWidth={2} />
                                        </span>
                                        <span className={cn('text-ink-2 text-base', field.mono && text && 'font-mono')}>{text || '—'}</span>
                                    </div>
                                );
                            }

                            return (
                                <Field key={field.key} label={field.label} htmlFor={id} error={form.errors[field.key]}>
                                    {field.options ? (
                                        <NativeSelect
                                            id={id}
                                            value={value}
                                            required={field.required}
                                            onChange={(event) => form.setData(field.key, event.target.value)}
                                        >
                                            {field.options.map((option) => (
                                                <option key={option.value} value={option.value}>
                                                    {option.label}
                                                </option>
                                            ))}
                                        </NativeSelect>
                                    ) : (
                                        <TextInput
                                            id={id}
                                            type={field.type ?? 'text'}
                                            value={value}
                                            required={field.required}
                                            className={cn(field.mono && 'font-mono')}
                                            onChange={(event) => form.setData(field.key, event.target.value)}
                                        />
                                    )}
                                </Field>
                            );
                        })}
                </div>
                <DialogActions>
                    <Btn type="button" variant="outline" onClick={onDismiss}>
                        Cancelar
                    </Btn>
                    <Btn type="submit" className="min-w-[6.5rem]" disabled={form.processing} aria-busy={form.processing}>
                        <Save className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        {form.processing ? 'Guardando…' : 'Guardar'}
                    </Btn>
                </DialogActions>
            </form>
        </ConfirmDialog>
    );
}
