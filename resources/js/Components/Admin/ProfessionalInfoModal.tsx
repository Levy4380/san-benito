import EditPersonDataDialog, { DEGREE_OPTIONS, GENDER_OPTIONS } from '@/Components/Admin/EditPersonDataDialog';
import PendingInvitation from '@/Components/Admin/PendingInvitation';
import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import AssociateHealthInsurancesForm from '@/Components/Professionals/AssociateHealthInsurancesForm';
import AssociateSpecialtiesForm from '@/Components/Professionals/AssociateSpecialtiesForm';
import ProfessionalProfileFields from '@/Components/Professionals/ProfessionalProfileFields';
import Empty from '@/Components/Surfaces/Empty';
import Hint from '@/Components/Surfaces/Hint';
import { getJson } from '@/lib/json';
import { hasPermission, Permission } from '@/lib/permissions';
import type { HealthInsurance, ProfessionalRecord, SharedData, Specialty } from '@/types';
import { usePage } from '@inertiajs/react';
import { Pencil } from 'lucide-react';
import { useEffect, useState } from 'react';

type Props = {
    professional: ProfessionalRecord;
    specialties: Specialty[];
    onDismiss: () => void;
};

export default function ProfessionalInfoModal({ professional, specialties, onDismiss }: Props) {
    const { auth } = usePage<SharedData>().props;
    const canAssociateSpecialties = hasPermission(auth.user?.permissions, Permission.SpecialtiesManage);
    const canAssociateHealthInsurances = hasPermission(auth.user?.permissions, Permission.HealthInsurancesManage);
    const [editing, setEditing] = useState<'specialties' | 'insurances' | 'data' | null>(null);
    /* d87: admin and super admin edit a professional's basic and sensitive data. */
    const canEditBasic = hasPermission(auth.user?.permissions, Permission.ProfileBasicUpdate);
    const canEditSensitive = hasPermission(auth.user?.permissions, Permission.ProfileSensitiveUpdate);

    const editButton = (panel: 'specialties' | 'insurances') => (
        <Btn type="button" size="xs" variant="outline" className="shrink-0" onClick={() => setEditing(panel)}>
            Editar
        </Btn>
    );

    return (
        <>
            <ConfirmDialog
                title={professional.display_name}
                onDismiss={onDismiss}
                kind="info"
                headerAction={
                    canEditBasic || canEditSensitive ? (
                        <Btn type="button" size="sm" variant="outline" onClick={() => setEditing('data')}>
                            <Pencil className="size-[1rem] shrink-0" aria-hidden strokeWidth={2} />
                            Editar
                        </Btn>
                    ) : undefined
                }
            >
                <div className="max-h-[min(60dvh,calc(100dvh-10rem))] overflow-y-auto">
                    {professional.invitation_pending && canEditBasic ? (
                        <PendingInvitation endpoint={`/professionals/${professional.id}/invitation`} email={professional.email} />
                    ) : null}
                    <ProfessionalProfileFields
                        professional={professional}
                        specialtyAction={canAssociateSpecialties ? editButton('specialties') : undefined}
                        healthInsuranceAction={canAssociateHealthInsurances ? editButton('insurances') : undefined}
                    />
                </div>
            </ConfirmDialog>
            {editing === 'specialties' ? (
                <ConfirmDialog title="Especialidades" message={professional.display_name} onDismiss={() => setEditing(null)} kind="info">
                    <AssociateSpecialtiesForm professional={professional} specialties={specialties} onSaved={() => setEditing(null)} />
                </ConfirmDialog>
            ) : null}
            {editing === 'insurances' ? <HealthInsuranceEditor professional={professional} onDismiss={() => setEditing(null)} /> : null}
            {editing === 'data' ? (
                <EditPersonDataDialog
                    title="Editar datos"
                    name={professional.display_name}
                    endpoint={`/professionals/${professional.id}/data`}
                    canEditBasic={canEditBasic}
                    canEditSensitive={canEditSensitive}
                    initial={{
                        name: professional.name,
                        dni: professional.dni ?? '',
                        degree: professional.degree,
                        gender: professional.gender,
                        license_number: professional.license_number,
                        phone: professional.phone ?? '',
                        email: professional.email ?? '',
                    }}
                    fields={[
                        { key: 'name', label: 'Nombre/s y apellido/s', group: 'basic', required: true },
                        { key: 'dni', label: 'DNI', group: 'sensitive', required: true, mono: true },
                        { key: 'degree', label: 'Grado', group: 'sensitive', required: true, options: DEGREE_OPTIONS },
                        { key: 'gender', label: 'Género', group: 'sensitive', required: true, options: GENDER_OPTIONS },
                        { key: 'license_number', label: 'Matrícula', group: 'sensitive', required: true, mono: true },
                        { key: 'phone', label: 'Teléfono', group: 'basic', type: 'tel', mono: true },
                        {
                            key: 'email',
                            label: professional.has_account ? 'Correo' : 'Correo (opcional)',
                            group: 'basic',
                            type: 'email',
                            required: professional.has_account,
                        },
                    ]}
                    onDismiss={() => setEditing(null)}
                />
            ) : null}
        </>
    );
}

function HealthInsuranceEditor({ professional, onDismiss }: { professional: ProfessionalRecord; onDismiss: () => void }) {
    const [options, setOptions] = useState<HealthInsurance[] | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        setOptions(null);
        setFailed(false);

        getJson<{ healthInsurances: HealthInsurance[] }>(`/admin/profesionales/${professional.id}/obras-sociales`, controller.signal)
            .then((payload) => setOptions(payload.healthInsurances))
            .catch(() => {
                if (!controller.signal.aborted) {
                    setFailed(true);
                }
            });

        return () => controller.abort();
    }, [professional.id]);

    const assigned = professional.health_insurances ?? [];

    return (
        <ConfirmDialog title="Obras sociales" message={professional.display_name} onDismiss={onDismiss} kind="info">
            {failed ? (
                <Empty>No se pudieron cargar las obras sociales.</Empty>
            ) : options === null ? (
                <Hint>Cargando…</Hint>
            ) : (
                <AssociateHealthInsurancesForm
                    professional={{ ...professional, health_insurances: assigned }}
                    healthInsurances={options}
                    onSaved={onDismiss}
                />
            )}
        </ConfirmDialog>
    );
}
