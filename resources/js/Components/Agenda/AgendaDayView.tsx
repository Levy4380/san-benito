import CalendarMonth, { type CalLegendItem } from '@/Components/Calendar/CalendarMonth';
import DayTimeline from '@/Components/Calendar/DayTimeline';
import { Btn } from '@/Components/Form/Btn';
import { addDays, formatDateLabel, todayKey } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export type AgendaDayViewProps = {
    month: string;
    selected: string | null;
    tones: Record<string, 'empty' | 'has' | 'full'>;
    today?: string;
    legend: CalLegendItem[];
    onSelect: (date: string) => void;
    onMonthChange: (month: string) => void;
    /** Up to two buttons side by side under the day (e.g. «Editar franjas» · «Programar horarios»). */
    actions?: ReactNode;
    /** The day itself: a bare `DayTimeline`, where everything for that day is managed. */
    timeline: ReactNode;
    /**
     * Phone layout at every width: the calendar folds behind the date button. Modals use it (a modal on
     * desktop looks like its phone view); pages keep calendar | day from md+.
     */
    compact?: boolean;
    /** « » around the day bar: jump 7 days (week agenda on the phone, d62). */
    weekJump?: boolean;
    /** Between the day bar and the timeline (e.g. the 7-day strip). */
    strip?: ReactNode;
    className?: string;
};

const iconBtn = 'size-[var(--control-h)] min-h-[var(--control-h)]';

/**
 * The one agenda view (Mi agenda and the staff «Ver agenda» modals). The date appears once, in the
 * day bar (‹ fecha ›); the day below is only its timeline, and up to two actions sit under it.
 * - page, md+: calendar | day bar + timeline + actions.
 * - `compact` (modals, every width) and phone:
 *   day bar + timeline + actions; the date button folds the calendar open between the bar
 *   and the day, and picking a date folds it again. No «‹ Calendario» step, no automatic jump.
 */
export default function AgendaDayView({
    month,
    selected,
    tones,
    today,
    legend,
    onSelect,
    onMonthChange,
    actions,
    timeline,
    compact = false,
    weekJump = false,
    strip,
    className,
}: AgendaDayViewProps) {
    const [calendarOpen, setCalendarOpen] = useState(false);
    const calendarRef = useRef<HTMLDivElement>(null);
    const toggleRef = useRef<HTMLButtonElement>(null);

    /* A click outside the open calendar (and its date button) closes it. */
    useEffect(() => {
        if (!calendarOpen) {
            return;
        }
        const close = (event: PointerEvent) => {
            const target = event.target as Node;
            if (!calendarRef.current?.contains(target) && !toggleRef.current?.contains(target)) {
                setCalendarOpen(false);
            }
        };
        document.addEventListener('pointerdown', close);

        return () => document.removeEventListener('pointerdown', close);
    }, [calendarOpen]);
    const shellMonth = month || `${todayKey().slice(0, 7)}-01`;
    const shellDate = selected || todayKey();
    const dateLabel = formatDateLabel(shellDate).replace(/^./, (letter) => letter.toUpperCase());

    const pick = (date: string) => {
        setCalendarOpen(false);
        onSelect(date);
    };

    /* `split` = calendar | day from md+; compact keeps the phone layout everywhere. */
    const split = !compact;

    const dayBar = (
        <div className={cn('flex shrink-0 items-center gap-[0.4rem]', split ? 'max-md:order-1' : 'order-1')}>
            {weekJump ? (
                <Btn
                    type="button"
                    variant="outline"
                    size="icon"
                    className={iconBtn}
                    aria-label="7 días antes"
                    title="7 días antes"
                    disabled={!selected}
                    onClick={() => pick(addDays(shellDate, -7))}
                >
                    <ChevronsLeft className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                </Btn>
            ) : null}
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
                className={cn('min-w-0 flex-1 justify-between', split && 'md:hidden')}
                aria-expanded={calendarOpen}
                ref={toggleRef}
                aria-controls="agenda-calendar"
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
            {split ? <h3 className="m-0 min-w-0 flex-1 truncate text-center text-[length:var(--text-md)] max-md:hidden">{dateLabel}</h3> : null}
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
            {weekJump ? (
                <Btn
                    type="button"
                    variant="outline"
                    size="icon"
                    className={iconBtn}
                    aria-label="7 días después"
                    title="7 días después"
                    disabled={!selected}
                    onClick={() => pick(addDays(shellDate, 7))}
                >
                    <ChevronsRight className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                </Btn>
            ) : null}
        </div>
    );

    return (
        <div
            data-agenda=""
            className={cn(
                'flex min-h-0 w-full flex-1 flex-col gap-[var(--space-xs)] overflow-hidden',
                split && 'md:grid md:h-full md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:grid-rows-[minmax(0,1fr)] md:gap-[var(--space-md)]',
                className,
            )}
        >
            <div
                id="agenda-calendar"
                ref={calendarRef}
                className={cn(
                    'flex flex-col',
                    /* Open, it takes the day's place (same height, so the actions don't move) with room above and below. */
                    split
                        ? 'max-md:order-2 max-md:min-h-0 max-md:flex-1 max-md:justify-center max-md:py-[var(--space-md)] md:min-h-0 md:justify-center'
                        : 'order-2 min-h-0 flex-1 items-center justify-center py-[var(--space-md)]',
                    !calendarOpen && (split ? 'max-md:hidden' : 'hidden'),
                )}
            >
                {/* CalendarMonth fills its parent's height from md+ (container queries), so compact gives it one. */}
                <div className={cn('flex w-full flex-col', split ? 'md:h-full md:justify-center' : 'max-w-[28rem] md:h-[min(24rem,100%)]')}>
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
            </div>
            <div className={cn('flex min-h-0 flex-1 flex-col gap-[var(--space-xs)]', split ? 'max-md:contents md:h-full' : 'contents')}>
                {dayBar}
                {strip ? (
                    <div className={cn('shrink-0', split ? 'max-md:order-2' : 'order-2', calendarOpen && (split ? 'max-md:hidden' : 'hidden'))}>
                        {strip}
                    </div>
                ) : null}
                {/* While the calendar is open the day hides, until a date is picked or the calendar closes. */}
                <div
                    className={cn(
                        'flex min-h-0 flex-1 flex-col',
                        split ? 'max-md:order-3' : 'order-3',
                        calendarOpen && (split ? 'max-md:hidden' : 'hidden'),
                    )}
                >
                    {timeline ?? <DayTimeline className="min-h-[12rem] flex-1" date={shellDate} stepMinutes={20} bands={[]} blocks={[]} />}
                </div>
                {actions ? (
                    /* Any action closes the calendar first, like a click outside it. */
                    <div
                        className={cn('grid shrink-0 grid-cols-2 gap-[0.5rem] *:w-full', split ? 'max-md:order-4' : 'order-4')}
                        onClickCapture={() => setCalendarOpen(false)}
                    >
                        {actions}
                    </div>
                ) : null}
            </div>
        </div>
    );
}
