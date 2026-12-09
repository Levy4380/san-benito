import AppointmentSearchPanel, { type AppointmentSearchProps } from '@/Components/Appointments/AppointmentSearchPanel';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import { Head } from '@inertiajs/react';

export default function ProfessionalAppointmentSearch(props: AppointmentSearchProps) {
    return (
        <>
            <Head title="Buscar turnos" />
            <PageScreen header={<PageHeader title="Mis turnos" crumbs={[{ label: 'Buscador' }]} />}>
                <AppointmentSearchPanel path="/profesional/buscar/mis-turnos" {...props} professionals={undefined} />
            </PageScreen>
        </>
    );
}
