import AppointmentSearchPanel, { type AppointmentSearchProps } from '@/Components/Appointments/AppointmentSearchPanel';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import { Head } from '@inertiajs/react';

/** Buscador › Mis turnos del paciente (d83): pasados y futuros, por Doctor, Fecha o Especialidad. */
export default function PatientAppointmentSearch(props: AppointmentSearchProps) {
    return (
        <>
            <Head title="Buscar mis turnos" />
            <PageScreen header={<PageHeader title="Mis turnos" crumbs={[{ label: 'Buscador' }]} />}>
                <AppointmentSearchPanel path="/paciente/buscar/mis-turnos" {...props} patients={undefined} />
            </PageScreen>
        </>
    );
}
