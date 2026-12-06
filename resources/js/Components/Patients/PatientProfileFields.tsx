import { ProfileField, ProfileFields } from '@/Components/Common/DetailList';
import type { PatientRecord } from '@/types';
import type { ReactNode } from 'react';

type Props = {
    patient: PatientRecord;
    /** «Editar» next to Obra social (staff that may change it, d71). */
    healthInsuranceAction?: ReactNode;
    className?: string;
};

/** Patient profile (Mis pacientes, admin Pacientes page and info modal): same fields, same order. */
export default function PatientProfileFields({ patient, healthInsuranceAction, className }: Props) {
    return (
        <ProfileFields className={className}>
            <ProfileField label="Nombre" value={patient.name} />
            <ProfileField label="DNI" value={patient.dni} />
            <ProfileField label="Fecha de nacimiento" value={patient.birth_date} />
            <ProfileField label="Teléfono" value={patient.phone ?? '—'} />
            <ProfileField label="Correo" value={patient.email || '—'} />
            <ProfileField label="Domicilio" value={patient.address || '—'} />
            <ProfileField label="Obra social" value={patient.health_insurance ?? 'Particular'} action={healthInsuranceAction} />
            {patient.health_insurance ? <ProfileField label="Número de afiliado" value={patient.affiliate_number || '—'} /> : null}
        </ProfileFields>
    );
}
