import CalendarMonth, { type CalLegendItem } from '@/Components/Calendar/CalendarMonth';
import DayTimeline from '@/Components/Calendar/DayTimeline';
import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Empty from '@/Components/Surfaces/Empty';
import { addDays, formatDateLabel, todayKey } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';

type Props = {
    title: string;
    onDismiss: () => void;
    failed: boolean;
    month: string;
    selected: string | null;
    tones: Record<string, 'empty' | 'has'>;
    today?: string;
    legend: CalLegendItem[];
    onSelect: (date: string) => void;
    onMonthChange: (month: string) => void;
    /** Up to two buttons side by side under the day (e.g. «Editar franjas» · «Programar horarios»). */
    actions?: ReactNode;
    /** The day itself: a bare `DayTimeline`, where everything for that day is managed. */
    timeline: ReactNode;
};

const iconBtn = 'size-[var(--control-h)] min-h-[var(--control-h)]';

/**
 * Staff «Ver agenda» modal (professional or patient). The date appears once, in the day bar
 * (‹ fecha ›); the day below is only its timeline.
 * - md+: calendar | day bar + timeline + actions.
 * - phone: day bar + timeline; the date button folds the calendar open above the day and
 *   picking a date folds it again. No «‹ Calendario» step, no automatic jump.
 */
export default function AgendaDialog({
    title,
    onDismiss,
    failed,
    month,
    selected,
    tones,
    today,
    legend,
    onSelect,
    onMonthChange,
    actions,
    timeline,
}: Props) {
    const [calendarOpen, setCalendarOpen] = useState(false);
    const shellMonth = month || `${todayKey().slice(0, 7)}-01`;
    const shellDate = selected || todayKey();
    const dateLabel = formatDateLabel(shellDate).replace(/^./, (letter) => letter.toUpperCase());

    const pick = (date: string) => {
        setCalendarOpen(false);
        onSelect(date);
    };

    const dayBar = (
        <div className="flex shrink-0 items-center gap-[0.4rem] max-md:order-1">
            <Btn
                type="button"
                variant="outline"
                size="icon"
                className={iconBtn}
                aria-label="Día anterior"
                title="Día anterior"
                disabled={!selected}
                onClick={() => pick(addDays(shellDate, -1))}
            >
                <ChevronLeft className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
            </Btn>
            <Btn
                type="button"
                variant="outline"
                className="min-w-0 flex-1 justify-between md:hidden"
                aria-expanded={calendarOpen}
                aria-controls="agenda-dialog-calendar"
                onClick={() => setCalendarOpen((open) => !open)}
            >
                <CalendarDays className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                <span className="min-w-0 flex-1 truncate text-left">{dateLabel}</span>
                <ChevronDown
                    className={cn('size-[1.05rem] shrink-0 transition-transform', calendarOpen && 'rotate-180')}
                    aria-hidden
                    strokeWidth={2}
                />
            </Btn>
            <h3 className="m-0 min-w-0 flex-1 truncate text-center text-[length:var(--text-md)] max-md:hidden">{dateLabel}</h3>
            <Btn
                type="button"
                variant="outline"
                size="icon"
                className={iconBtn}
                aria-label="Día siguiente"
                title="Día siguiente"
                disabled={!selected}
                onClick={() => pick(addDays(shellDate, 1))}
            >
                <ChevronRight className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
            </Btn>
        </div>
    );

    return (
        <ConfirmDialog title={title} onDismiss={onDismiss} kind="workspace">
            {failed ? (
                <Empty>No se pudo cargar la agenda.</Empty>
            ) : (
                <div
                    data-agenda=""
                    className="flex min-h-0 w-full flex-1 flex-col gap-[var(--space-xs)] overflow-hidden md:grid md:h-full md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:grid-rows-[minmax(0,1fr)] md:gap-[var(--space-md)]"
                >
                    <div
                        id="agenda-dialog-calendar"
                        className={cn(
                            'flex shrink-0 flex-col gap-[var(--space-sm)] max-md:order-2 md:min-h-0 md:justify-center',
                            !calendarOpen && 'max-md:hidden',
                        )}
                    >
                        <CalendarMonth
                            month={shellMonth}
                            selected={selected}
                            tones={tones}
                            today={today}
                            onSelect={pick}
                            onMonthChange={onMonthChange}
                            legend={legend}
                        />
                    </div>
                    <div className="flex min-h-0 flex-1 flex-col gap-[var(--space-xs)] max-md:contents md:h-full">
                        {dayBar}
                        <div className="flex min-h-0 flex-1 flex-col max-md:order-3">
                            {timeline ?? <DayTimeline className="min-h-[12rem] flex-1" date={shellDate} stepMinutes={20} bands={[]} blocks={[]} />}
                        </div>
                        {actions ? <div className="grid shrink-0 grid-cols-2 gap-[0.5rem] *:w-full max-md:order-4">{actions}</div> : null}
                    </div>
                </div>
            )}
        </ConfirmDialog>
    );
}
