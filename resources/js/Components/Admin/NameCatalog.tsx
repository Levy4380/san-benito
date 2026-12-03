import CreateNameModal from '@/Components/Admin/CreateNameModal';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import { useConfirm } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import TextInput from '@/Components/Form/TextInput';
import Empty from '@/Components/Surfaces/Empty';
import ListRow from '@/Components/Surfaces/ListRow';
import Results, { ResultList } from '@/Components/Surfaces/Results';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';

/** One super-admin name catalog (especialidades, obras sociales): copy and URLs only. */
export type NameCatalogKind = {
    title: string;
    singular: string;
    /** «especialidades» / «obras sociales», for sentences. */
    plural: string;
    pagePath: string;
    apiPath: string;
    /** Who loses the link when an item is deleted. */
    unlinks: string;
};

export const SPECIALTIES: NameCatalogKind = {
    title: 'Especialidades',
    singular: 'especialidad',
    plural: 'especialidades',
    pagePath: '/admin/configuracion/especialidades',
    apiPath: '/specialties',
    unlinks: 'Los profesionales asignados se desvinculan; no se borran.',
};

export const HEALTH_INSURANCES: NameCatalogKind = {
    title: 'Obras sociales',
    singular: 'obra social',
    plural: 'obras sociales',
    pagePath: '/admin/configuracion/obras-sociales',
    apiPath: '/health-insurances',
    unlinks: 'Los profesionales y pacientes asignados se desvinculan; no se borran.',
};

export type NameCatalogItem = { id: number; name: string; professionals_count: number };

const countLabel = (count: number) => (count === 1 ? '1 profesional' : `${count} profesionales`);

export function NameCatalogList({ kind, items }: { kind: NameCatalogKind; items: NameCatalogItem[] }) {
    const { ask, dialog } = useConfirm();
    const [creating, setCreating] = useState(false);
    const createLabel = `Crear ${kind.singular}`;
    const description = `Catálogo de ${kind.plural}. Solo super admin.`;

    const remove = async (item: NameCatalogItem) => {
        const ok = await ask({
            title: `Eliminar ${kind.singular}`,
            message: item.professionals_count > 0 ? `¿Eliminar ${item.name}? ${kind.unlinks}` : `¿Eliminar ${item.name}?`,
            confirmLabel: 'Eliminar',
            danger: true,
        });

        if (ok) {
            router.delete(`${kind.apiPath}/${item.id}`, { preserveScroll: true });
        }
    };

    return (
        <>
            <Head title={kind.title} />
            <PageScreen
                header={
                    <PageHeader
                        title={kind.title}
                        description={description}
                        backHref="/admin/configuracion"
                        backLabel="Configuración"
                        actions={
                            <Btn type="button" onClick={() => setCreating(true)}>
                                <Plus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                {createLabel}
                            </Btn>
                        }
                    />
                }
            >
                <StageCard>
                    <Results>
                        {items.length === 0 ? (
                            <Empty>Todavía no hay {kind.plural}.</Empty>
                        ) : (
                            <ResultList>
                                {items.map((item) => (
                                    <ListRow key={item.id} className="max-md:flex-wrap">
                                        <strong className="min-w-0 flex-1 truncate">{item.name}</strong>
                                        <span className="text-ink-2 text-sm">{countLabel(item.professionals_count)}</span>
                                        <Btn size="sm" variant="outline" asChild>
                                            <Link href={`${kind.pagePath}/${item.id}/editar`} aria-label={`Editar ${item.name}`}>
                                                Editar
                                            </Link>
                                        </Btn>
                                        <Btn
                                            type="button"
                                            variant="danger"
                                            size="sm"
                                            aria-label={`Eliminar ${item.name}`}
                                            onClick={() => void remove(item)}
                                        >
                                            <Trash2 className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                            Eliminar
                                        </Btn>
                                    </ListRow>
                                ))}
                            </ResultList>
                        )}
                    </Results>
                </StageCard>
            </PageScreen>
            {dialog}
            {creating ? (
                <CreateNameModal
                    title={createLabel}
                    message={description}
                    submitLabel={createLabel}
                    loadUrl={`${kind.pagePath}/crear`}
                    storeUrl={kind.apiPath}
                    onDismiss={() => setCreating(false)}
                />
            ) : null}
        </>
    );
}

export type NameCatalogProfessional = { id: number; name: string; assigned: boolean };

export function NameCatalogEdit({
    kind,
    item,
    professionals,
}: {
    kind: NameCatalogKind;
    item: { id: number; name: string };
    professionals: NameCatalogProfessional[];
}) {
    const form = useForm({
        name: item.name,
        professional_ids: professionals.filter((professional) => professional.assigned).map((professional) => professional.id),
    });

    return (
        <>
            <Head title={item.name} />
            <PageScreen
                header={
                    <PageHeader
                        title={`Editar ${kind.singular}`}
                        description="Nombre y profesionales asociados."
                        backHref={kind.pagePath}
                        backLabel={kind.title}
                    />
                }
            >
                <StageCard>
                    <Results className="gap-[var(--space-md)]">
                        <form
                            className="grid min-h-0 flex-1 content-start overflow-auto"
                            onSubmit={(event) => {
                                event.preventDefault();
                                form.patch(`${kind.apiPath}/${item.id}`);
                            }}
                        >
                            <Field label="Nombre" htmlFor="catalog_name" error={form.errors.name}>
                                <TextInput
                                    id="catalog_name"
                                    value={form.data.name}
                                    onChange={(event) => form.setData('name', event.target.value)}
                                    required
                                />
                            </Field>
                            <Field label="Profesionales" htmlFor="professional_ids" error={form.errors.professional_ids}>
                                <Combobox
                                    id="professional_ids"
                                    multiple
                                    value={form.data.professional_ids.map(String)}
                                    placeholder="Elegí profesionales"
                                    searchLabel="Buscar profesional"
                                    empty="Todavía no hay profesionales."
                                    emptyFiltered="No hay profesionales con ese nombre."
                                    onChange={(values) => form.setData('professional_ids', values.map(Number))}
                                    options={professionals.map((professional) => ({
                                        value: String(professional.id),
                                        label: professional.name,
                                    }))}
                                />
                            </Field>
                            <Btn type="submit" disabled={form.processing} aria-busy={form.processing}>
                                <Save className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                {form.processing ? 'Guardando…' : 'Guardar'}
                            </Btn>
                        </form>
                    </Results>
                </StageCard>
            </PageScreen>
        </>
    );
}
