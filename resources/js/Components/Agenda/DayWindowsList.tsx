import { Btn } from '@/Components/Form/Btn';
import SlotRow from '@/Components/Surfaces/SlotRow';
import { wallTime } from '@/lib/datetime';
import { toMinutes } from '@/lib/ranges';
import { cn } from '@/lib/utils';
import type { AppointmentRecord, AvailabilityWindowRecord } from '@/types';
import { Pencil, Trash2 } from 'lucide-react';

type Props = {
    windows: AvailabilityWindowRecord[];
    appointments: AppointmentRecord[];
    slotMinutes: number;
    /** Opens the day editor; omitted when the actor can't program or the day already passed. */
    onEdit?: () => void;
    /** Deletes one window; omitted when the actor can't delete windows. */
    onDelete?: (id: number) => void;
    className?: string;
};

/** «Franjas del día»: each stored window with its capacity and reservations, plus Editar / Borrar. */
export default function DayWindowsList({ windows, appointments, slotMinutes, onEdit, onDelete, className }: Props) {
    const sorted = [...windows].sort((a, b) => a.starts_at.localeCompare(b.starts_at));

    return (
        <section className={cn('flex shrink-0 flex-col gap-[0.5rem]', className)} aria-labelledby="day-windows-title">
            <div className="flex items-center justify-between gap-[0.5rem]">
                <h3 id="day-windows-title" className="m-0 text-[length:var(--text-md)]">
                    Franjas del día
                </h3>
                {onEdit ? (
                    <Btn type="button" variant="outline" size="sm" onClick={onEdit}>
                        <Pencil className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        {sorted.length === 0 ? 'Agregar franjas' : 'Editar franjas'}
                    </Btn>
                ) : null}
            </div>
            {sorted.length === 0 ? (
                <p className="text-ink-2 m-0 text-sm">Este día no tiene franjas.</p>
            ) : (
                sorted.map((window) => {
                    const start = toMinutes(wallTime(window.starts_at));
                    const end = toMinutes(wallTime(window.ends_at));
                    const capacity = Math.floor((end - start) / slotMinutes);
                    const booked = appointments.filter(
                        (appointment) => appointment.starts_at < window.ends_at && appointment.ends_at > window.starts_at,
                    ).length;

                    return (
                        <SlotRow key={window.id} className="items-center">
                            <p className="m-0 min-w-0 flex-1 overflow-hidden text-sm text-ellipsis whitespace-nowrap">
                                <span className="font-mono font-medium">
                                    {wallTime(window.starts_at)} — {wallTime(window.ends_at)}
                                </span>
                                <span className="text-ink-2">
                                    {' '}
                                    · {capacity} turno{capacity === 1 ? '' : 's'} · {booked} reservado{booked === 1 ? '' : 's'}
                                </span>
                            </p>
                            {onDelete ? (
                                <Btn
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={booked > 0}
                                    title={booked > 0 ? 'Tiene turnos reservados: cancelalos primero.' : undefined}
                                    onClick={() => onDelete(window.id)}
                                >
                                    <Trash2 className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                    Borrar
                                </Btn>
                            ) : null}
                        </SlotRow>
                    );
                })
            )}
        </section>
    );
}
