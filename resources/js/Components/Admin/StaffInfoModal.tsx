import EditPersonDataDialog from '@/Components/Admin/EditPersonDataDialog';
import PendingInvitation from '@/Components/Admin/PendingInvitation';
import { DetailBlock, DetailBlocks } from '@/Components/Common/DetailList';
import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import { hasPermission, Permission } from '@/lib/permissions';
import type { SharedData } from '@/types';
import { usePage } from '@inertiajs/react';
import { Pencil } from 'lucide-react';
import { useState } from 'react';

export type StaffMember = { id: number; name: string; email: string; phone: string | null; roleLabel: string; invitationPending?: boolean };

/** Ficha of an admin / super admin (d87). Only super admin reaches the list; «Editar» changes name, correo and teléfono. */
export default function StaffInfoModal({
    member,
    startEditing = false,
    onDismiss,
}: {
    member: StaffMember;
    startEditing?: boolean;
    onDismiss: () => void;
}) {
    const { auth } = usePage<SharedData>().props;
    const canEditBasic = hasPermission(auth.user?.permissions, Permission.ProfileBasicUpdate);
    const [editing, setEditing] = useState(startEditing && canEditBasic);

    return (
        <>
            <ConfirmDialog
                title={member.name}
                onDismiss={onDismiss}
                kind="info"
                headerAction={
                    canEditBasic ? (
                        <Btn type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
                            <Pencil className="size-[1rem] shrink-0" aria-hidden strokeWidth={2} />
                            Editar
                        </Btn>
                    ) : undefined
                }
            >
                {member.invitationPending && canEditBasic ? (
                    <PendingInvitation endpoint={`/admins/${member.id}/invitation`} email={member.email} />
                ) : null}
                <DetailBlocks>
                    <DetailBlock
                        title="Cuenta"
                        rows={[
                            ['Nombre', member.name],
                            ['Correo', member.email],
                            ['Teléfono', member.phone || '—'],
                            ['Rol', member.roleLabel],
                        ]}
                    />
                </DetailBlocks>
            </ConfirmDialog>
            {editing ? (
                <EditPersonDataDialog
                    title="Editar datos"
                    name={member.name}
                    endpoint={`/admins/${member.id}/data`}
                    canEditBasic={canEditBasic}
                    canEditSensitive={false}
                    initial={{ name: member.name, email: member.email, phone: member.phone ?? '' }}
                    fields={[
                        { key: 'name', label: 'Nombre/s y apellido/s', group: 'basic', required: true },
                        { key: 'email', label: 'Correo', group: 'basic', type: 'email', required: true },
                        { key: 'phone', label: 'Teléfono', group: 'basic', type: 'tel', mono: true },
                    ]}
                    onDismiss={() => setEditing(false)}
                />
            ) : null}
        </>
    );
}
