import AppointmentDetailDialog from '@/Components/Appointments/AppointmentDetailDialog';
import PageScreen from '@/Components/Common/PageScreen';
import { Btn } from '@/Components/Form/Btn';
import HomeHero, { HomeStartPrimary, HomeUpcoming, HomeUpcomingItem, HomeUpcomingList } from '@/Components/Home/HomeHero';
import { BookingCardFields, SurgeryCardFields } from '@/Components/Surfaces/BookingCard';
import Empty from '@/Components/Surfaces/Empty';
import SurgeryDetailDialog from '@/Components/Surgeries/SurgeryDetailDialog';
import { firstName } from '@/lib/datetime';
import type { AppointmentRecord, SharedData, SurgeryRecord } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { CalendarClock, NotebookPen, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

type Props = {
    upcoming: AppointmentRecord[];
    /** d101: sus cirugías programadas que todavía no terminaron. */
    surgeries: SurgeryRecord[];
};

const HOME_LIMIT = 5;
const SURGERY_KEY = 'surgery-';
const READ_ONLY = { canMarkRequested: false, canApprove: false, canSchedule: false };

type ScheduledSurgery = SurgeryRecord & { starts_at: string; ends_at: string };
type HomeItem = { key: string; starts_at: string; appointment?: AppointmentRecord; surgery?: ScheduledSurgery };

export default function PatientHome({ upcoming, surgeries }: Props) {
    const { auth } = usePage<SharedData>().props;
    const [openKey, setOpenKey] = useState<string | null>(null);
    // Turnos y cirugías en una sola lista por fecha (los `starts_at` son hora de pared, ordenables como texto).
    const items = useMemo<HomeItem[]>(() => {
        const list: HomeItem[] = [
            ...upcoming.map((appointment) => ({ key: String(appointment.id), starts_at: appointment.starts_at, appointment })),
            ...surgeries
                .filter((surgery): surgery is ScheduledSurgery => surgery.starts_at !== null && surgery.ends_at !== null)
                .map((surgery) => ({ key: `${SURGERY_KEY}${surgery.id}`, starts_at: surgery.starts_at, surgery })),
        ];
        return list.sort((a, b) => a.starts_at.localeCompare(b.starts_at)).slice(0, HOME_LIMIT);
    }, [upcoming, surgeries]);
    const open = items.find((item) => item.key === openKey) ?? null;

    return (
        <>
            <Head title="Inicio" />
            <PageScreen layout="home">
                <HomeHero title={`Hola, ${firstName(auth.user?.name ?? '')}`} subtitle="¿Cómo podemos ayudarte hoy?">
                    <HomeStartPrimary>
                        <Btn prominence="cta" asChild>
                            <Link href="/paciente/reserva">
                                <NotebookPen className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                Reservar turno
                            </Link>
                        </Btn>
                        <Btn variant="outline" prominence="cta" asChild>
                            <Link href="/paciente/profesionales">
                                <Search className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                Buscar profesionales
                            </Link>
                        </Btn>
                    </HomeStartPrimary>
                    <HomeUpcoming
                        actions={
                            <Btn variant="outline" size="sm" asChild>
                                <Link href="/paciente/buscar/mis-turnos?by=upcoming">
                                    <CalendarClock className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    Ver turnos
                                </Link>
                            </Btn>
                        }
                    >
                        {items.length === 0 ? (
                            <Empty>No tenés turnos próximos.</Empty>
                        ) : (
                            <HomeUpcomingList>
                                {items.map((item) => (
                                    <HomeUpcomingItem key={item.key} onClick={() => setOpenKey(item.key)} aria-haspopup="dialog">
                                        {item.surgery ? (
                                            <SurgeryCardFields surgery={item.surgery} />
                                        ) : item.appointment ? (
                                            <BookingCardFields appointment={item.appointment} />
                                        ) : null}
                                    </HomeUpcomingItem>
                                ))}
                            </HomeUpcomingList>
                        )}
                    </HomeUpcoming>
                </HomeHero>
            </PageScreen>
            {open?.appointment ? <AppointmentDetailDialog appointment={open.appointment} onDismiss={() => setOpenKey(null)} /> : null}
            {open?.surgery ? <SurgeryDetailDialog surgery={open.surgery} section="search" onDismiss={() => setOpenKey(null)} {...READ_ONLY} /> : null}
        </>
    );
}
