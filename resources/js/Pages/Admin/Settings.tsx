import SettingsSection from '@/Components/Admin/SettingsSection';
import Chip from '@/Components/Common/Chip';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import Empty from '@/Components/Surfaces/Empty';
import ListRow from '@/Components/Surfaces/ListRow';
import Results from '@/Components/Surfaces/Results';
import { openDaysLabel } from '@/lib/clinic';
import { Head, Link } from '@inertiajs/react';
import { Bell, Building2, ChevronRight, IdCard, Stethoscope, type LucideIcon } from 'lucide-react';

/** Live numbers per category; a key is missing when the user lacks its permission (d57). */
type Overview = {
    specialties?: number;
    healthInsurances?: number;
    clinic?: {
        openDays: number[];
        opensAt: string;
        closesAt: string;
        ranges?: { start: string; end: string }[];
        upcomingExceptions: number;
    };
    notifications?: { enabled: number; total: number };
};

type Entry = {
    href: string;
    icon: LucideIcon;
    title: string;
    description: string;
    /** Live summary, one chip per fact. */
    summary: string[];
};

type Group = {
    title: string;
    description: string;
    entries: Entry[];
};

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

function groupsFor(overview: Overview): Group[] {
    const catalogs: Entry[] = [];

    if (overview.specialties !== undefined) {
        catalogs.push({
            href: '/admin/configuracion/especialidades',
            icon: Stethoscope,
            title: 'Especialidades',
            description: 'Se asignan a cada profesional y se eligen al reservar.',
            summary: [plural(overview.specialties, 'especialidad', 'especialidades')],
        });
    }

    if (overview.healthInsurances !== undefined) {
        catalogs.push({
            href: '/admin/configuracion/obras-sociales',
            icon: IdCard,
            title: 'Obras sociales',
            description: 'Cobertura del paciente y las que acepta cada profesional.',
            summary: [plural(overview.healthInsurances, 'obra social', 'obras sociales')],
        });
    }

    const clinic: Entry[] = [];

    if (overview.clinic) {
        const { openDays, opensAt, closesAt, ranges, upcomingExceptions } = overview.clinic;
        const hours = ranges && ranges.length > 0 ? ranges.map((range) => `${range.start}–${range.end}`).join(' y ') : `${opensAt}–${closesAt}`;
        const exceptions = upcomingExceptions > 0 ? plural(upcomingExceptions, 'excepción', 'excepciones') : 'Sin excepciones';

        clinic.push({
            href: '/admin/configuracion/sanatorio',
            icon: Building2,
            title: 'Horario y excepciones',
            description: 'Días y horas de atención, feriados y días especiales.',
            summary: [openDaysLabel(openDays), hours, exceptions],
        });
    }

    const notifications: Entry[] = [];

    if (overview.notifications) {
        const { enabled, total } = overview.notifications;

        notifications.push({
            href: '/admin/configuracion/notificaciones',
            icon: Bell,
            title: 'Notificaciones',
            description: 'Prendé o apagá cada mail de aviso del portal.',
            summary: [`${enabled} de ${total} activas`],
        });
    }

    return [
        { title: 'Catálogos', description: 'Listas que se usan en altas, fichas y reservas.', entries: catalogs },
        { title: 'Sanatorio', description: 'Cuándo se pueden programar franjas y dar turnos.', entries: clinic },
        { title: 'Avisos', description: 'Mails que envía el portal.', entries: notifications },
    ].filter((group) => group.entries.length > 0);
}

function SettingsEntry({ entry }: { entry: Entry }) {
    const Icon = entry.icon;

    return (
        <ListRow asChild className="items-center gap-[var(--space-sm)] py-[var(--space-sm)]">
            <Link href={entry.href}>
                <span className="bg-accent-soft text-accent grid size-[2.5rem] shrink-0 place-items-center rounded-md" aria-hidden>
                    <Icon className="size-[1.2rem]" strokeWidth={2} />
                </span>
                <span className="grid min-w-0 flex-1 gap-[0.2rem]">
                    <strong className="text-[length:var(--text-md)] leading-[1.25]">{entry.title}</strong>
                    <span className="text-ink-2 text-sm leading-[1.35]">{entry.description}</span>
                    <span className="mt-[0.3rem] flex flex-wrap gap-[0.35rem]">
                        {entry.summary.map((fact) => (
                            <Chip key={fact} label={fact} />
                        ))}
                    </span>
                </span>
                <ChevronRight className="text-ink-2 size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
            </Link>
        </ListRow>
    );
}

export default function AdminSettings({ overview }: { overview: Overview }) {
    const groups = groupsFor(overview);

    return (
        <>
            <Head title="Configuración" />
            <PageScreen header={<PageHeader title="Configuración" />}>
                <StageCard>
                    <Results>
                        {groups.length === 0 ? (
                            <Empty>No tenés secciones para configurar.</Empty>
                        ) : (
                            <div className="grid min-h-0 flex-1 content-start gap-[var(--space-lg)] overflow-y-auto max-md:gap-[var(--space-md)]">
                                {groups.map((group) => (
                                    <SettingsSection key={group.title} title={group.title} description={group.description}>
                                        <div className="grid gap-[0.65rem] min-[1200px]:grid-cols-2">
                                            {group.entries.map((entry) => (
                                                <SettingsEntry key={entry.href} entry={entry} />
                                            ))}
                                        </div>
                                    </SettingsSection>
                                ))}
                            </div>
                        )}
                    </Results>
                </StageCard>
            </PageScreen>
        </>
    );
}
