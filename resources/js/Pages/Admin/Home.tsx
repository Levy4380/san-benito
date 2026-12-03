import { Head, Link, usePage } from '@inertiajs/react';
import { CalendarClock, ClipboardList, ClipboardPlus, Stethoscope, Users } from 'lucide-react';
import { useState } from 'react';
import AppointmentDetailDialog from '@/Components/Appointments/AppointmentDetailDialog';
import PageScreen from '@/Components/Common/PageScreen';
import { Btn } from '@/Components/Form/Btn';
import HomeHero, { HomeStartPrimary, HomeStartSecondary, HomeUpcoming, HomeUpcomingItem, HomeUpcomingList } from '@/Components/Home/HomeHero';
import Empty from '@/Components/Surfaces/Empty';
import SurgeryDetailDialog from '@/Components/Surgeries/SurgeryDetailDialog';
import { firstName, wallTime } from '@/lib/datetime';
import { hasPermission, Permission } from '@/lib/permissions';
import { surgeryRange } from '@/lib/surgery';
import type { AppointmentRecord, SharedData, SurgeryRecord } from '@/types';

type Props = {
    /** Next reservations of the rest of today, any professional (up to 3). */
    appointments: AppointmentRecord[];
    /** First surgeries scheduled today in the clinic (up to 3). */
    surgeries: SurgeryRecord[];
};

const iconClass = 'size-[1.05rem] shrink-0';

/** Staff home (`#page-admin-home`, d53): admin and super_admin land here after login. */
export default function AdminHome({ appointments, surgeries }: Props) {
    const { auth } = usePage<SharedData>().props;
    const permissions = auth.user?.permissions;
    const can = (permission: Parameters<typeof hasPermission>[1]) => hasPermission(permissions, permission);
    const [openAppointmentId, setOpenAppointmentId] = useState<number | null>(null);
    const [openSurgeryId, setOpenSurgeryId] = useState<number | null>(null);
    const openAppointment = appointments.find((appointment) => appointment.id === openAppointmentId) ?? null;
    const openSurgery = surgeries.find((surgery) => surgery.id === openSurgeryId) ?? null;

    return (
        <>
            <Head title="Inicio" />
            <PageScreen layout="home">
                <HomeHero title={`Hola, ${firstName(auth.user?.name ?? '')}`} subtitle="Gestioná el sanatorio.">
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
                    {can(Permission.AppointmentsCatalogView) ? (
                        <HomeUpcoming
                            title="Próximos turnos de hoy"
                            actions={
                                <Btn variant="outline" size="sm" asChild>
                                    <Link href="/admin/buscar/turnos">
                                        <ClipboardList className={iconClass} aria-hidden strokeWidth={2} />
                                        Buscar turnos
                                    </Link>
                                </Btn>
                            }
                        >
                            {appointments.length === 0 ? (
                                <Empty>No quedan turnos para hoy.</Empty>
                            ) : (
                                <HomeUpcomingList>
                                    {appointments.map((appointment) => (
                                        <HomeUpcomingItem
                                            key={appointment.id}
                                            onClick={() => setOpenAppointmentId(appointment.id)}
                                            aria-haspopup="dialog"
                                        >
                                            <HomeRow
                                                primary={`${wallTime(appointment.starts_at)} — ${wallTime(appointment.ends_at)} · ${appointment.patient?.name ?? ''}`}
                                                secondary={`${appointment.professional?.display_name ?? ''} · ${appointment.specialty?.name ?? ''}`}
                                            />
                                        </HomeUpcomingItem>
                                    ))}
                                </HomeUpcomingList>
                            )}
                        </HomeUpcoming>
                    ) : null}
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
            {openAppointment ? <AppointmentDetailDialog appointment={openAppointment} onDismiss={() => setOpenAppointmentId(null)} /> : null}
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
            <span className="block min-w-0 truncate font-medium text-ink">{primary}</span>
            <span className="block min-w-0 truncate text-ink-2">{secondary}</span>
        </span>
    );
}
