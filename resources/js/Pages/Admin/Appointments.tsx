import AppointmentSearchPanel, { type AppointmentSearchProps } from '@/Components/Appointments/AppointmentSearchPanel';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import { Head } from '@inertiajs/react';

export default function AdminAppointments(props: AppointmentSearchProps) {
    return (
        <>
            <Head title="Buscar turnos" />
            <PageScreen header={<PageHeader title="Buscar turnos" description="Turnos pasados y futuros, más recientes primero." />}>
                <AppointmentSearchPanel path="/admin/buscar/turnos" {...props} professionals={props.professionals ?? []} />
            </PageScreen>
        </>
    );
}
