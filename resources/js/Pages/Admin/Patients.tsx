import CreatePatientModal from '@/Components/Admin/CreatePatientModal';
import PatientAgendaModal from '@/Components/Admin/PatientAgendaModal';
import BookingDialog from '@/Components/Booking/BookingDialog';
import PickProfessionalDialog, { type ProfessionalOption } from '@/Components/Booking/PickProfessionalDialog';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import { Btn } from '@/Components/Form/Btn';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import SearchInput from '@/Components/Form/SearchInput';
import PatientInfoModal from '@/Components/Patients/PatientInfoModal';
import Catalog from '@/Components/Surfaces/Catalog';
import { CatalogActionButton } from '@/Components/Surfaces/CatalogCard';
import { TableActions, TableRecordButtons } from '@/Components/Surfaces/DataTable';
import type { FilterValues } from '@/Components/Surfaces/Filters';
import RequestSurgeryModal from '@/Components/Surgeries/RequestSurgeryModal';
import { hasPermission, Permission } from '@/lib/permissions';
import type { HealthInsurance, PatientRecord, SharedData } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';

type Props = {
    patients: PatientRecord[];
    healthInsurances: HealthInsurance[];
    professionals: ProfessionalOption[];
    filters: { q: string; health_insurance_id: string };
};

export default function AdminPatients({ patients, healthInsurances, professionals, filters }: Props) {
    const [creating, setCreating] = useState(false);
    const [infoId, setInfoId] = useState<number | null>(null);
    const [agendaId, setAgendaId] = useState<number | null>(null);
    const [assigning, setAssigning] = useState<PatientRecord | null>(null);
    const [bookingWith, setBookingWith] = useState<number | null>(null);
    const [requesting, setRequesting] = useState<PatientRecord | null>(null);
    const permissions = usePage<SharedData>().props.auth.user?.permissions;
    const canAssign = hasPermission(permissions, Permission.AppointmentsAssign);
    const canRequestSurgery = hasPermission(permissions, Permission.SurgeriesCreate);
    const hasFilters = filters.q.trim() !== '' || (filters.health_insurance_id !== '' && filters.health_insurance_id !== 'all');

    const agenda = patients.find((patient) => patient.id === agendaId) ?? null;

    const apply = (data: FilterValues) => {
        router.get('/admin/pacientes', data, { preserveState: true });
    };

    return (
        <>
            <Head title="Pacientes" />
            <PageScreen
                header={
                    <PageHeader
                        title="Pacientes"
                        actions={
                            <Btn type="button" onClick={() => setCreating(true)}>
                                <UserPlus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                Crear paciente
                            </Btn>
                        }
                    />
                }
            >
                <StageCard>
                    <Catalog
                        applied={{ health_insurance_id: filters.health_insurance_id || 'all' }}
                        onApply={apply}
                        empty={hasFilters ? 'No hay pacientes con esos filtros.' : 'Todavía no hay pacientes.'}
                        items={patients.map((patient) => ({
                            key: patient.id,
                            title: patient.name,
                            chip: { label: patient.health_insurance ?? 'Particular' },
                            meta: `DNI ${patient.dni}`,
                            metaMono: true,
                            actions: [
                                { kind: 'info', name: patient.name, onClick: () => setInfoId(patient.id) },
                                { kind: 'agenda', name: patient.name, onClick: () => setAgendaId(patient.id) },
                            ],
                        }))}
                        table={{
                            label: 'Pacientes',
                            rows: patients,
                            rowKey: (patient) => patient.id,
                            columns: [
                                {
                                    key: 'record',
                                    header: 'Ficha y agenda',
                                    srHeader: true,
                                    fit: true,
                                    cell: (patient) => (
                                        <TableRecordButtons
                                            name={patient.name}
                                            onInfo={() => setInfoId(patient.id)}
                                            onAgenda={() => setAgendaId(patient.id)}
                                        />
                                    ),
                                },
                                { key: 'name', header: 'Nombre', primary: true, cell: (patient) => patient.name },
                                { key: 'dni', header: 'DNI', mono: true, fit: true, cell: (patient) => patient.dni },
                                { key: 'health_insurance', header: 'Obra social', cell: (patient) => patient.health_insurance ?? 'Particular' },
                                ...(canAssign || canRequestSurgery
                                    ? [
                                          {
                                              key: 'actions',
                                              header: 'Acciones',
                                              fit: true,
                                              cell: (patient: PatientRecord) => (
                                                  <TableActions>
                                                      {canAssign ? (
                                                          <CatalogActionButton
                                                              action={{ kind: 'assign', onClick: () => setAssigning(patient) }}
                                                              full
                                                          />
                                                      ) : null}
                                                      {canRequestSurgery ? (
                                                          <CatalogActionButton
                                                              action={{ kind: 'surgery', name: patient.name, onClick: () => setRequesting(patient) }}
                                                              full
                                                          />
                                                      ) : null}
                                                  </TableActions>
                                              ),
                                          },
                                      ]
                                    : []),
                            ],
                        }}
                        primary={<SearchInput id="q" name="q" label="Buscar paciente" defaultValue={filters.q} placeholder="Nombre, DNI o correo" />}
                        advanced={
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
                        }
                    />
                </StageCard>
            </PageScreen>
            {creating ? <CreatePatientModal onDismiss={() => setCreating(false)} /> : null}
            {infoId !== null ? (
                <PatientInfoModal
                    patientId={infoId}
                    onDismiss={() => setInfoId(null)}
                    onOpenAgenda={() => {
                        setAgendaId(infoId);
                        setInfoId(null);
                    }}
                />
            ) : null}
            {assigning && bookingWith === null ? (
                <PickProfessionalDialog
                    patientName={assigning.name}
                    professionals={professionals}
                    onPick={setBookingWith}
                    onDismiss={() => setAssigning(null)}
                />
            ) : null}
            {assigning && bookingWith !== null ? (
                <BookingDialog
                    professionalId={bookingWith}
                    patient={{ id: assigning.id, name: assigning.name, dni: assigning.dni }}
                    onDismiss={() => {
                        setAssigning(null);
                        setBookingWith(null);
                    }}
                />
            ) : null}
            {requesting ? (
                <RequestSurgeryModal
                    patient={{
                        id: requesting.id,
                        name: requesting.name,
                        dni: requesting.dni,
                        healthInsuranceName: requesting.health_insurance,
                    }}
                    onDismiss={() => setRequesting(null)}
                />
            ) : null}
            {agenda ? <PatientAgendaModal patientId={agenda.id} name={agenda.name} onDismiss={() => setAgendaId(null)} /> : null}
        </>
    );
}
