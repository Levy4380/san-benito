import AppointmentSearchPanel, { type AppointmentSearchProps } from '@/Components/Appointments/AppointmentSearchPanel';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import { Head } from '@inertiajs/react';

export default function ProfessionalAppointmentSearch(props: AppointmentSearchProps) {
    return (
        <>
            <Head title="Buscar turnos" />
            <PageScreen
                header={
                    <PageHeader
                        title="Buscar turnos"
                        description="Tus turnos pasados y futuros, más recientes primero."
                        backHref="/profesional/agenda"
                        backLabel="Mi agenda"
                    />
                }
            >
                <AppointmentSearchPanel path="/profesional/buscar/mis-turnos" {...props} professionals={undefined} />
            </PageScreen>
        </>
    );
}
