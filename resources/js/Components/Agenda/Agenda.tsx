import CalendarMonth, { type CalLegendItem } from '@/Components/Calendar/CalendarMonth';
import DayTimeline from '@/Components/Calendar/DayTimeline';
import { Btn } from '@/Components/Form/Btn';
import { clinicHours, useClinic } from '@/lib/clinic';
import { addDays, formatDateLabel, todayKey, wallDate } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import { CalendarDays, ChevronDown, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { useAgendaMode } from './useAgendaMode';

const WEEK = 7;

export type AgendaProps = {
    /** First day of the month shown by the folded calendar (Y-m-d). */
    month: string;
    /** Selected day (Y-m-d). `null` while the caller is still loading it: today is shown meanwhile. */
    selected: string | null;
    tones: Record<string, 'empty' | 'has' | 'full'>;
    /** Y-m-d or wall datetime from the server (d17). */
    today?: string;
    legend: CalLegendItem[];
    /** Days before it cannot be picked (e.g. booking or scheduling). */
    minDate?: string;
    /** `weekStart` is the first day of the strip after the change, for callers that load the week. */
    onSelect: (date: string, weekStart: string) => void;
    onMonthChange: (month: string) => void;
    /**
     * First day of the 7-day strip. Leave it out and the agenda keeps it: it starts on the selected
     * day and stays put while the picked day is inside it.
     */
    weekStart?: string;
    /** Y-m-d days the professional does not attend («No atiende» all day, d95): orange in the strip and the calendar. */
    offDates?: Iterable<string>;
    /** Days with a dot in the strip. Defaults to the days whose tone is `has` or `full`. */
    marks?: Iterable<string>;
    /** The day itself (usually a bare `DayTimeline`). */
    children?: ReactNode;
    /**
     * The week (usually a `WeekAgenda`), shown instead of the strip and the day when the agenda has room for it
     * (d68). Never inside a modal. Leave it out and the agenda always shows the day.
     */
    week?: ReactNode;
    /** Page actions (e.g. «Solicitar cirugía»). Day mode: a full-width row above « [fecha ▾] ». Week mode: pass them to the `WeekAgenda` too (right of its bar). */
    actions?: ReactNode;
    /** Classes for the day view only (e.g. a max width that would cramp the week). */
    dayClassName?: string;
    className?: string;
};

const iconBtn = 'size-[var(--control-h)] min-h-[var(--control-h)] shrink-0';

function weekdayShort(date: string): string {
    const [year, month, day] = date.split('-').map(Number);

    return new Date(year, (month ?? 1) - 1, day ?? 1).toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', '');
}

/**
 * The one agenda (Mi agenda, Mis turnos, «Ver agenda», cirugías, asignar y reprogramar turnos):
 * « [fecha ▾] » to jump a week, the 7-day strip, and the day below. With `week`, it shows the week instead
 * whenever it has room and is not in a modal (d68). The date button folds the month
 * calendar over the strip and the day; picking a date, or a click outside, folds it again.
 * Contextual actions (the bar above, the button below) are not part of it: each screen puts its own.
 */
export default function Agenda({
    month,
    selected,
    tones,
    today,
    legend,
    minDate,
    onSelect,
    onMonthChange,
    weekStart,
    marks,
    offDates,
    children,
    week,
    actions,
    dayClassName,
    className,
}: AgendaProps) {
    const [rootRef, mode] = useAgendaMode();
    const clinic = useClinic();
    const calendarId = useId();
    const [calendarOpen, setCalendarOpen] = useState(false);
    const calendarRef = useRef<HTMLDivElement>(null);
    const toggleRef = useRef<HTMLButtonElement>(null);
    const todayDate = today ? wallDate(today) : todayKey();
    const day = selected ?? todayDate;
    const [ownStart, setOwnStart] = useState(day);
    const inside = (start: string) => day >= start && day <= addDays(start, WEEK - 1);
    /* Uncontrolled: the strip follows the selected day only when it falls outside it. */
    const start = weekStart ?? (inside(ownStart) ? ownStart : day);
    const days = Array.from({ length: WEEK }, (_, index) => addDays(start, index));
    const offSet = new Set(offDates ?? []);
    const marked = new Set(marks ?? Object.keys(tones).filter((date) => tones[date] === 'has' || tones[date] === 'full'));
    const dateLabel = formatDateLabel(day).replace(/^./, (letter) => letter.toUpperCase());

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

    const go = (date: string, nextStart: string) => {
        setCalendarOpen(false);
        setOwnStart(nextStart);
        onSelect(date, nextStart);
    };

    /* From the calendar: the strip keeps its days while the date is inside them. */
    const pick = (date: string) => go(date, date >= start && date <= addDays(start, WEEK - 1) ? start : date);

    /* « »: the strip and the selected day move one week together. */
    const backDisabled = !selected || (minDate !== undefined && addDays(start, -1) < minDate);
    const jump = (delta: number) => {
        const target = addDays(day, delta);

        go(minDate && target < minDate ? minDate : target, addDays(start, delta));
    };

    if (week && mode === 'week') {
        return (
            <div ref={rootRef} data-agenda="week" className={cn('flex min-h-0 w-full flex-1 flex-col overflow-hidden', className)}>
                {week}
            </div>
        );
    }

    return (
        <div ref={rootRef} data-agenda="day" className={cn('flex min-h-0 w-full flex-1 flex-col overflow-hidden', className)}>
            <div className={cn('flex min-h-0 w-full flex-1 flex-col gap-[var(--space-xs)]', dayClassName)}>
                {actions ? <div className="flex shrink-0 items-center gap-[0.4rem] [&>*]:min-w-0 [&>*]:flex-1">{actions}</div> : null}
                <div className="flex shrink-0 items-center gap-[0.4rem]">
                    <Btn
                        type="button"
                        variant="outline"
                        size="icon"
                        className={iconBtn}
                        aria-label="Semana anterior"
                        title="Semana anterior"
                        disabled={backDisabled}
                        onClick={() => jump(-WEEK)}
                    >
                        <ChevronsLeft className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                    </Btn>
                    <Btn
                        type="button"
                        variant="outline"
                        ref={toggleRef}
                        className="min-w-0 flex-1 justify-between"
                        aria-expanded={calendarOpen}
                        aria-controls={calendarId}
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
                        className={iconBtn}
                        aria-label="Semana siguiente"
                        title="Semana siguiente"
                        disabled={!selected}
                        onClick={() => jump(WEEK)}
                    >
                        <ChevronsRight className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                    </Btn>
                </div>

                {calendarOpen ? (
                    <div id={calendarId} ref={calendarRef} className="flex min-h-0 flex-1 flex-col items-center justify-center py-[var(--space-md)]">
                        {/* CalendarMonth fills its parent's height from md+ (container queries), so it gets one. */}
                        <div className="flex w-full max-w-[28rem] flex-col md:h-[min(24rem,100%)]">
                            <CalendarMonth
                                month={month || `${day.slice(0, 7)}-01`}
                                selected={selected}
                                tones={tones}
                                today={todayDate}
                                minDate={minDate}
                                offDates={offSet}
                                onSelect={pick}
                                onMonthChange={onMonthChange}
                                legend={legend}
                            />
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="grid shrink-0 grid-cols-7 gap-[0.3rem]" role="group" aria-label="Días de la semana">
                            {days.map((date) => {
                                const on = date === selected;
                                const closed = clinicHours(date, clinic) === null;
                                const off = !closed && offSet.has(date);
                                const before = minDate !== undefined && date < minDate;

                                return (
                                    <button
                                        key={date}
                                        type="button"
                                        aria-pressed={on}
                                        aria-label={
                                            formatDateLabel(date) +
                                            (date === todayDate ? ', hoy' : '') +
                                            (closed ? ', cerrado' : off ? ', no atiende' : '')
                                        }
                                        disabled={before}
                                        onClick={() => go(date, start)}
                                        className={cn(
                                            'focus-visible:outline-focus flex min-h-[3.25rem] min-w-0 cursor-pointer flex-col items-center justify-center gap-[0.1rem] rounded-[var(--radius-input)] border outline-none focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-40',
                                            on ? 'border-accent bg-accent text-paper' : 'border-rule bg-paper text-ink hover:bg-paper-2',
                                            closed && !on && 'bg-day-closed/50',
                                            off && !on && 'bg-status-pending text-status-pending-ink',
                                        )}
                                    >
                                        <span className="text-[0.7rem] capitalize">{weekdayShort(date)}</span>
                                        <span className={cn('font-mono text-sm font-semibold', date === todayDate && !on && 'underline')}>
                                            {Number(date.slice(8, 10))}
                                        </span>
                                        <span
                                            aria-hidden
                                            className={cn(
                                                'size-[0.3rem] rounded-full',
                                                marked.has(date) ? (on ? 'bg-paper' : 'bg-accent') : 'bg-transparent',
                                            )}
                                        />
                                    </button>
                                );
                            })}
                        </div>
                        <div className="flex min-h-0 flex-1 flex-col">
                            {children ?? <DayTimeline className="min-h-[12rem] flex-1" date={day} stepMinutes={20} bands={[]} blocks={[]} />}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
