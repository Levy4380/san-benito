import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import SearchInput from '@/Components/Form/SearchInput';
import ProfessionalProfileFields from '@/Components/Professionals/ProfessionalProfileFields';
import Catalog from '@/Components/Surfaces/Catalog';
import { TableRowActions } from '@/Components/Surfaces/DataTable';
import { filterChips, type FilterValues } from '@/Components/Surfaces/Filters';
import { specialtyNames } from '@/lib/specialties';
import type { Paginated, ProfessionalRecord, Specialty } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { CalendarClock } from 'lucide-react';
import { useState } from 'react';

type Props = {
    professionals: Paginated<ProfessionalRecord>;
    specialties: Specialty[];
    filters: { specialty_id: string; q: string };
};

export default function ProfessionalsIndex({ professionals: page, specialties, filters }: Props) {
    const professionals = page.data;
    const [info, setInfo] = useState<ProfessionalRecord | null>(null);
    const hasFilters = filters.q.trim() !== '' || (filters.specialty_id !== '' && filters.specialty_id !== 'all');

    const apply = (data: FilterValues) => {
        router.get('/paciente/profesionales', data, { preserveState: true });
    };

    return (
        <>
            <Head title="Profesionales" />
            <PageScreen header={<PageHeader title="Profesionales" />}>
                <StageCard>
                    <Catalog
                        applied={{ specialty_id: filters.specialty_id || 'all' }}
                        chips={filterChips({ specialty_id: filters.specialty_id }, [
                            {
                                name: 'specialty_id',
                                label: 'Especialidad',
                                clear: 'all',
                                options: specialties.map((item) => ({ value: String(item.id), label: item.name })),
                            },
                        ])}
                        onApply={apply}
                        page={page}
                        pageLabel="profesionales"
                        empty={hasFilters ? 'No hay profesionales con esos filtros.' : 'Todavía no hay profesionales.'}
                        table={{
                            label: 'Profesionales',
                            rows: professionals,
                            rowKey: (professional) => professional.id,
                            columns: [
                                {
                                    key: 'name',
                                    header: 'Nombre',
                                    primary: true,
                                    card: { avatar: true },
                                    cell: (professional) => professional.display_name,
                                },
                                { key: 'specialties', header: 'Especialidades', cell: (professional) => specialtyNames(professional.specialties) },
                                {
                                    key: 'actions',
                                    header: 'Acciones',
                                    fit: true,
                                    /* d71: Ver = ficha; Acciones = ver turnos libres. */
                                    cell: (professional) => (
                                        <TableRowActions
                                            name={professional.display_name}
                                            view={{ onClick: () => setInfo(professional) }}
                                            actions={[
                                                {
                                                    key: 'slots',
                                                    label: 'Ver turnos',
                                                    icon: CalendarClock,
                                                    onSelect: () => router.visit(`/paciente/profesionales/${professional.id}/horarios`),
                                                },
                                            ]}
                                        />
                                    ),
                                },
                            ],
                        }}
                        primary={<SearchInput id="q" name="q" label="Buscar profesional" defaultValue={filters.q} placeholder="Buscar por nombre" />}
                        advanced={
                            <Field label="Especialidad" htmlFor="specialty_id" flush className="min-w-0">
                                <Combobox
                                    id="specialty_id"
                                    name="specialty_id"
                                    defaultValue={filters.specialty_id || 'all'}
                                    options={[
                                        { value: 'all', label: 'Todas' },
                                        ...specialties.map((specialty) => ({ value: String(specialty.id), label: specialty.name })),
                                    ]}
                                />
                            </Field>
                        }
                    />
                </StageCard>
            </PageScreen>
            {info ? (
                <ConfirmDialog title={info.display_name} onDismiss={() => setInfo(null)} kind="info">
                    <ProfessionalProfileFields professional={info} />
                    <DialogActions>
                        <Btn asChild>
                            <Link href={`/paciente/profesionales/${info.id}/horarios`}>
                                <CalendarClock className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                Ver turnos
                            </Link>
                        </Btn>
                    </DialogActions>
                </ConfirmDialog>
            ) : null}
        </>
    );
}
