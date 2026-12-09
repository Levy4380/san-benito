import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import UpdatePassword from '@/Components/Settings/update-password';
import { Head } from '@inertiajs/react';

export default function Password() {
    return (
        <>
            <Head title="Contraseña" />
            <PageScreen header={<PageHeader title="Contraseña" crumbs={[{ label: 'Mi perfil', href: '/settings/profile' }]} />}>
                <UpdatePassword heading={false} />
            </PageScreen>
        </>
    );
}
