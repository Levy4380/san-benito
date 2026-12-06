import { DetailBlock, DetailBlocks, DetailValue, type DetailRow } from '@/Components/Common/DetailList';
import type { PatientRecord } from '@/types';
import type { ReactNode } from 'react';

type Props = {
    patient: PatientRecord;
    /** «Editar» next to Obra social (staff that may change it, d71). */
    healthInsuranceAction?: ReactNode;
    className?: string;
};

/** `YYYY-MM-DD…` → `DD/MM/YYYY`. */
function birthDate(value: string | null | undefined): string {
    const match = value ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null;

    return match ? `${match[3]}/${match[2]}/${match[1]}` : value || '—';
}

/**
 * Ficha del paciente (d76): compact «label value» blocks like «Detalle de la cirugía» — Paciente, Contacto,
 * Cobertura — instead of one large field per row.
 */
export default function PatientProfileFields({ patient, healthInsuranceAction, className }: Props) {
    const coverage: DetailRow[] = [
        ['Obra social', <DetailValue key="insurance" value={patient.health_insurance ?? 'Particular'} action={healthInsuranceAction} />],
    ];

    if (patient.health_insurance) {
        coverage.push([
            'N.º de afiliado / credencial',
            <span key="affiliate" className="font-mono">
                {patient.affiliate_number || '—'}
            </span>,
        ]);
    }

    return (
        <DetailBlocks className={className}>
            <DetailBlock
                title="Paciente"
                rows={[
                    ['Nombre', patient.name],
                    [
                        'DNI',
                        <span key="dni" className="font-mono">
                            {patient.dni}
                        </span>,
                    ],
                    ['Nacimiento', birthDate(patient.birth_date)],
                ]}
            />
            <DetailBlock
                title="Contacto"
                rows={[
                    ['Teléfono', patient.phone || '—'],
                    ['Correo', patient.email || '—'],
                    ['Domicilio', patient.address || '—'],
                ]}
            />
            <DetailBlock title="Cobertura" rows={coverage} />
        </DetailBlocks>
    );
}
