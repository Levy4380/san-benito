import AppointmentDetailDialog from '@/Components/Appointments/AppointmentDetailDialog';
import AppointmentTable from '@/Components/Appointments/AppointmentTable';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import Empty from '@/Components/Surfaces/Empty';
import type { AppointmentRecord } from '@/types';
import { Head } from '@inertiajs/react';
import { useState } from 'react';

type Props = {
    appointments: AppointmentRecord[];
    backHref?: string;
    backLabel?: string;
};

export default function AppointmentHistory({ appointments, backHref = '/paciente/mis-turnos', backLabel = 'Mis turnos' }: Props) {
    const [openId, setOpenId] = useState<number | null>(null);
    const open = appointments.find((appointment) => appointment.id === openId) ?? null;

    return (
        <>
            <Head title="Historial de turnos" />
            <PageScreen header={<PageHeader title="Historial de turnos" crumbs={[{ label: backLabel, href: backHref }]} />}>
                <StageCard>
                    {appointments.length === 0 ? (
                        <Empty>No tenés turnos anteriores.</Empty>
                    ) : (
                        <AppointmentTable appointments={appointments} onOpen={setOpenId} />
                    )}
                </StageCard>
            </PageScreen>
            {open ? <AppointmentDetailDialog appointment={open} onDismiss={() => setOpenId(null)} /> : null}
        </>
    );
}
