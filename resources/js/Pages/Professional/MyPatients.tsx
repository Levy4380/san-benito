import BookingDialog from '@/Components/Booking/BookingDialog';
import PageHeader, { ActionLabel } from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import { Btn } from '@/Components/Form/Btn';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import LinkPatientDialog from '@/Components/Patients/LinkPatientDialog';
import PatientInfoModal from '@/Components/Patients/PatientInfoModal';
import { patientCatalogCriteria } from '@/Components/Search/catalogCriteria';
import CriterionCatalog from '@/Components/Search/CriterionCatalog';
import { TableRowActions, type RowAction } from '@/Components/Surfaces/DataTable';
import { filterChips } from '@/Components/Surfaces/Filters';
import RequestSurgeryModal from '@/Components/Surgeries/RequestSurgeryModal';
import { hasPermission, Permission } from '@/lib/permissions';
import type { HealthInsurance, Paginated, PatientRecord, SharedData, Specialty } from '@/types';
import { Head, usePage } from '@inertiajs/react';
import { Link2, Stethoscope, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';

type Props = {
    patients: Paginated<PatientRecord>;
    healthInsurances: HealthInsurance[];
    specialties: Specialty[];
    filters: { q: string; health_insurance_id: string; specialty_id: string };
};

export default function MyPatients({ patients: page, healthInsurances, specialties, filters }: Props) {
    const patients = page.data;
    const [assigning, setAssigning] = useState<PatientRecord | null>(null);
    const [requesting, setRequesting] = useState<PatientRecord | null>(null);
    const [linkOpen, setLinkOpen] = useState(false);
    const user = usePage<SharedData>().props.auth.user;
    const professionalId = user?.professional_id ?? null;
    const canLink = hasPermission(user?.permissions, Permission.OwnPatientsLink);
    const canRequestSurgery = hasPermission(user?.permissions, Permission.OwnSurgeriesCreate);
    const [infoId, setInfoId] = useState<number | null>(null);
    const hasFilters =
        filters.q.trim() !== '' ||
        (filters.health_insurance_id !== '' && filters.health_insurance_id !== 'all') ||
        (filters.specialty_id !== '' && filters.specialty_id !== 'all');

    const { url } = usePage();
    const criteria = useMemo(() => patientCatalogCriteria(healthInsurances), [healthInsurances]);

    const patientRowActions = (patient: PatientRecord): RowAction[] => [
        { key: 'assign', label: 'Asignar turno', icon: UserPlus, onSelect: () => setAssigning(patient) },
        ...(canRequestSurgery ? [{ key: 'surgery', label: 'Solicitar cirugía', icon: Stethoscope, onSelect: () => setRequesting(patient) }] : []),
    ];

    return (
        <>
            <Head title="Mis pacientes" />
            <PageScreen
                header={
                    <PageHeader
                        title="Mis pacientes"
                        actions={
                            canLink ? (
                                <Btn type="button" onClick={() => setLinkOpen(true)}>
                                    <Link2 className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    <ActionLabel full="Vincular paciente" short="Vincular" />
                                </Btn>
                            ) : null
                        }
                    />
                }
            >
                <StageCard>
                    {/* d79: paso previo (nombre/DNI/correo u obra social); Refinar tiene el otro criterio. */}
                    <CriterionCatalog
                        path="/profesional/mis-pacientes"
                        url={url}
                        filters={filters}
                        criteria={criteria}
                        startTitle="¿Cómo querés buscar entre tus pacientes?"
                        allLabel="Todos los pacientes"
                        extraParams={['specialty_id']}
                        extraChips={filterChips({ specialty_id: filters.specialty_id }, [
                            {
                                name: 'specialty_id',
                                label: 'Especialidad',
                                options: specialties.map((item) => ({ value: String(item.id), label: item.name })),
                            },
                        ])}
                        page={page}
                        pageLabel="pacientes"
                        empty={hasFilters ? 'No hay pacientes con esos filtros.' : 'Todavía no tenés pacientes vinculados.'}
                        table={{
                            label: 'Mis pacientes',
                            rows: patients,
                            rowKey: (patient) => patient.id,
                            columns: [
                                { key: 'name', header: 'Nombre', primary: true, card: { avatar: true }, cell: (patient) => patient.name },
                                { key: 'dni', header: 'DNI', mono: true, fit: true, card: { prefix: 'DNI' }, cell: (patient) => patient.dni },
                                { key: 'health_insurance', header: 'Obra social', cell: (patient) => patient.health_insurance ?? 'Particular' },
                                {
                                    key: 'actions',
                                    header: 'Acciones',
                                    fit: true,
                                    /* d71: Ver = ficha; Acciones = asignar turno o solicitar cirugía. Vincular va en el header (d74). */
                                    cell: (patient) => (
                                        <TableRowActions
                                            name={patient.name}
                                            view={{ onClick: () => setInfoId(patient.id) }}
                                            actions={patientRowActions(patient)}
                                        />
                                    ),
                                },
                            ],
                        }}
                        extraRefine={
                            <Field label="Especialidad" htmlFor="filter_specialty_id" flush className="min-w-0">
                                <Combobox
                                    id="filter_specialty_id"
                                    name="specialty_id"
                                    defaultValue={filters.specialty_id || 'all'}
                                    options={[
                                        { value: 'all', label: 'Todas' },
                                        ...specialties.map((specialty) => ({
                                            value: String(specialty.id),
                                            label: specialty.name,
                                        })),
                                    ]}
                                />
                            </Field>
                        }
                    />
                </StageCard>
            </PageScreen>
            {linkOpen ? <LinkPatientDialog onDismiss={() => setLinkOpen(false)} /> : null}
            {infoId !== null ? <PatientInfoModal patientId={infoId} onDismiss={() => setInfoId(null)} /> : null}
            {assigning && professionalId ? (
                <BookingDialog
                    professionalId={professionalId}
                    patient={{ id: assigning.id, name: assigning.name, dni: assigning.dni }}
                    onDismiss={() => setAssigning(null)}
                />
            ) : null}
            {requesting ? (
                <RequestSurgeryModal
                    basePath="/profesional/cirugias"
                    hideProfessional
                    patient={{
                        id: requesting.id,
                        name: requesting.name,
                        dni: requesting.dni,
                        healthInsuranceName: requesting.health_insurance,
                    }}
                    onDismiss={() => setRequesting(null)}
                />
            ) : null}
        </>
    );
}
