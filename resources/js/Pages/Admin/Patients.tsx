import CreatePatientModal from '@/Components/Admin/CreatePatientModal';
import PatientAgendaModal from '@/Components/Admin/PatientAgendaModal';
import BookingDialog from '@/Components/Booking/BookingDialog';
import PickProfessionalDialog, { type ProfessionalOption } from '@/Components/Booking/PickProfessionalDialog';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import { Btn } from '@/Components/Form/Btn';
import PatientInfoModal from '@/Components/Patients/PatientInfoModal';
import { patientCatalogCriteria } from '@/Components/Search/catalogCriteria';
import CriterionCatalog from '@/Components/Search/CriterionCatalog';
import { TableRowActions } from '@/Components/Surfaces/DataTable';
import RequestSurgeryModal from '@/Components/Surgeries/RequestSurgeryModal';
import { hasPermission, Permission } from '@/lib/permissions';
import type { HealthInsurance, Paginated, PatientRecord, SharedData } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { CalendarCheck, CalendarDays, Stethoscope, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';

type Props = {
    patients: Paginated<PatientRecord>;
    healthInsurances: HealthInsurance[];
    professionals: ProfessionalOption[];
    filters: { q: string; health_insurance_id: string };
};

export default function AdminPatients({ patients: page, healthInsurances, professionals, filters }: Props) {
    const patients = page.data;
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

    const { url } = usePage();
    const criteria = useMemo(() => patientCatalogCriteria(healthInsurances), [healthInsurances]);

    return (
        <>
            <Head title="Pacientes" />
            <PageScreen
                actions={
                    <Btn type="button" onClick={() => setCreating(true)}>
                        <UserPlus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        Crear paciente
                    </Btn>
                }
                header={<PageHeader title="Pacientes" />}
            >
                <StageCard>
                    {/* d79: paso previo (nombre/DNI/correo u obra social); Refinar tiene el otro criterio. */}
                    <CriterionCatalog
                        path="/admin/pacientes"
                        url={url}
                        filters={filters}
                        criteria={criteria}
                        startTitle="¿Cómo querés buscar al paciente?"
                        page={page}
                        pageLabel="pacientes"
                        empty={hasFilters ? 'No hay pacientes con esos filtros.' : 'Todavía no hay pacientes.'}
                        table={{
                            label: 'Pacientes',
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
                                    /* d71: Ver = ficha; Acciones = agenda, asignar turno, solicitar cirugía (by permissions). */
                                    cell: (patient) => (
                                        <TableRowActions
                                            name={patient.name}
                                            view={{ onClick: () => setInfoId(patient.id) }}
                                            actions={[
                                                { key: 'agenda', label: 'Ver agenda', icon: CalendarDays, onSelect: () => setAgendaId(patient.id) },
                                                /* d106: sus turnos y cirugías futuros, en la página «Próximos». */
                                                {
                                                    key: 'upcoming',
                                                    label: 'Ver próximos',
                                                    icon: CalendarCheck,
                                                    onSelect: () => router.visit(`/patients/${patient.id}/proximos`),
                                                },
                                                ...(canAssign
                                                    ? [
                                                          {
                                                              key: 'assign',
                                                              label: 'Asignar turno',
                                                              icon: UserPlus,
                                                              onSelect: () => setAssigning(patient),
                                                          },
                                                      ]
                                                    : []),
                                                ...(canRequestSurgery
                                                    ? [
                                                          {
                                                              key: 'surgery',
                                                              label: 'Solicitar cirugía',
                                                              icon: Stethoscope,
                                                              onSelect: () => setRequesting(patient),
                                                          },
                                                      ]
                                                    : []),
                                            ]}
                                        />
                                    ),
                                },
                            ],
                        }}
                    />
                </StageCard>
            </PageScreen>
            {creating ? <CreatePatientModal onDismiss={() => setCreating(false)} /> : null}
            {infoId !== null ? <PatientInfoModal patientId={infoId} onDismiss={() => setInfoId(null)} /> : null}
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
