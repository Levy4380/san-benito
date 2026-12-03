import CreateNameModal from '@/Components/Admin/CreateNameModal';
import SettingsSection, { settingsRowActionClass, settingsRowDangerClass, settingsSubmitClass } from '@/Components/Admin/SettingsSection';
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
import { cn } from '@/lib/utils';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';

/** One super-admin name catalog (especialidades, obras sociales): copy and URLs only. */
export type NameCatalogKind = {
    title: string;
    singular: string;
    /** «especialidades» / «obras sociales», for sentences. */
    plural: string;
    pagePath: string;
    apiPath: string;
    /** Page subtitle: what the catalog is used for. */
    description: string;
    /** Who loses the link when an item is deleted. */
    unlinks: string;
};

export const SPECIALTIES: NameCatalogKind = {
    title: 'Especialidades',
    singular: 'especialidad',
    plural: 'especialidades',
    pagePath: '/admin/configuracion/especialidades',
    apiPath: '/specialties',
    description: 'Se asignan a cada profesional y se eligen al reservar.',
    unlinks: 'Los profesionales asignados se desvinculan; no se borran.',
};

export const HEALTH_INSURANCES: NameCatalogKind = {
    title: 'Obras sociales',
    singular: 'obra social',
    plural: 'obras sociales',
    pagePath: '/admin/configuracion/obras-sociales',
    apiPath: '/health-insurances',
    description: 'Cobertura del paciente y las que acepta cada profesional.',
    unlinks: 'Los profesionales y pacientes asignados se desvinculan; no se borran.',
};

export type NameCatalogItem = { id: number; name: string; professionals_count: number };

const countLabel = (count: number) => (count === 1 ? '1 profesional' : `${count} profesionales`);

export function NameCatalogList({ kind, items }: { kind: NameCatalogKind; items: NameCatalogItem[] }) {
    const { ask, dialog } = useConfirm();
    const [creating, setCreating] = useState(false);
    const createLabel = `Crear ${kind.singular}`;
    const description = kind.description;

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
                            <Empty>
                                Todavía no hay {kind.plural}. Usá «{createLabel}» para cargar la primera.
                            </Empty>
                        ) : (
                            <ResultList>
                                {items.map((item) => (
                                    <ListRow key={item.id} className="items-center">
                                        <span className="grid min-w-0 flex-1 gap-[0.15rem]">
                                            <strong className="truncate">{item.name}</strong>
                                            <span className="text-sm text-ink-2">{countLabel(item.professionals_count)}</span>
                                        </span>
                                        <span className="flex shrink-0 items-center gap-[0.45rem]">
                                            <Btn size="sm" variant="outline" className={settingsRowActionClass} asChild>
                                                <Link href={`${kind.pagePath}/${item.id}/editar`} aria-label={`Editar ${item.name}`} title="Editar">
                                                    <Pencil className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                                    <span className="max-md:sr-only">Editar</span>
                                                </Link>
                                            </Btn>
                                            <Btn
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                className={cn(settingsRowActionClass, settingsRowDangerClass)}
                                                aria-label={`Eliminar ${item.name}`}
                                                title="Eliminar"
                                                onClick={() => void remove(item)}
                                            >
                                                <Trash2 className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                                <span className="max-md:sr-only">Eliminar</span>
                                            </Btn>
                                        </span>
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
                        title={item.name}
                        description={`Editar ${kind.singular}: nombre y profesionales asociados.`}
                        backHref={kind.pagePath}
                        backLabel={kind.title}
                    />
                }
            >
                <StageCard>
                    <Results>
                        <form
                            className="grid min-h-0 flex-1 content-start gap-[var(--space-lg)] overflow-y-auto max-md:gap-[var(--space-md)]"
                            onSubmit={(event) => {
                                event.preventDefault();
                                form.patch(`${kind.apiPath}/${item.id}`);
                            }}
                        >
                            <SettingsSection title="Datos" className="md:max-w-[40rem]">
                                <Field label="Nombre" htmlFor="catalog_name" error={form.errors.name} flush>
                                    <TextInput
                                        id="catalog_name"
                                        value={form.data.name}
                                        onChange={(event) => form.setData('name', event.target.value)}
                                        required
                                    />
                                </Field>
                            </SettingsSection>
                            <SettingsSection
                                title="Profesionales"
                                description={`Quitar a alguien de esta ${kind.singular} no borra al profesional.`}
                                className="md:max-w-[40rem]"
                            >
                                <Field label="Profesionales asociados" htmlFor="professional_ids" error={form.errors.professional_ids} flush>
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
                            </SettingsSection>
                            <div className="grid border-t border-rule pt-[var(--space-md)] md:max-w-[40rem]">
                                <Btn type="submit" className={settingsSubmitClass} disabled={form.processing} aria-busy={form.processing}>
                                    <Save className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    {form.processing ? 'Guardando…' : 'Guardar'}
                                </Btn>
                            </div>
                        </form>
                    </Results>
                </StageCard>
            </PageScreen>
        </>
    );
}
