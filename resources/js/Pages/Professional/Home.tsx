import AppointmentDetailDialog from '@/Components/Appointments/AppointmentDetailDialog';
import { NoticeStack, type Notice } from '@/Components/Common/NoticeBanner';
import PageScreen from '@/Components/Common/PageScreen';
import { Btn } from '@/Components/Form/Btn';
import HomeAgenda, { type HomeAgendaItem } from '@/Components/Home/HomeAgenda';
import HomeHero, { HomePanel, HomeQuick } from '@/Components/Home/HomeHero';
import SurgeryDetailDialog from '@/Components/Surgeries/SurgeryDetailDialog';
import { hasPermission, Permission } from '@/lib/permissions';
import type { AppointmentRecord, SharedData, SurgeryRecord } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { CalendarClock, CalendarPlus, Users } from 'lucide-react';
import { useState } from 'react';

type ScheduledSurgery = SurgeryRecord & { starts_at: string; ends_at: string };

type Props = {
    /** Every appointment of the week (Monday to Sunday). */
    appointments: AppointmentRecord[];
    /** The professional's scheduled surgeries of the week. */
    surgeries: SurgeryRecord[];
    /** The professional's approved surgeries still waiting to be scheduled (`to_schedule`). */
    surgeriesToSchedule: number;
    /** Future appointments outside the professional's availability («Turnos a reprogramar»). */
    appointmentsToReschedule: number;
};

export default function ProfessionalHome({
    appointments,
    surgeries,
    surgeriesToSchedule: toSchedule,
    appointmentsToReschedule: toReschedule,
}: Props) {
    const page = usePage<SharedData>();
    const { auth } = page.props;
    const canSchedule = hasPermission(auth.user?.permissions, Permission.OwnSurgeriesSchedule);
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
    const [openKey, setOpenKey] = useState<string | null>(null);
    const items: HomeAgendaItem[] = [
        ...appointments.map<HomeAgendaItem>((appointment) => ({
            key: `appointment-${appointment.id}`,
            tone: 'appointment',
            starts_at: appointment.starts_at,
            ends_at: appointment.ends_at,
            title: appointment.patient?.name ?? 'Turno',
            lines: [appointment.specialty?.name, appointment.health_insurance?.name ?? 'Particular'].filter((line): line is string => Boolean(line)),
            onOpen: () => setOpenKey(`appointment-${appointment.id}`),
        })),
        ...surgeries
            .filter((surgery): surgery is ScheduledSurgery => surgery.starts_at !== null && surgery.ends_at !== null)
            .map<HomeAgendaItem>((surgery) => ({
                key: `surgery-${surgery.id}`,
                tone: 'surgery',
                starts_at: surgery.starts_at,
                ends_at: surgery.ends_at,
                title: surgery.patient?.name ?? 'Cirugía',
                lines: ['Cirugía', surgery.health_insurance?.name ?? 'Particular'],
                onOpen: () => setOpenKey(`surgery-${surgery.id}`),
            })),
    ];
    const openAppointment = appointments.find((appointment) => openKey === `appointment-${appointment.id}`) ?? null;
    const openSurgery = surgeries.find((surgery) => openKey === `surgery-${surgery.id}`) ?? null;

    return (
        <>
            <Head title="Inicio" />
            <PageScreen layout="home">
                <HomeHero
                    title={`Hola, ${auth.user?.name}`}
                    subtitle="Gestioná tu agenda y tus pacientes."
                    notices={<NoticeStack notices={notices} />}
                    quick={
                        <HomeQuick>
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
                        </HomeQuick>
                    }
                >
                    <HomePanel
                        title="Mi semana"
                        actions={
                            <Btn variant="outline" size="sm" asChild>
                                <Link href="/profesional/agenda">
                                    <CalendarClock className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    Ver agenda
                                </Link>
                            </Btn>
                        }
                    >
                        <HomeAgenda week items={items} emptyText="No tenés turnos ni cirugías ese día." listLabel="Turnos y cirugías del día" />
                    </HomePanel>
                </HomeHero>
            </PageScreen>
            {openAppointment ? <AppointmentDetailDialog appointment={openAppointment} onDismiss={() => setOpenKey(null)} /> : null}
            {openSurgery ? (
                <SurgeryDetailDialog
                    surgery={openSurgery}
                    section="approved"
                    onDismiss={() => setOpenKey(null)}
                    canMarkRequested={false}
                    canApprove={false}
                    canSchedule={canSchedule}
                />
            ) : null}
        </>
    );
}
