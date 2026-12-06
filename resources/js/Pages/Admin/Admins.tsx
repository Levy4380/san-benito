import CreateAdminModal from '@/Components/Admin/CreateAdminModal';
import StaffInfoModal from '@/Components/Admin/StaffInfoModal';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import { Btn } from '@/Components/Form/Btn';
import SearchInput from '@/Components/Form/SearchInput';
import Catalog from '@/Components/Surfaces/Catalog';
import { TableRowActions } from '@/Components/Surfaces/DataTable';
import type { FilterValues } from '@/Components/Surfaces/Filters';
import type { Paginated, RoleName } from '@/types';
import { Head, router } from '@inertiajs/react';
import { Pencil, UserPlus } from 'lucide-react';
import { useState } from 'react';

type StaffRole = { name: string } | string;

type StaffUser = {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    roles?: StaffRole[];
    invitation_pending?: boolean;
};

type Props = {
    users: Paginated<StaffUser>;
    filters: { q: string };
    /** `GET /admin/administradores/crear`: open the create modal on load. */
    creating?: boolean;
};

function roleNames(roles: StaffRole[] | undefined): RoleName[] {
    return (roles ?? []).map((role) => (typeof role === 'string' ? role : role.name) as RoleName);
}

function staffRoleLabel(roles: StaffRole[] | undefined): string {
    const names = roleNames(roles);

    if (names.includes('super_admin')) {
        return 'Super admin';
    }

    if (names.includes('admin')) {
        return 'Admin';
    }

    return 'Staff';
}

export default function AdminAdmins({ users: page, filters, creating: openOnLoad = false }: Props) {
    const users = page.data;
    const [creating, setCreating] = useState(openOnLoad);
    const [opened, setOpened] = useState<{ id: number; editing: boolean } | null>(null);
    const info = users.find((user) => user.id === opened?.id) ?? null;
    const closeCreate = () => {
        setCreating(false);
        if (openOnLoad) {
            router.get('/admin/administradores', {}, { replace: true, preserveState: true, preserveScroll: true });
        }
    };
    const hasFilters = filters.q.trim() !== '';

    const apply = (data: FilterValues) => {
        router.get('/admin/administradores', data, { preserveState: true });
    };

    return (
        <>
            <Head title="Administradores" />
            <PageScreen
                header={
                    <PageHeader
                        title="Administradores"
                        actions={
                            <Btn type="button" aria-haspopup="dialog" onClick={() => setCreating(true)}>
                                <UserPlus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                Crear administrador
                            </Btn>
                        }
                    />
                }
            >
                <StageCard>
                    <Catalog
                        onApply={apply}
                        page={page}
                        pageLabel="administradores"
                        empty={hasFilters ? 'No hay administradores con esos filtros.' : 'Todavía no hay administradores.'}
                        table={{
                            label: 'Administradores',
                            rows: users,
                            rowKey: (user) => user.id,
                            columns: [
                                { key: 'name', header: 'Nombre', primary: true, cell: (user) => user.name },
                                { key: 'email', header: 'Correo', cell: (user) => user.email },
                                { key: 'role', header: 'Rol', fit: true, cell: (user) => staffRoleLabel(user.roles) },
                                {
                                    key: 'actions',
                                    header: 'Acciones',
                                    fit: true,
                                    /* d87: Info = ficha with «Editar». */
                                    cell: (user) => (
                                        <TableRowActions
                                            name={user.name}
                                            view={{ onClick: () => setOpened({ id: user.id, editing: false }) }}
                                            actions={[
                                                {
                                                    key: 'edit',
                                                    label: 'Editar datos',
                                                    icon: Pencil,
                                                    onSelect: () => setOpened({ id: user.id, editing: true }),
                                                },
                                            ]}
                                        />
                                    ),
                                },
                            ],
                        }}
                        primary={<SearchInput id="q" name="q" label="Buscar administrador" defaultValue={filters.q} placeholder="Nombre o correo" />}
                    />
                </StageCard>
            </PageScreen>
            {creating ? <CreateAdminModal onDismiss={closeCreate} /> : null}
            {info ? (
                <StaffInfoModal
                    member={{
                        id: info.id,
                        name: info.name,
                        email: info.email,
                        phone: info.phone,
                        roleLabel: staffRoleLabel(info.roles),
                        invitationPending: info.invitation_pending,
                    }}
                    startEditing={opened?.editing ?? false}
                    onDismiss={() => setOpened(null)}
                />
            ) : null}
        </>
    );
}
