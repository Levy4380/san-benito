import SettingsSection from '@/Components/Admin/SettingsSection';
import Chip from '@/Components/Common/Chip';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import Switch from '@/Components/Form/Switch';
import ListRow from '@/Components/Surfaces/ListRow';
import Results from '@/Components/Surfaces/Results';
import { Head, router } from '@inertiajs/react';
import { useState } from 'react';

type NotificationSwitch = {
    type: string;
    label: string;
    description: string;
    audience: string;
    enabled: boolean;
};

/**
 * Configuración › Notificaciones (d110): one global switch per notification mail. Account mails (alta, contraseña,
 * verificación) are not listed: they are always sent. Each switch saves on its own.
 */
export default function AdminNotifications({ notifications }: { notifications: NotificationSwitch[] }) {
    const [pending, setPending] = useState<string | null>(null);

    const toggle = (item: NotificationSwitch, enabled: boolean) => {
        setPending(item.type);
        router.patch('/admin/configuracion/notificaciones', { type: item.type, enabled }, { preserveScroll: true, onFinish: () => setPending(null) });
    };

    return (
        <>
            <Head title="Notificaciones" />
            <PageScreen header={<PageHeader title="Notificaciones" crumbs={[{ label: 'Configuración', href: '/admin/configuracion' }]} />}>
                <StageCard>
                    <Results>
                        <div className="min-h-0 flex-1 overflow-y-auto">
                            <SettingsSection
                                title="Mails de notificación"
                                description="Un mail sale solo si está activo acá y la persona no lo desactivó en su perfil. Los mails de cuenta se envían siempre."
                                className="mx-auto w-full max-w-[40rem]"
                            >
                                <div className="grid gap-[0.65rem]">
                                    {notifications.map((item) => (
                                        <ListRow key={item.type} className="items-center gap-[var(--space-sm)] py-[var(--space-sm)]">
                                            <span className="grid min-w-0 flex-1 gap-[0.2rem]">
                                                <strong className="text-[length:var(--text-md)] leading-[1.25]">{item.label}</strong>
                                                <span className="text-ink-2 text-sm leading-[1.35]">{item.description}</span>
                                                <span className="mt-[0.3rem] flex flex-wrap gap-[0.35rem]">
                                                    <Chip label={item.audience} />
                                                </span>
                                            </span>
                                            <Switch
                                                checked={item.enabled}
                                                label={`${item.label}: ${item.enabled ? 'activo' : 'inactivo'}`}
                                                disabled={pending === item.type}
                                                onChange={(enabled) => toggle(item, enabled)}
                                            />
                                        </ListRow>
                                    ))}
                                </div>
                            </SettingsSection>
                        </div>
                    </Results>
                </StageCard>
            </PageScreen>
        </>
    );
}
