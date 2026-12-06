import CreateProfessionalModal from '@/Components/Admin/CreateProfessionalModal';
import ProfessionalInfoModal from '@/Components/Admin/ProfessionalInfoModal';
import BookingDialog from '@/Components/Booking/BookingDialog';
import PageHeader, { ActionLabel } from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import { Btn } from '@/Components/Form/Btn';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import SearchInput from '@/Components/Form/SearchInput';
import Catalog from '@/Components/Surfaces/Catalog';
import { TableRowActions } from '@/Components/Surfaces/DataTable';
import { filterChips, type FilterValues } from '@/Components/Surfaces/Filters';
import RequestSurgeryModal from '@/Components/Surgeries/RequestSurgeryModal';
import { hasPermission, Permission } from '@/lib/permissions';
import { specialtyNames } from '@/lib/specialties';
import type { Paginated, ProfessionalRecord, SharedData, Specialty } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { CalendarDays, Stethoscope, UserPlus } from 'lucide-react';
import { useState } from 'react';

type Props = {
    professionals: Paginated<ProfessionalRecord>;
    specialties: Specialty[];
    filters: { specialty_id: string; q: string };
};

function queryId(key: string, url: string): number | null {
    const value = new URLSearchParams(url.split('?')[1] ?? '').get(key);
    if (!value || !/^\d+$/.test(value)) {
        return null;
    }

    return Number(value);
}

export default function AdminProfessionals({ professionals: professionalPage, specialties, filters }: Props) {
    const professionals = professionalPage.data;
    const page = usePage<SharedData>();
    const permissions = page.props.auth.user?.permissions;
    const canAssign = hasPermission(permissions, Permission.AppointmentsAssign);
    const canRequestSurgery = hasPermission(permissions, Permission.SurgeriesCreate);
    const [assigningId, setAssigningId] = useState<number | null>(null);
    const [requestingId, setRequestingId] = useState<number | null>(null);
    const [creating, setCreating] = useState(false);
    const [infoId, setInfoId] = useState<number | null>(() => queryId('info', page.url));
    const hasFilters = filters.q.trim() !== '' || (filters.specialty_id !== '' && filters.specialty_id !== 'all');

    const info = professionals.find((professional) => professional.id === infoId) ?? null;
    /* d62: the agenda of a professional is a full page now, not a modal. */
    const openAgenda = (id: number) => router.visit(`/admin/profesionales/${id}/agenda`);

    const catalogQuery = () => {
        const data: FilterValues = {};
        if (filters.q.trim() !== '') {
            data.q = filters.q;
        }
        if (filters.specialty_id !== '' && filters.specialty_id !== 'all') {
            data.specialty_id = filters.specialty_id;
        }
        return data;
    };

    const clearModalQuery = () => {
        if (queryId('info', page.url) === null) {
            return;
        }
        router.get('/admin/profesionales', catalogQuery(), { preserveState: true, replace: true });
    };

    const apply = (data: FilterValues) => {
        router.get('/admin/profesionales', data, { preserveState: true });
    };

    return (
        <>
            <Head title="Profesionales" />
            <PageScreen
                header={
                    <PageHeader
                        title="Profesionales"
                        actions={
                            <Btn type="button" onClick={() => setCreating(true)}>
                                <UserPlus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                <ActionLabel full="Crear profesional" short="Crear" />
                            </Btn>
                        }
                    />
                }
            >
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
                        page={professionalPage}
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
                                { key: 'license', header: 'Matrícula', mono: true, fit: true, cell: (professional) => professional.license_number },
                                { key: 'specialties', header: 'Especialidades', cell: (professional) => specialtyNames(professional.specialties) },
                                {
                                    key: 'actions',
                                    header: 'Acciones',
                                    fit: true,
                                    /* d71: Ver = ficha; Acciones = agenda, asignar turno, solicitar cirugía (patient picked inside, d67). */
                                    cell: (professional) => (
                                        <TableRowActions
                                            name={professional.display_name}
                                            view={{ onClick: () => setInfoId(professional.id) }}
                                            actions={[
                                                {
                                                    key: 'agenda',
                                                    label: 'Ver agenda',
                                                    icon: CalendarDays,
                                                    onSelect: () => openAgenda(professional.id),
                                                },
                                                ...(canAssign
                                                    ? [
                                                          {
                                                              key: 'assign',
                                                              label: 'Asignar turno',
                                                              icon: UserPlus,
                                                              onSelect: () => setAssigningId(professional.id),
                                                          },
                                                      ]
                                                    : []),
                                                ...(canRequestSurgery
                                                    ? [
                                                          {
                                                              key: 'surgery',
                                                              label: 'Solicitar cirugía',
                                                              icon: Stethoscope,
                                                              onSelect: () => setRequestingId(professional.id),
                                                          },
                                                      ]
                                                    : []),
                                            ]}
                                        />
                                    ),
                                },
                            ],
                        }}
                        primary={<SearchInput id="q" name="q" label="Buscar profesional" defaultValue={filters.q} placeholder="Buscar por nombre" />}
                        advanced={
                            <Field label="Especialidad" htmlFor="filter_specialty_id" flush className="min-w-0">
                                <Combobox
                                    id="filter_specialty_id"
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
            {assigningId !== null ? <BookingDialog professionalId={assigningId} onDismiss={() => setAssigningId(null)} /> : null}
            {requestingId !== null ? <RequestSurgeryModal professionalId={requestingId} onDismiss={() => setRequestingId(null)} /> : null}
            {creating ? <CreateProfessionalModal onDismiss={() => setCreating(false)} /> : null}
            {info ? (
                <ProfessionalInfoModal
                    professional={info}
                    specialties={specialties}
                    onDismiss={() => {
                        setInfoId(null);
                        clearModalQuery();
                    }}
                />
            ) : null}
        </>
    );
}
