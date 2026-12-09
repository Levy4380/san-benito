import CalendarMonth, { type CalLegendItem } from '@/Components/Calendar/CalendarMonth';
import { Btn } from '@/Components/Form/Btn';
import { clinicHours, clockMinutes, useClinic } from '@/lib/clinic';
import { addDays, pad2, wallDate, wallTime } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import { CalendarDays, ChevronDown, ChevronsLeft, ChevronsRight, Pencil } from 'lucide-react';
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';

const DAY_MINUTES = 24 * 60;

export type WeekInterval = { key: string | number; starts_at: string; ends_at: string };

export type WeekBlock = WeekInterval & { title: string; subtitle?: string | null; tone?: 'surgery' | 'pending' };

/** Week-only tones. `appointment`: a reservation that blocks (dashed accent); `ok` / `danger`: the preview being placed. */
export type WeekAgendaBlock = Omit<WeekBlock, 'tone'> & { tone?: 'surgery' | 'pending' | 'appointment' | 'ok' | 'danger' };

export type WeekFreeSlot = { starts_at: string; ends_at: string; label: string };

type Props = {
    /** First day of the range (Y-m-d). */
    start: string;
    days: number;
    /** Server wall clock (d17). */
    now: string;
    stepMinutes: number;
    bands: WeekInterval[];
    blocks: WeekAgendaBlock[];
    freeSlots: WeekFreeSlot[];
    onFreeSelect?: (startsAt: string) => void;
    onBlockSelect?: (block: WeekAgendaBlock) => void;
    /** Per-day «Editar franjas» (today or later). */
    onDayEdit?: (date: string) => void;
    onStartChange: (start: string) => void;
    /** Days the professional does not attend («No atiende» all day, d95): orange, no free slots. */
    offDates?: string[];
    /** Month calendar behind the range button. */
    month: string;
    tones: Record<string, 'empty' | 'has' | 'full'>;
    legend: CalLegendItem[];
    onMonthChange: (month: string) => void;
    /** Buttons at the right of the bar (e.g. «Configurar horarios»). */
    actions?: ReactNode;
    /** The range never starts before it (e.g. Mis turnos: today). */
    minDate?: string;
};

function minutesOf(value: string): number {
    const [hour, minute] = wallTime(value).split(':').map(Number);

    return (hour ?? 0) * 60 + (minute ?? 0);
}

function clipToDay(date: string, startsAt: string, endsAt: string): [number, number] {
    const start = wallDate(startsAt) < date ? 0 : minutesOf(startsAt);
    const end = wallDate(endsAt) > date ? DAY_MINUTES : minutesOf(endsAt);

    return [start, end];
}

function parts(dateKey: string): Date {
    const [year, month, day] = dateKey.split('-').map(Number);

    return new Date(year, (month ?? 1) - 1, day ?? 1);
}

function rangeLabel(first: string, last: string): string {
    const a = parts(first);
    const b = parts(last);
    const month = (date: Date) => date.toLocaleDateString('es-AR', { month: 'short' }).replace('.', '');

    if (a.getMonth() === b.getMonth()) {
        return `${a.getDate()}–${b.getDate()} ${month(b)} ${b.getFullYear()}`;
    }

    return `${a.getDate()} ${month(a)} – ${b.getDate()} ${month(b)} ${b.getFullYear()}`;
}

const iconBtn = 'size-[var(--control-h)] min-h-[var(--control-h)]';

/**
 * Week of one agenda (d62): one column per day with the franjas as bands, free slots «+ Asignar turno» /
 * «+ Sobreturno» always visible, reservations and the professional's surgeries as blocks. The bar moves the
 * range one week (« »); the range button folds the month calendar over the grid.
 */
export default function WeekAgenda({
    start,
    days,
    now,
    stepMinutes,
    bands,
    blocks,
    freeSlots,
    onFreeSelect,
    onBlockSelect,
    onDayEdit,
    onStartChange,
    month,
    tones,
    legend,
    onMonthChange,
    actions,
    minDate,
    offDates = [],
}: Props) {
    const clinic = useClinic();
    const [calendarOpen, setCalendarOpen] = useState(false);
    const calendarRef = useRef<HTMLDivElement>(null);
    const toggleRef = useRef<HTMLButtonElement>(null);
    const todayKey = wallDate(now);
    const dates = Array.from({ length: days }, (_, index) => addDays(start, index));
    const last = dates[dates.length - 1] ?? start;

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

    const columns = dates.map((date) => {
        const hours = clinicHours(date, clinic);
        const inDay = <T extends { starts_at: string; ends_at: string }>(items: T[]) =>
            items
                .filter((item) => wallDate(item.starts_at) <= date && wallDate(item.ends_at) >= date)
                .map((item) => ({ item, range: clipToDay(date, item.starts_at, item.ends_at) }))
                .filter(({ range: [from, to] }) => to > from);

        return { date, hours, off: offDates.includes(date), bands: inDay(bands), blocks: inDay(blocks), free: inDay(freeSlots) };
    });

    const ranges = columns.flatMap((column) => [...column.bands, ...column.blocks].map(({ range }) => range));
    const opens = columns.flatMap((column) => (column.hours ? [clockMinutes(column.hours.opensAt)] : []));
    const closes = columns.flatMap((column) => (column.hours ? [clockMinutes(column.hours.closesAt)] : []));
    const dayStart = opens.length ? Math.min(...opens) : clockMinutes(clinic.opensAt);
    const dayEnd = closes.length ? Math.max(...closes) : clockMinutes(clinic.closesAt);
    const firstHour = Math.floor(Math.min(dayStart, ...ranges.map(([from]) => from)) / 60);
    const lastHour = Math.ceil(Math.max(dayEnd, ...ranges.map(([, to]) => to)) / 60);
    const span = Math.max((lastHour - firstHour) * 60, 60);
    const step = Math.max(5, Math.min(stepMinutes, 120));
    const top = (minutes: number) => `${((minutes - firstHour * 60) / span) * 100}%`;
    const height = (minutes: number) => `${(Math.max(minutes, 0) / span) * 100}%`;
    const hourMarks = Array.from({ length: lastHour - firstHour + 1 }, (_, index) => firstHour + index);
    const bodyStyle = { height: `calc(${span / step} * var(--tl-week-step-h))` } as CSSProperties;
    const template = `var(--tl-gutter) repeat(${days}, minmax(0, 1fr))`;
    const nowMinutes = minutesOf(now);
    const go = (next: string) => {
        setCalendarOpen(false);
        onStartChange(minDate !== undefined && next < minDate ? minDate : next);
    };

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-[var(--space-sm)]">
            <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-[var(--space-sm)]">
                <span aria-hidden />
                <div className="flex items-center gap-[0.4rem]">
                    <Btn
                        type="button"
                        variant="outline"
                        size="icon"
                        className={iconBtn}
                        aria-label="7 días antes"
                        title="7 días antes"
                        disabled={minDate !== undefined && start <= minDate}
                        onClick={() => go(addDays(start, -days))}
                    >
                        <ChevronsLeft className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                    </Btn>
                    <Btn
                        type="button"
                        variant="outline"
                        ref={toggleRef}
                        className="min-w-[13rem] justify-between"
                        aria-expanded={calendarOpen}
                        aria-controls="week-agenda-calendar"
                        onClick={() => setCalendarOpen((open) => !open)}
                    >
                        <CalendarDays className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                        <span className="min-w-0 flex-1 truncate text-left">{rangeLabel(start, last)}</span>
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
                        aria-label="7 días después"
                        title="7 días después"
                        onClick={() => go(addDays(start, days))}
                    >
                        <ChevronsRight className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                    </Btn>
                    <Btn type="button" variant="outline" disabled={start === todayKey} onClick={() => go(todayKey)}>
                        Hoy
                    </Btn>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-[0.5rem]">{actions}</div>
            </div>

            {calendarOpen ? (
                <div id="week-agenda-calendar" ref={calendarRef} className="flex min-h-0 flex-1 items-center justify-center py-[var(--space-md)]">
                    <div className="flex h-[min(26rem,100%)] w-full max-w-[30rem] flex-col">
                        <CalendarMonth
                            month={month}
                            selected={start}
                            tones={tones}
                            today={todayKey}
                            minDate={minDate}
                            offDates={offDates}
                            onSelect={go}
                            onMonthChange={onMonthChange}
                            legend={legend}
                        />
                    </div>
                </div>
            ) : (
                <div className="timeline-wrap border-rule bg-paper flex min-h-0 flex-1 flex-col overflow-hidden rounded-[var(--radius-card)] border">
                    <div className="min-h-0 flex-1 overflow-y-auto">
                        <div className="grid" style={{ gridTemplateColumns: template }} role="group" aria-label="Agenda de la semana por día y hora">
                            <div className="border-rule bg-paper sticky top-0 z-[3] border-b" />
                            {columns.map(({ date, hours, off }) => {
                                const label = parts(date).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric' }).replace('.', '');
                                const editable = onDayEdit && hours !== null && !off && date >= todayKey;

                                return (
                                    <div
                                        key={date}
                                        className={cn(
                                            'border-rule sticky top-0 z-[3] flex min-w-0 items-center justify-center gap-[0.25rem] border-b border-l px-[0.25rem] py-[0.35rem]',
                                            date === todayKey ? 'bg-accent text-paper' : 'bg-paper text-ink',
                                        )}
                                    >
                                        <h3 className="m-0 truncate text-sm leading-[1.2] font-medium capitalize">
                                            {label}
                                            {hours === null ? (
                                                <span className="block text-[0.68rem] font-normal">Cerrado</span>
                                            ) : off ? (
                                                <span className="block text-[0.68rem] font-normal">No atiende</span>
                                            ) : null}
                                        </h3>
                                        {editable ? (
                                            <button
                                                type="button"
                                                className={cn(
                                                    'focus-visible:outline-focus inline-flex size-[1.75rem] shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-input)] outline-none focus-visible:outline-2',
                                                    date === todayKey ? 'hover:bg-paper/20' : 'text-ink-2 hover:bg-paper-2 hover:text-ink',
                                                )}
                                                aria-label={`Editar franjas del ${parts(date).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}`}
                                                title="Editar franjas"
                                                onClick={() => onDayEdit(date)}
                                            >
                                                <Pencil className="size-[0.9rem]" aria-hidden strokeWidth={2} />
                                            </button>
                                        ) : null}
                                    </div>
                                );
                            })}

                            <div className="relative my-[0.6rem]" style={bodyStyle}>
                                {hourMarks.map((hour) => (
                                    <span
                                        key={hour}
                                        className="text-ink-2 absolute right-[0.35rem] font-mono text-[0.68rem] leading-none"
                                        style={{ top: `calc(${top(hour * 60)} - 0.34rem)` }}
                                    >
                                        {pad2(hour)}:00
                                    </span>
                                ))}
                            </div>

                            {columns.map((column) => {
                                const pastTo =
                                    column.date < todayKey
                                        ? lastHour * 60
                                        : column.date > todayKey
                                          ? firstHour * 60
                                          : Math.min(Math.max(nowMinutes, firstHour * 60), lastHour * 60);

                                return (
                                    <div key={column.date} className="border-rule relative my-[0.6rem] min-w-0 border-l" style={bodyStyle}>
                                        {hourMarks.map((hour) => (
                                            <div
                                                key={hour}
                                                className="border-rule absolute right-0 left-0 border-t border-dashed"
                                                style={{ top: top(hour * 60) }}
                                            />
                                        ))}
                                        {column.hours === null ? (
                                            <div className="bg-day-closed text-day-closed-ink absolute inset-0 z-[1] px-[0.35rem] py-[0.5rem] text-center text-[length:var(--text-xs)] font-medium opacity-80">
                                                Sanatorio cerrado
                                            </div>
                                        ) : null}
                                        {column.hours !== null && column.off ? (
                                            <div className="bg-status-pending text-status-pending-ink absolute inset-0 z-[1] px-[0.35rem] py-[0.5rem] text-center text-[length:var(--text-xs)] font-medium opacity-80">
                                                No atiende
                                            </div>
                                        ) : null}
                                        {column.bands.map(({ item, range: [from, to] }) => (
                                            <div
                                                key={item.key}
                                                className="pointer-events-none absolute right-0 left-0 bg-[var(--tl-window-bg)]"
                                                style={{ top: top(from), height: height(to - from) }}
                                            />
                                        ))}
                                        {pastTo > firstHour * 60 ? (
                                            <div
                                                className="pointer-events-none absolute inset-x-0 top-0 z-[2] bg-[var(--tl-past-bg)]"
                                                style={{ height: height(pastTo - firstHour * 60) }}
                                            />
                                        ) : null}
                                        {onFreeSelect
                                            ? column.free.map(({ item, range: [from, to] }) => (
                                                  <button
                                                      key={item.starts_at}
                                                      type="button"
                                                      onClick={() => onFreeSelect(item.starts_at)}
                                                      aria-label={`${item.label} ${wallTime(item.starts_at)}–${wallTime(item.ends_at)}`}
                                                      className={cn(
                                                          'focus-visible:outline-focus absolute right-[0.15rem] left-[0.15rem] z-[1] flex cursor-pointer items-center overflow-hidden rounded-[var(--radius-input)] border border-dashed px-[0.3rem] text-left text-[0.66rem] leading-none whitespace-nowrap outline-none focus-visible:outline-2',
                                                          item.label === '+ Sobreturno'
                                                              ? 'border-ink-2/30 text-ink-2 hover:border-ink-2/70 hover:text-ink bg-transparent'
                                                              : 'border-accent/50 text-accent hover:border-accent bg-[var(--tl-paint-bg)]',
                                                      )}
                                                      style={{ top: `calc(${top(from)} + 1px)`, height: `calc(${height(to - from)} - 2px)` }}
                                                  >
                                                      <span className="font-mono">{wallTime(item.starts_at)}</span>&nbsp;{item.label}
                                                  </button>
                                              ))
                                            : null}
                                        {column.blocks.map(({ item, range: [from, to] }) => {
                                            const done = item.ends_at <= now;
                                            const Tag = onBlockSelect ? 'button' : 'div';

                                            return (
                                                <Tag
                                                    key={item.key}
                                                    {...(onBlockSelect ? { type: 'button' as const, onClick: () => onBlockSelect(item) } : {})}
                                                    className={cn(
                                                        'absolute right-[0.15rem] left-[0.15rem] z-[2] block overflow-hidden rounded-[var(--radius-input)] border px-[0.3rem] py-[0.1rem] text-left text-[0.66rem] leading-[1.2]',
                                                        item.tone === 'ok'
                                                            ? 'border-ok bg-status-attended text-status-attended-ink z-[3]'
                                                            : item.tone === 'danger'
                                                              ? 'border-danger bg-status-absent text-status-absent-ink z-[3]'
                                                              : item.tone === 'pending'
                                                                ? 'border-status-pending-ink/40 bg-status-pending text-status-pending-ink z-[3]'
                                                                : item.tone === 'appointment'
                                                                  ? 'border-accent text-accent bg-paper border-dashed'
                                                                  : done
                                                                    ? 'border-rule text-ink-2 bg-[var(--tl-done-bg)]'
                                                                    : item.tone === 'surgery'
                                                                      ? 'border-[var(--tl-surgery-border)] bg-[var(--tl-surgery-bg)] text-[var(--tl-surgery-ink)]'
                                                                      : 'border-[var(--tl-busy-border)] bg-[var(--tl-busy-bg)] text-[var(--tl-busy-ink)]',
                                                        onBlockSelect &&
                                                            'focus-visible:outline-focus cursor-pointer outline-none hover:brightness-95 focus-visible:outline-2',
                                                    )}
                                                    style={{ top: `calc(${top(from)} + 1px)`, height: `calc(${height(to - from)} - 2px)` }}
                                                >
                                                    <strong className="font-mono font-medium">{wallTime(item.starts_at)}</strong> {item.title}
                                                    {item.subtitle ? <span className="block truncate opacity-80">{item.subtitle}</span> : null}
                                                </Tag>
                                            );
                                        })}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
