import SettingsSection from '@/Components/Admin/SettingsSection';
import Chip from '@/Components/Common/Chip';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import Switch from '@/Components/Form/Switch';
import ListRow from '@/Components/Surfaces/ListRow';
import Results from '@/Components/Surfaces/Results';
import { choiceTileClass } from '@/lib/clinico-control';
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
export default function AdminNotifications({ notifications, reminderHours }: { notifications: NotificationSwitch[]; reminderHours: number[] }) {
    const [pending, setPending] = useState<string | null>(null);
    const [hours, setHours] = useState<number[]>(reminderHours);
    const [savingHours, setSavingHours] = useState(false);

    const toggleHour = (hour: number) =>
        setHours((current) => (current.includes(hour) ? current.filter((h) => h !== hour) : [...current, hour].sort((a, b) => a - b)));

    const hoursChanged = hours.join(',') !== reminderHours.join(',');

    const saveHours = () => {
        setSavingHours(true);
        router.patch('/admin/configuracion/notificaciones/horarios', { hours }, { preserveScroll: true, onFinish: () => setSavingHours(false) });
    };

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
                            <SettingsSection
                                title="Horarios de los recordatorios"
                                description="Los recordatorios de turnos y cirugías salen todos los días a las horas elegidas, para lo que ocurre en las próximas 24 horas. Cada mail se envía al momento y, si falla, se reintenta."
                                className="mx-auto mt-[var(--space-md)] w-full max-w-[40rem]"
                            >
                                <div className="grid grid-cols-4 gap-[0.4rem] sm:grid-cols-6" role="group" aria-label="Horas del día">
                                    {Array.from({ length: 24 }, (_, hour) => (
                                        <button
                                            key={hour}
                                            type="button"
                                            aria-pressed={hours.includes(hour)}
                                            onClick={() => toggleHour(hour)}
                                            className={`${choiceTileClass} min-h-[2.4rem] text-sm ${hours.includes(hour) ? 'border-accent bg-accent text-accent-ink' : ''}`}
                                        >
                                            {String(hour).padStart(2, '0')}:00
                                        </button>
                                    ))}
                                </div>
                                <div className="mt-[var(--space-sm)] flex justify-end">
                                    <button
                                        type="button"
                                        disabled={!hoursChanged || hours.length === 0 || savingHours}
                                        onClick={saveHours}
                                        className={`${choiceTileClass} min-h-[2.4rem] w-auto px-[var(--space-md)] text-sm disabled:cursor-not-allowed disabled:opacity-50`}
                                    >
                                        Guardar horarios
                                    </button>
                                </div>
                            </SettingsSection>
                        </div>
                    </Results>
                </StageCard>
            </PageScreen>
        </>
    );
}
