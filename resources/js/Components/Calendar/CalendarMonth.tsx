import CalendarDay from '@/Components/Calendar/CalendarDay';
import CalendarLegendSwatch from '@/Components/Calendar/CalendarLegendSwatch';
import { Btn } from '@/Components/Form/Btn';
import { clinicDayMark, isoWeekday, useClinic } from '@/lib/clinic';
import { addMonths, isWeekendKey, lastDateOfMonth, monthGrid, monthTitle, wallDate } from '@/lib/datetime';
import { phoneSurfaceRadiusClass } from '@/lib/mobile-chrome';
import { cn } from '@/lib/utils';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PointerEvent, useRef } from 'react';

const WEEKDAYS = [
    ['D', 'Domingo'],
    ['L', 'Lunes'],
    ['M', 'Martes'],
    ['X', 'Miércoles'],
    ['J', 'Jueves'],
    ['V', 'Viernes'],
    ['S', 'Sábado'],
] as const;

type Tone = 'empty' | 'has' | 'full';

export type CalLegendItem = { tone: Tone | 'closed' | 'shifted' | 'off' | 'selected'; label: string };

type Props = {
    month: string;
    selected?: string | null;
    tones?: Record<string, Tone>;
    onSelect?: (date: string) => void;
    onPaint?: (date: string, selected: boolean) => void;
    onMonthChange: (month: string) => void;
    paint?: boolean;
    selectedDates?: string[];
    blockWeekends?: boolean;
    /** Y-m-d days that cannot be painted or selected. */
    disabledDates?: string[];
    /** ISO weekdays (1 = lunes … 7 = domingo) the sanatorium does not open. */
    closedWeekdays?: number[];
    /** Y-m-d days the professional does not attend («No atiende» all day, d95): orange. */
    offDates?: Iterable<string>;
    minDate?: string;
    /** Y-m-d (or wall datetime) from the server. Days before it stay clickable, at lower opacity. */
    today?: string;
    legend?: CalLegendItem[];
};

export default function CalendarMonth({
    month,
    selected,
    tones,
    onSelect,
    onPaint,
    onMonthChange,
    paint,
    selectedDates,
    blockWeekends,
    disabledDates,
    closedWeekdays,
    offDates,
    minDate,
    today,
    legend,
}: Props) {
    const clinic = useClinic();
    const days = monthGrid(month);
    const offSet = new Set(offDates ?? []);
    /* The sanatorium closed wins over «No atiende»; both are shown apart from the free / busy tones. */
    const marks = days.map((day) => {
        if (!day.inMonth) {
            return null;
        }
        const mark = clinicDayMark(day.key, clinic);

        return mark === 'closed' ? mark : offSet.has(day.key) ? ('off' as const) : mark;
    });
    const shownLegend = [
        ...(legend ?? []),
        ...(marks.some((mark) => mark === 'closed') ? [{ tone: 'closed' as const, label: 'Cerrado' }] : []),
        ...(marks.some((mark) => mark === 'off') ? [{ tone: 'off' as const, label: 'No atiende' }] : []),
        ...(marks.some((mark) => mark === 'shifted') ? [{ tone: 'shifted' as const, label: 'Horario distinto' }] : []),
    ];
    const todayKey = today ? wallDate(today) : null;
    const toneLabel = new Map((legend ?? []).map((item) => [item.tone, item.label]));
    const prevDisabled = Boolean(minDate && lastDateOfMonth(addMonths(month, -1)) < minDate);
    const painting = useRef<boolean | null>(null);
    const selectedRef = useRef(selectedDates);
    const paintRef = useRef(onPaint);
    selectedRef.current = selectedDates;
    paintRef.current = onPaint;

    const applyPaint = (key: string, on: boolean) => {
        paintRef.current?.(key, on);
    };

    const dayFromPoint = (x: number, y: number) => {
        const el = document.elementFromPoint(x, y);

        return el?.closest<HTMLButtonElement>('[data-day]') ?? null;
    };

    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        if (!paint || event.button !== 0) {
            return;
        }
        const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-day]');
        if (!btn || btn.disabled) {
            return;
        }
        event.preventDefault();
        const key = btn.dataset.day;
        if (!key) {
            return;
        }
        const on = !(selectedRef.current ?? []).includes(key);
        painting.current = on;
        applyPaint(key, on);
        event.currentTarget.setPointerCapture(event.pointerId);
    };

    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (painting.current === null) {
            return;
        }
        const btn = dayFromPoint(event.clientX, event.clientY);
        if (btn && !btn.disabled && btn.dataset.day) {
            applyPaint(btn.dataset.day, painting.current);
        }
    };

    const endPaint = () => {
        painting.current = null;
    };

    return (
        <div
            className={cn(
                'border-rule bg-paper @container [container-type:size] flex h-full min-h-0 w-full flex-col overflow-hidden rounded-lg border p-[var(--space-2xs)] md:p-[var(--space-sm)]',
                /* Phone: near-square, capped so short viewports (e.g. 340×525) keep toolbar + CTA visible */
                'max-md:mx-auto max-md:aspect-square max-md:h-auto max-md:max-h-[min(100%,50dvh)] max-md:w-full max-md:max-w-[min(100%,50dvh)]',
                phoneSurfaceRadiusClass,
            )}
        >
            <div className="mb-[var(--space-2xs)] flex shrink-0 items-center justify-between gap-[0.35rem]">
                <Btn
                    type="button"
                    variant="outline"
                    size="icon"
                    className="shrink-0"
                    aria-label="Mes anterior"
                    disabled={prevDisabled}
                    onClick={() => onMonthChange(addMonths(month, -1))}
                >
                    <ChevronLeft className="size-[1.35rem] shrink-0" aria-hidden strokeWidth={2} />
                </Btn>
                <h2 className="min-w-0 flex-1 text-center text-[clamp(0.75rem,6.5cqh,var(--text-md))] leading-[1.2] first-letter:uppercase">
                    {monthTitle(month)}
                </h2>
                <Btn
                    type="button"
                    variant="outline"
                    size="icon"
                    className="shrink-0"
                    aria-label="Mes siguiente"
                    onClick={() => onMonthChange(addMonths(month, 1))}
                >
                    <ChevronRight className="size-[1.35rem] shrink-0" aria-hidden strokeWidth={2} />
                </Btn>
            </div>
            <div
                className={`grid min-h-0 flex-1 grid-cols-7 items-stretch justify-items-stretch gap-[clamp(0.12rem,1.2cqh,0.35rem)] [grid-template-rows:auto_repeat(6,minmax(0,1fr))]${paint ? 'touch-none select-none' : ''}`}
                onPointerDown={paint ? onPointerDown : undefined}
                onPointerMove={paint ? onPointerMove : undefined}
                onPointerUp={paint ? endPaint : undefined}
                onPointerCancel={paint ? endPaint : undefined}
                onLostPointerCapture={paint ? endPaint : undefined}
            >
                {WEEKDAYS.map(([short, long]) => (
                    <div
                        key={short}
                        className="text-ink-2 flex min-h-0 w-full items-center justify-center py-[0.15rem] font-sans text-xs leading-none font-medium tracking-normal uppercase"
                    >
                        <span aria-hidden>{short}</span>
                        <span className="sr-only">{long}</span>
                    </div>
                ))}
                {days.map((day, index) => {
                    const tone = tones?.[day.key] ?? 'empty';
                    const mark = marks[index] ?? null;
                    const blocked = Boolean(
                        (blockWeekends && isWeekendKey(day.key)) || disabledDates?.includes(day.key) || closedWeekdays?.includes(isoWeekday(day.key)),
                    );
                    const isPast = Boolean(minDate && day.key < minDate);
                    const isDimmed = Boolean(todayKey && day.inMonth && day.key < todayKey);
                    const isMuted = !day.inMonth || blocked || isPast;
                    const isSelected = !isMuted && (selected === day.key || Boolean(selectedDates?.includes(day.key)));

                    return (
                        <CalendarDay
                            key={day.key}
                            day={day}
                            tone={tone}
                            mark={mark}
                            selected={isSelected}
                            muted={isMuted}
                            past={isDimmed}
                            disabled={isMuted}
                            paint={paint}
                            isToday={todayKey === day.key}
                            description={toneLabel.get(tone)}
                            onClick={(event) => {
                                if (isMuted) {
                                    return;
                                }
                                if (paint) {
                                    /* Keyboard (detail 0) has no pointer stroke: Enter / Space toggle the day. */
                                    if (event.detail === 0) {
                                        onPaint?.(day.key, !(selectedDates ?? []).includes(day.key));
                                    }
                                    return;
                                }
                                onSelect?.(day.key);
                            }}
                        />
                    );
                })}
            </div>
            {shownLegend.length > 0 ? (
                <div
                    data-cal-legend=""
                    className="text-ink-2 mt-[0.35rem] flex shrink-0 flex-wrap items-center gap-x-[0.65rem] gap-y-[0.2rem] text-xs leading-[1.2]"
                >
                    {shownLegend.map((item) => (
                        <span key={item.tone} className="inline-flex max-w-none shrink-0 items-center gap-1">
                            <CalendarLegendSwatch tone={item.tone} /> {item.label}
                        </span>
                    ))}
                </div>
            ) : null}
        </div>
    );
}
