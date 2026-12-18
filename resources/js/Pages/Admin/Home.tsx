import { NoticeStack, type Notice } from '@/Components/Common/NoticeBanner';
import PageScreen from '@/Components/Common/PageScreen';
import { Btn } from '@/Components/Form/Btn';
import HomeHero, { HomeStartPrimary, HomeStartSecondary, HomeUpcoming, HomeUpcomingItem, HomeUpcomingList } from '@/Components/Home/HomeHero';
import Empty from '@/Components/Surfaces/Empty';
import SurgeryDetailDialog from '@/Components/Surgeries/SurgeryDetailDialog';
import { firstName } from '@/lib/datetime';
import { hasPermission, Permission } from '@/lib/permissions';
import { surgeryRange } from '@/lib/surgery';
import type { SharedData, SurgeryRecord } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { CalendarClock, ClipboardPlus, Stethoscope, Users } from 'lucide-react';
import { useState } from 'react';

type Props = {
    /** First surgeries scheduled today in the clinic (up to 3). */
    surgeries: SurgeryRecord[];
};

const iconClass = 'size-[1.05rem] shrink-0';

/** Staff home (`#page-admin-home`, d53): admin and super_admin land here after login. Surgeries only: today's appointments live in the portal homes (d84). */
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

    return (
        <>
            <Head title="Inicio" />
            <PageScreen layout="home">
                <HomeHero
                    title={`Hola, ${firstName(auth.user?.name ?? '')}`}
                    subtitle="Gestioná el sanatorio."
                    notices={<NoticeStack notices={notices} />}
                >
                    {can(Permission.SurgeriesCatalogView) ? (
                        <HomeStartPrimary>
                            <Btn prominence="cta" asChild>
                                <Link href="/admin/cirugias/calendario">
                                    <ClipboardPlus className={iconClass} aria-hidden strokeWidth={2} />
                                    Calendario de cirugías
                                </Link>
                            </Btn>
                        </HomeStartPrimary>
                    ) : null}
                    <HomeStartSecondary>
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
                    </HomeStartSecondary>
                    {can(Permission.SurgeriesCatalogView) ? (
                        <HomeUpcoming
                            title="Cirugías de hoy"
                            actions={
                                <Btn variant="outline" size="sm" asChild>
                                    <Link href="/admin/cirugias/calendario">
                                        <CalendarClock className={iconClass} aria-hidden strokeWidth={2} />
                                        Ver calendario
                                    </Link>
                                </Btn>
                            }
                        >
                            {surgeries.length === 0 ? (
                                <Empty>Hoy no hay cirugías programadas.</Empty>
                            ) : (
                                <HomeUpcomingList>
                                    {surgeries.map((surgery) => (
                                        <HomeUpcomingItem key={surgery.id} onClick={() => setOpenSurgeryId(surgery.id)} aria-haspopup="dialog">
                                            <HomeRow
                                                primary={`${surgery.starts_at && surgery.ends_at ? `${surgeryRange(surgery.starts_at, surgery.ends_at)} · ` : ''}${surgery.patient?.name ?? ''}`}
                                                secondary={`Solicita: ${surgery.professional?.display_name ?? ''}`}
                                            />
                                        </HomeUpcomingItem>
                                    ))}
                                </HomeUpcomingList>
                            )}
                        </HomeUpcoming>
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

/** Two-line row: the staff home lists the whole clinic, so it stays shorter than the portal cards. */
function HomeRow({ primary, secondary }: { primary: string; secondary: string }) {
    return (
        <span className="m-0 grid min-w-0 gap-[0.1rem] text-left text-sm">
            <span className="text-ink block min-w-0 truncate font-medium">{primary}</span>
            <span className="text-ink-2 block min-w-0 truncate">{secondary}</span>
        </span>
    );
}
