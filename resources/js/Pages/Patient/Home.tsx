import AppointmentDetailDialog from '@/Components/Appointments/AppointmentDetailDialog';
import PageScreen from '@/Components/Common/PageScreen';
import { Btn } from '@/Components/Form/Btn';
import HomeHero, { HomeStartPrimary, HomeUpcoming, HomeUpcomingItem, HomeUpcomingList } from '@/Components/Home/HomeHero';
import { BookingCardFields } from '@/Components/Surfaces/BookingCard';
import Empty from '@/Components/Surfaces/Empty';
import { focusVisibleClass } from '@/lib/clinico-control';
import { firstName } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import type { AppointmentRecord, SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { CalendarClock, CalendarPlus, Search, type LucideIcon } from 'lucide-react';
import { useState } from 'react';

/** d75 «Volver a atenderte»: the latest past visit, to book again with the same professional. */
type LastVisit = {
    professional_id: number;
    professional_name: string;
    specialty_id: number;
    specialty_name: string;
    coverage: 'particular' | 'health_insurance';
    coverage_name: string;
};

type Props = {
    upcoming: AppointmentRecord[];
    last_visit: LastVisit | null;
};

export default function PatientHome({ upcoming, last_visit }: Props) {
    const { auth } = usePage<SharedData>().props;
    const [openId, setOpenId] = useState<number | null>(null);
    const open = upcoming.find((appointment) => appointment.id === openId) ?? null;

    return (
        <>
            <Head title="Inicio" />
            <PageScreen layout="home">
                <HomeHero title={`Hola, ${firstName(auth.user?.name ?? '')}`} subtitle="¿Cómo podemos ayudarte hoy?">
                    <HomeStartPrimary>
                        <StartTile
                            href="/paciente/reserva"
                            icon={CalendarPlus}
                            title="Reservar un turno"
                            text="Elegí cobertura, especialidad y horario."
                            primary
                        />
                        <StartTile
                            href="/paciente/profesionales"
                            icon={Search}
                            title="Buscar profesionales"
                            text="Si ya sabés con quién atenderte."
                        />
                    </HomeStartPrimary>
                    {last_visit ? (
                        <div className="border-rule bg-paper flex w-full flex-wrap items-center justify-between gap-[var(--space-xs)] rounded-lg border p-[var(--space-sm)] text-left motion-safe:animate-[rise-in_340ms_120ms_var(--ease-out)_both] max-md:p-[var(--space-xs)]">
                            <div className="min-w-0">
                                <div className="text-ink-2 text-xs font-semibold tracking-[0.04em] uppercase">Volver a atenderte</div>
                                <strong className="font-display mt-[0.2rem] block truncate text-[length:var(--text-md)] font-semibold">
                                    {last_visit.professional_name}
                                </strong>
                                <span className="text-ink-2 text-sm">
                                    {last_visit.specialty_name} · {last_visit.coverage_name}
                                </span>
                            </div>
                            <Btn variant="outline" size="sm" className="max-md:w-full" asChild>
                                <Link
                                    href={`/paciente/reserva?coverage=${last_visit.coverage}&specialty_id=${last_visit.specialty_id}&professional_id=${last_visit.professional_id}`}
                                >
                                    <CalendarClock className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    Ver horarios
                                </Link>
                            </Btn>
                        </div>
                    ) : null}
                    <HomeUpcoming
                        actions={
                            <Btn variant="outline" size="sm" asChild>
                                <Link href="/paciente/mis-turnos">
                                    <CalendarClock className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    Ver turnos
                                </Link>
                            </Btn>
                        }
                    >
                        {upcoming.length === 0 ? (
                            <Empty>Esta semana no tenés ningún turno.</Empty>
                        ) : (
                            <HomeUpcomingList>
                                {upcoming.map((appointment) => (
                                    <HomeUpcomingItem key={appointment.id} onClick={() => setOpenId(appointment.id)} aria-haspopup="dialog">
                                        <BookingCardFields appointment={appointment} />
                                    </HomeUpcomingItem>
                                ))}
                            </HomeUpcomingList>
                        )}
                    </HomeUpcoming>
                </HomeHero>
            </PageScreen>
            {open ? <AppointmentDetailDialog appointment={open} onDismiss={() => setOpenId(null)} /> : null}
        </>
    );
}

/** Home start tile (d75): a large link with icon, title and one line; the primary one is filled. */
function StartTile({
    href,
    icon: Icon,
    title,
    text,
    primary = false,
}: {
    href: string;
    icon: LucideIcon;
    title: string;
    text: string;
    primary?: boolean;
}) {
    return (
        <Link
            href={href}
            className={cn(
                'duration-short flex items-center gap-[var(--space-sm)] rounded-lg border p-[var(--space-sm)] text-left no-underline transition-[border-color,background-color,transform,box-shadow,filter] ease-out motion-safe:animate-[rise-in_340ms_var(--ease-out)_both] max-md:p-[var(--space-xs)] md:hover:-translate-y-[2px] md:hover:shadow-md',
                primary
                    ? 'border-accent bg-accent text-accent-ink hover:text-accent-ink hover:brightness-105'
                    : 'border-rule bg-paper text-ink hover:border-accent hover:text-ink motion-safe:[animation-delay:60ms]',
                focusVisibleClass,
            )}
        >
            <span
                className={cn(
                    'flex size-[3rem] shrink-0 items-center justify-center rounded-[0.85rem] max-md:size-[2.6rem]',
                    primary ? 'bg-white/15' : 'bg-accent-soft text-accent',
                )}
            >
                <Icon className="size-[1.5rem] max-md:size-[1.3rem]" aria-hidden strokeWidth={1.75} />
            </span>
            <span className="min-w-0">
                <strong className="font-display block text-[length:var(--text-lg)] font-semibold max-md:text-[length:var(--text-md)]">{title}</strong>
                <span className={cn('block text-sm', primary ? 'opacity-90' : 'text-ink-2')}>{text}</span>
            </span>
        </Link>
    );
}
