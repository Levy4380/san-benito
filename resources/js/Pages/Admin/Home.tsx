import { NoticeStack, type Notice } from '@/Components/Common/NoticeBanner';
import PageScreen from '@/Components/Common/PageScreen';
import { Btn } from '@/Components/Form/Btn';
import HomeAgenda, { type HomeAgendaItem } from '@/Components/Home/HomeAgenda';
import HomeHero, { HomePanel, HomeQuick } from '@/Components/Home/HomeHero';
import SurgeryDetailDialog from '@/Components/Surgeries/SurgeryDetailDialog';
import { firstName } from '@/lib/datetime';
import { hasPermission, Permission } from '@/lib/permissions';
import type { SharedData, SurgeryRecord } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { CalendarClock, Stethoscope, Users } from 'lucide-react';
import { useState } from 'react';

type Props = {
    /** Every surgery scheduled this week (Monday to Sunday) in the clinic. */
    surgeries: SurgeryRecord[];
};

const iconClass = 'size-[1.05rem] shrink-0';

/** Staff home (`#page-admin-home`, d53): admin and super_admin land here after login. Surgeries only, by week: today's appointments live in the portal homes (d84). */
export default function AdminHome({ surgeries }: Props) {
    const page = usePage<SharedData>();
    const { auth } = page.props;
    const permissions = auth.user?.permissions;
    const can = (permission: Parameters<typeof hasPermission>[1]) => hasPermission(permissions, permission);
    const pendingSurgeries = page.props.surgeryNavCounts?.pending ?? 0;
    /* Notices above the greeting; to add another, push a `Notice` here. */
    const notices: Notice[] = [];
    if (can(Permission.SurgeriesCatalogView) && can(Permission.SurgeriesRequest) && pendingSurgeries > 0) {
        notices.push({
            key: 'surgeries-pending',
            text: pendingSurgeries === 1 ? '1 cirugía pendiente para solicitar' : `${pendingSurgeries} cirugías pendientes para solicitar`,
            href: '/admin/cirugias?section=pending',
        });
    }
    const [openSurgeryId, setOpenSurgeryId] = useState<number | null>(null);
    const openSurgery = surgeries.find((surgery) => surgery.id === openSurgeryId) ?? null;

    const items: HomeAgendaItem[] = surgeries
        .filter(
            (surgery): surgery is SurgeryRecord & { starts_at: string; ends_at: string } => surgery.starts_at !== null && surgery.ends_at !== null,
        )
        .map((surgery) => ({
            key: String(surgery.id),
            tone: 'surgery',
            starts_at: surgery.starts_at,
            ends_at: surgery.ends_at,
            title: surgery.patient?.name ?? '',
            lines: [`Solicita: ${surgery.professional?.display_name ?? ''}`],
            onOpen: () => setOpenSurgeryId(surgery.id),
        }));

    return (
        <>
            <Head title="Inicio" />
            <PageScreen layout="home">
                <HomeHero
                    title={`Hola, ${firstName(auth.user?.name ?? '')}`}
                    subtitle="Gestioná el sanatorio."
                    notices={<NoticeStack notices={notices} />}
                    quick={
                        <HomeQuick>
                            {can(Permission.ProfessionalsCatalogView) ? (
                                <Btn variant="outline" block asChild>
                                    <Link href="/admin/profesionales">
                                        <Stethoscope className={iconClass} aria-hidden strokeWidth={2} />
                                        Profesionales
                                    </Link>
                                </Btn>
                            ) : null}
                            {can(Permission.PatientsCatalogView) ? (
                                <Btn variant="outline" block asChild>
                                    <Link href="/admin/pacientes">
                                        <Users className={iconClass} aria-hidden strokeWidth={2} />
                                        Pacientes
                                    </Link>
                                </Btn>
                            ) : null}
                        </HomeQuick>
                    }
                >
                    {can(Permission.SurgeriesCatalogView) ? (
                        <HomePanel
                            title="Cirugías de la semana"
                            actions={
                                <Btn variant="outline" size="sm" asChild>
                                    <Link href="/admin/cirugias/calendario">
                                        <CalendarClock className={iconClass} aria-hidden strokeWidth={2} />
                                        Ver calendario
                                    </Link>
                                </Btn>
                            }
                        >
                            <HomeAgenda week items={items} emptyText="No hay cirugías programadas ese día." listLabel="Cirugías del día" />
                        </HomePanel>
                    ) : null}
                </HomeHero>
            </PageScreen>
            {openSurgery ? (
                <SurgeryDetailDialog
                    surgery={openSurgery}
                    section="approved"
                    onDismiss={() => setOpenSurgeryId(null)}
                    canSchedule={can(Permission.SurgeriesSchedule)}
                />
            ) : null}
        </>
    );
}
