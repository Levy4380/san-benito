import CalendarMonth, { type CalLegendItem } from '@/Components/Calendar/CalendarMonth';
import DayTimeline from '@/Components/Calendar/DayTimeline';
import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import Empty from '@/Components/Surfaces/Empty';
import Panel from '@/Components/Surfaces/Panel';
import { addDays, formatDateLabel, todayKey } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';

type Props = {
    title: string;
    /** Kept for callers; the phone day bar already names the date, so the header no longer repeats it. */
    message?: string;
    onDismiss: () => void;
    failed: boolean;
    month: string;
    selected: string | null;
    tones: Record<string, 'empty' | 'has'>;
    today?: string;
    legend: CalLegendItem[];
    onSelect: (date: string) => void;
    onMonthChange: (month: string) => void;
    panelTitle?: string;
    panel: ReactNode;
};

/**
 * Staff «Ver agenda» modal (professional or patient).
 * - md+: calendar 2fr | day panel 3fr, both visible.
 * - phone: the day is always on screen. A bar on top moves day by day (‹ ›) and its date button
 *   folds the month calendar open above the day; picking a date folds it again. No «‹ Calendario»
 *   step and no automatic jump from calendar to day.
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
    panelTitle,
    panel,
}: Props) {
    const [calendarOpen, setCalendarOpen] = useState(false);
    const shellMonth = month || `${todayKey().slice(0, 7)}-01`;
    const shellDate = selected || todayKey();
    const dateLabel = formatDateLabel(shellDate).replace(/^./, (letter) => letter.toUpperCase());

    const pick = (date: string) => {
        setCalendarOpen(false);
        onSelect(date);
    };

    const calendar = (
        <CalendarMonth
            month={shellMonth}
            selected={selected}
            tones={tones}
            today={today}
            onSelect={pick}
            onMonthChange={onMonthChange}
            legend={legend}
        />
    );

    const dayPanel = panel ?? (
        <DayTimeline className="mt-[var(--space-xs)] min-h-[12rem] flex-1" date={shellDate} stepMinutes={20} bands={[]} blocks={[]} />
    );

    return (
        <ConfirmDialog title={title} onDismiss={onDismiss} kind="workspace">
            {failed ? (
                <Empty>No se pudo cargar la agenda.</Empty>
            ) : (
                <div
                    data-agenda=""
                    className="flex min-h-0 w-full flex-1 flex-col gap-[var(--space-xs)] overflow-hidden max-md:overflow-y-auto md:grid md:h-full md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:grid-rows-[minmax(0,1fr)] md:items-stretch md:gap-[var(--space-md)]"
                >
                    <div className="flex shrink-0 items-center gap-[0.4rem] md:hidden">
                        <Btn
                            type="button"
                            variant="outline"
                            size="icon"
                            className="size-[var(--control-h)] min-h-[var(--control-h)]"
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
                            className="min-w-0 flex-1 justify-between"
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
                        <Btn
                            type="button"
                            variant="outline"
                            size="icon"
                            className="size-[var(--control-h)] min-h-[var(--control-h)]"
                            aria-label="Día siguiente"
                            title="Día siguiente"
                            disabled={!selected}
                            onClick={() => pick(addDays(shellDate, 1))}
                        >
                            <ChevronRight className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        </Btn>
                    </div>
                    <div
                        id="agenda-dialog-calendar"
                        className={cn('flex min-h-0 shrink-0 flex-col md:h-full md:items-center md:justify-center', !calendarOpen && 'max-md:hidden')}
                    >
                        {calendar}
                    </div>
                    <div className="flex min-h-0 flex-1 flex-col md:h-full">
                        <Panel title={panelTitle} className="h-full min-h-0 gap-0 max-md:[&>h2]:sr-only">
                            {dayPanel}
                        </Panel>
                    </div>
                </div>
            )}
        </ConfirmDialog>
    );
}
