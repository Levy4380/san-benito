import { DetailBlock, DetailBlocks, DetailValue, type DetailRow } from '@/Components/Common/DetailList';
import { coverageNames, specialtyNames } from '@/lib/specialties';
import type { ProfessionalRecord } from '@/types';
import type { ReactNode } from 'react';

type Props = {
    professional: ProfessionalRecord;
    specialtyAction?: ReactNode;
    healthInsuranceAction?: ReactNode;
    className?: string;
};

/**
 * Ficha del profesional (d76): compact «label value» blocks like «Detalle de la cirugía» — Profesional,
 * Atención, Contacto (staff only) — instead of one large field per row.
 */
export default function ProfessionalProfileFields({ professional, specialtyAction, healthInsuranceAction, className }: Props) {
    /* `dni` only comes to staff; the portal sees name, license and what the professional attends. */
    const staff = professional.dni !== undefined;
    const identity: DetailRow[] = [['Nombre', professional.display_name]];

    if (staff) {
        identity.push([
            'DNI',
            <span key="dni" className="font-mono">
                {professional.dni || '—'}
            </span>,
        ]);
    }

    identity.push([
        'Matrícula',
        <span key="license" className="font-mono">
            {professional.license_number}
        </span>,
    ]);

    if (staff) {
        identity.push(['Cuenta', professional.has_account ? (professional.invitation_pending ? 'Pendiente de contraseña' : 'Puede ingresar al portal') : 'Sin cuenta']);
    }

    const care: DetailRow[] = [
        ['Especialidades', <DetailValue key="specialties" value={specialtyNames(professional.specialties)} action={specialtyAction} />],
    ];

    if (professional.health_insurances !== undefined) {
        care.push([
            'Obras sociales',
            <DetailValue key="insurances" value={coverageNames(professional.health_insurances)} action={healthInsuranceAction} />,
        ]);
    }

    return (
        <DetailBlocks className={className}>
            <DetailBlock title="Profesional" rows={identity} />
            <DetailBlock title="Atención" rows={care} />
            {staff ? (
                <DetailBlock
                    title="Contacto"
                    rows={[
                        ['Correo', professional.email || '—'],
                        ['Teléfono', professional.phone || '—'],
                    ]}
                />
            ) : null}
        </DetailBlocks>
    );
}
