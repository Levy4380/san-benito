import BookingDialog from '@/Components/Booking/BookingDialog';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import SearchInput from '@/Components/Form/SearchInput';
import PatientInfoModal from '@/Components/Patients/PatientInfoModal';
import Catalog, { type CatalogAction } from '@/Components/Surfaces/Catalog';
import { TableActionGrid } from '@/Components/Surfaces/DataTable';
import type { FilterValues } from '@/Components/Surfaces/Filters';
import RequestSurgeryModal from '@/Components/Surgeries/RequestSurgeryModal';
import { hasPermission, Permission } from '@/lib/permissions';
import type { HealthInsurance, PatientRecord, SharedData, Specialty } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { useState } from 'react';

type Props = {
    patients: PatientRecord[];
    candidates: PatientRecord[];
    healthInsurances: HealthInsurance[];
    specialties: Specialty[];
    filters: { q: string; health_insurance_id: string; specialty_id: string };
};

type Row = { patient: PatientRecord; linked: boolean };

/** Person card (d54): health insurance chip, DNI under the name. */
function patientCard(patient: PatientRecord) {
    return { chip: { label: patient.health_insurance ?? 'Particular' }, meta: `DNI ${patient.dni}`, metaMono: true };
}

export default function MyPatients({ patients, candidates, healthInsurances, specialties, filters }: Props) {
    const [assigning, setAssigning] = useState<PatientRecord | null>(null);
    const [requesting, setRequesting] = useState<PatientRecord | null>(null);
    const [linking, setLinking] = useState<number | null>(null);
    const user = usePage<SharedData>().props.auth.user;
    const professionalId = user?.professional_id ?? null;
    const canRequestSurgery = hasPermission(user?.permissions, Permission.OwnSurgeriesCreate);
    const [infoId, setInfoId] = useState<number | null>(null);
    const hasFilters =
        filters.q.trim() !== '' ||
        (filters.health_insurance_id !== '' && filters.health_insurance_id !== 'all') ||
        (filters.specialty_id !== '' && filters.specialty_id !== 'all');
    const linkedIds = new Set(patients.map((patient) => patient.id));
    const toLink = candidates.filter((patient) => !linkedIds.has(patient.id));

    const apply = (data: FilterValues) => {
        router.get('/profesional/mis-pacientes', data, { preserveState: true });
    };

    const linkAction = (patient: PatientRecord): CatalogAction => ({
        kind: 'link',
        pending: linking === patient.id,
        onClick: () => {
            if (linking !== null) {
                return;
            }
            router.post(
                '/my-patients',
                { patient_id: patient.id },
                { preserveScroll: true, onStart: () => setLinking(patient.id), onFinish: () => setLinking(null) },
            );
        },
    });

    /* Asignar (turno or sobreturno, d66) and Solicitar (cirugía, with own.surgeries.create). */
    const patientActions = (patient: PatientRecord): CatalogAction[] => [
        { kind: 'assign', short: true, onClick: () => setAssigning(patient) },
        ...(canRequestSurgery ? [{ kind: 'surgery' as const, name: patient.name, onClick: () => setRequesting(patient) }] : []),
    ];

    const rows: Row[] = [...toLink.map((patient) => ({ patient, linked: false })), ...patients.map((patient) => ({ patient, linked: true }))];

    const items = rows.map(({ patient, linked }) => ({
        key: linked ? patient.id : `link-${patient.id}`,
        title: patient.name,
        ...patientCard(patient),
        /* Linked: Ficha, Asignar and Solicitar; still to link: Vincular. */
        actions: linked
            ? [{ kind: 'info' as const, name: patient.name, label: 'Ficha', onClick: () => setInfoId(patient.id) }, ...patientActions(patient)]
            : [linkAction(patient)],
    }));

    return (
        <>
            <Head title="Mis pacientes" />
            <PageScreen header={<PageHeader title="Mis pacientes" />}>
                <StageCard>
                    <Catalog
                        applied={{
                            health_insurance_id: filters.health_insurance_id || 'all',
                            specialty_id: filters.specialty_id || 'all',
                        }}
                        onApply={apply}
                        empty={hasFilters ? 'No hay pacientes con esos filtros.' : 'Todavía no tenés pacientes vinculados.'}
                        items={items}
                        table={{
                            label: 'Mis pacientes',
                            rows,
                            rowKey: ({ patient, linked }) => (linked ? patient.id : `link-${patient.id}`),
                            columns: [
                                {
                                    key: 'actions',
                                    header: 'Acciones',
                                    fit: true,
                                    /* No patient agendas for a professional: «Ver ficha» alone fills its column (d67). */
                                    cell: ({ patient, linked }) => (
                                        <TableActionGrid
                                            columns={
                                                linked
                                                    ? [
                                                          [
                                                              {
                                                                  kind: 'info',
                                                                  name: patient.name,
                                                                  label: 'Ver ficha',
                                                                  onClick: () => setInfoId(patient.id),
                                                              },
                                                          ],
                                                          patientActions(patient),
                                                      ]
                                                    : [[linkAction(patient)]]
                                            }
                                        />
                                    ),
                                },
                                { key: 'name', header: 'Nombre', primary: true, cell: ({ patient }) => patient.name },
                                { key: 'dni', header: 'DNI', mono: true, fit: true, cell: ({ patient }) => patient.dni },
                                { key: 'health_insurance', header: 'Obra social', cell: ({ patient }) => patient.health_insurance ?? 'Particular' },
                            ],
                        }}
                        primary={<SearchInput id="q" name="q" label="Buscar paciente" defaultValue={filters.q} placeholder="Nombre, DNI o correo" />}
                        advanced={
                            <>
                                <Field label="Obra social" htmlFor="filter_health_insurance_id" flush className="min-w-0">
                                    <Combobox
                                        id="filter_health_insurance_id"
                                        name="health_insurance_id"
                                        defaultValue={filters.health_insurance_id || 'all'}
                                        options={[
                                            { value: 'all', label: 'Todas' },
                                            ...healthInsurances.map((healthInsurance) => ({
                                                value: String(healthInsurance.id),
                                                label: healthInsurance.name,
                                            })),
                                        ]}
                                    />
                                </Field>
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
                            </>
                        }
                    />
                </StageCard>
            </PageScreen>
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
