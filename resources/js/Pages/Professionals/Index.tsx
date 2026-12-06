import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import { ConfirmDialog, DialogActions } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import ProfessionalProfileFields from '@/Components/Professionals/ProfessionalProfileFields';
import { professionalCatalogCriteria } from '@/Components/Search/catalogCriteria';
import CriterionCatalog from '@/Components/Search/CriterionCatalog';
import { TableRowActions } from '@/Components/Surfaces/DataTable';
import { specialtyNames } from '@/lib/specialties';
import type { Paginated, ProfessionalRecord, Specialty } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { CalendarClock } from 'lucide-react';
import { useMemo, useState } from 'react';

type Props = {
    professionals: Paginated<ProfessionalRecord>;
    specialties: Specialty[];
    filters: { specialty_id: string; q: string };
};

export default function ProfessionalsIndex({ professionals: page, specialties, filters }: Props) {
    const professionals = page.data;
    const [info, setInfo] = useState<ProfessionalRecord | null>(null);
    const hasFilters = filters.q.trim() !== '' || (filters.specialty_id !== '' && filters.specialty_id !== 'all');

    const { url } = usePage();
    const criteria = useMemo(() => professionalCatalogCriteria(specialties), [specialties]);

    return (
        <>
            <Head title="Profesionales" />
            <PageScreen header={<PageHeader title="Profesionales" />}>
                <StageCard>
                    {/* d79: paso previo «¿Por qué querés buscar?» y Refinar con el otro criterio. */}
                    <CriterionCatalog
                        path="/paciente/profesionales"
                        url={url}
                        filters={filters}
                        criteria={criteria}
                        startTitle="¿Cómo querés buscar al profesional?"
                        allLabel="Todos los profesionales"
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
