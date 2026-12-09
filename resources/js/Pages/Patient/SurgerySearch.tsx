import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import type { SearchCriterion } from '@/Components/Search/SearchCriteria';
import SurgerySearchPanel from '@/Components/Search/SurgerySearchPanel';
import SurgeryDetailDialog from '@/Components/Surgeries/SurgeryDetailDialog';
import type { HealthInsurance, Paginated, ProfessionalRecord, Specialty, SurgeryRecord } from '@/types';
import { Head } from '@inertiajs/react';
import { useState } from 'react';

type Props = {
    surgeries: Paginated<SurgeryRecord>;
    filters: {
        q: string;
        specialty_id: number | null;
        professional_id: number | null;
        health_insurance_id: number | string | null;
        status: string | null;
        date: string | null;
    };
    by: SearchCriterion | null;
    professionals: ProfessionalRecord[];
    specialties: Specialty[];
    healthInsurances: HealthInsurance[];
};

/** The patient only reads their cirugías: no workflow actions. */
const READ_ONLY = { canMarkRequested: false, canApprove: false, canSchedule: false };

/** Buscador › Mis cirugías del paciente (d83): pasadas y futuras, por Doctor, Fecha o Especialidad. */
export default function PatientSurgerySearch({ surgeries, filters, by, professionals, specialties, healthInsurances }: Props) {
    const [openId, setOpenId] = useState<number | null>(null);
    const open = surgeries.data.find((surgery) => surgery.id === openId) ?? null;

    return (
        <>
            <Head title="Buscar mis cirugías" />
            <PageScreen header={<PageHeader title="Mis cirugías" crumbs={[{ label: 'Buscador' }]} />}>
                <StageCard>
                    <SurgerySearchPanel
                        ownPatient
                        path="/paciente/buscar/mis-cirugias"
                        includeProfessional
                        surgeries={surgeries}
                        filters={filters}
                        by={by}
                        professionals={professionals}
                        specialties={specialties}
                        healthInsurances={healthInsurances}
                        onOpen={setOpenId}
                        basePath="/paciente/buscar/mis-cirugias"
                        rowActions={READ_ONLY}
                    />
                </StageCard>
            </PageScreen>
            {open ? <SurgeryDetailDialog surgery={open} section="search" onDismiss={() => setOpenId(null)} {...READ_ONLY} /> : null}
        </>
    );
}
