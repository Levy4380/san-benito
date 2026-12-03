import BackLink from '@/Components/Common/BackLink';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

type Props = {
    /** Phone only: true = the day panel, false = the calendar. md+ always shows both side by side. */
    dayOpen: boolean;
    onBackToCalendar: () => void;
    calendar: ReactNode;
    panel: ReactNode;
    backLabel?: string;
    id?: string;
    className?: string;
};

/**
 * The one calendar + day layout (Agenda, Reservar, Mis turnos, Horarios, Cirugías, agenda modals).
 * Rendered once (no duplicate phone/desktop trees, so ids and state stay unique):
 * - phone (<768px): calendar XOR day; the day view starts with «‹ Calendario».
 * - md+: calendar 2fr | day panel 3fr, both visible; the back link is hidden.
 */
export default function CalendarDayLayout({ dayOpen, onBackToCalendar, calendar, panel, backLabel = 'Calendario', id, className }: Props) {
    return (
        <div
            id={id}
            data-agenda=""
            className={cn(
                'flex min-h-0 w-full flex-1 flex-col overflow-hidden',
                'md:grid md:h-full md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:grid-rows-[minmax(0,1fr)] md:items-stretch md:gap-[var(--space-md)]',
                className,
            )}
        >
            <div className={cn('flex min-h-0 flex-col md:h-full md:items-center md:justify-center', dayOpen ? 'max-md:hidden' : 'max-md:flex-1')}>{calendar}</div>
            <div className={cn('flex min-h-0 flex-1 flex-col gap-[var(--space-xs)] md:h-full md:gap-0', !dayOpen && 'max-md:hidden')}>
                <BackLink className="min-h-[var(--control-h-sm)] shrink-0 self-start text-sm md:hidden" onClick={onBackToCalendar}>
                    {backLabel}
                </BackLink>
                <div className="flex min-h-0 flex-1 flex-col">{panel}</div>
            </div>
        </div>
    );
}
