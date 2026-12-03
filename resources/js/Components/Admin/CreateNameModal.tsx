import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import ResourceState from '@/Components/Feedback/ResourceState';
import { Btn } from '@/Components/Form/Btn';
import Field from '@/Components/Form/Field';
import TextInput from '@/Components/Form/TextInput';
import { useJsonResource } from '@/lib/use-json-resource';
import { useForm } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';

type Props = {
    title: string;
    message: string;
    submitLabel: string;
    loadUrl: string;
    storeUrl: string;
    onDismiss: () => void;
};

export default function CreateNameModal({ title, message, submitLabel, loadUrl, storeUrl, onDismiss }: Props) {
    const form = useForm({ name: '' });
    const resource = useJsonResource<unknown>(loadUrl);
    const ready = resource.data !== null;
    const loadFailed = resource.failed;
    const [errors, setErrors] = useState<Record<string, string>>({});

    return (
        <ConfirmDialog title={title} message={message} onDismiss={onDismiss}>
            <form
                className="grid min-h-0"
                onSubmit={(event) => {
                    event.preventDefault();
                    setErrors({});
                    form.post(storeUrl, {
                        preserveScroll: true,
                        onSuccess: () => onDismiss(),
                        onError: (next) => setErrors(next),
                    });
                }}
            >
                <div className="grid content-start">
                    {!ready || loadFailed ? (
                        <ResourceState resource={resource}>{() => null}</ResourceState>
                    ) : (
                        <Field label="Nombre" htmlFor="create_catalog_name" error={errors.name}>
                            <TextInput
                                id="create_catalog_name"
                                value={form.data.name}
                                onChange={(event) => form.setData('name', event.target.value)}
                                required
                                autoFocus
                            />
                        </Field>
                    )}
                </div>
                <DialogActions>
                    <Btn
                        type="submit"
                        className="min-w-[6.5rem]"
                        disabled={form.processing || !ready || loadFailed}
                        aria-busy={form.processing}
                    >
                        <Plus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        {form.processing ? 'Creando…' : submitLabel}
                    </Btn>
                </DialogActions>
            </form>
        </ConfirmDialog>
    );
}
