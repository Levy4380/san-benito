import AppointmentDetailDialog from '@/Components/Appointments/AppointmentDetailDialog';
import { NoticeStack, type Notice } from '@/Components/Common/NoticeBanner';
import PageScreen from '@/Components/Common/PageScreen';
import { Btn } from '@/Components/Form/Btn';
import HomeHero, { HomeStartPrimary, HomeStartSecondary, HomeUpcoming, HomeUpcomingItem, HomeUpcomingList } from '@/Components/Home/HomeHero';
import { BookingCardFields } from '@/Components/Surfaces/BookingCard';
import Empty from '@/Components/Surfaces/Empty';
import { hasPermission, Permission } from '@/lib/permissions';
import type { AppointmentRecord, SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { CalendarClock, CalendarPlus, Users } from 'lucide-react';
import { useState } from 'react';

type Props = {
    upcoming: AppointmentRecord[];
    /** The professional's approved surgeries still waiting to be scheduled (`to_schedule`). */
    surgeriesToSchedule: number;
    /** Future appointments outside the professional's availability («Turnos a reprogramar»). */
    appointmentsToReschedule: number;
};

export default function ProfessionalHome({ upcoming, surgeriesToSchedule: toSchedule, appointmentsToReschedule: toReschedule }: Props) {
    const page = usePage<SharedData>();
    const { auth } = page.props;
    /* Notices above the greeting; to add another, push a `Notice` here. */
    const notices: Notice[] = [];
    if (toReschedule > 0) {
        notices.push({
            key: 'appointments-to-reschedule',
            text: toReschedule === 1 ? '1 turno a reprogramar' : `${toReschedule} turnos a reprogramar`,
            href: '/profesional/agenda?seccion=reprogramar',
        });
    }
    if (hasPermission(auth.user?.permissions, Permission.OwnSurgeriesSchedule) && toSchedule > 0) {
        notices.push({
            key: 'surgeries-to-schedule',
            text: toSchedule === 1 ? '1 cirugía para programar' : `${toSchedule} cirugías para programar`,
            href: '/profesional/cirugias?section=approved',
        });
    }
    const [openId, setOpenId] = useState<number | null>(null);
    const open = upcoming.find((appointment) => appointment.id === openId) ?? null;

    return (
        <>
            <Head title="Inicio" />
            <PageScreen layout="home">
                <HomeHero
                    title={`Hola, ${auth.user?.name}`}
                    subtitle="Gestioná tu agenda y tus pacientes."
                    notices={<NoticeStack notices={notices} />}
                >
                    <HomeStartPrimary>
                        <Btn prominence="cta" asChild>
                            <Link href="/profesional/agenda">
                                <CalendarClock className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                Ver agenda
                            </Link>
                        </Btn>
                    </HomeStartPrimary>
                    <HomeStartSecondary>
                        <Btn variant="outline" block asChild>
                            <Link href="/profesional/agenda?seccion=horarios">
                                <CalendarPlus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                Configurar horarios
                            </Link>
                        </Btn>
                        <Btn variant="outline" block asChild>
                            <Link href="/profesional/mis-pacientes">
                                <Users className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                Mis pacientes
                            </Link>
                        </Btn>
                    </HomeStartSecondary>
                    <HomeUpcoming
                        actions={
                            <Btn variant="outline" size="sm" asChild>
                                <Link href="/profesional/agenda">
                                    <CalendarClock className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    Ver agenda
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
