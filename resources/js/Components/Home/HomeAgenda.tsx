import Empty from '@/Components/Surfaces/Empty';
import { ResultList } from '@/Components/Surfaces/Results';
import UpcomingCard, { type UpcomingTone } from '@/Components/Surfaces/UpcomingCard';
import { focusVisibleClass } from '@/lib/clinico-control';
import { addDays, todayKey } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import { useMemo, useState } from 'react';

export type HomeAgendaItem = {
    key: string;
    tone: UpcomingTone;
    starts_at: string;
    ends_at: string;
    title: string;
    lines: string[];
    onOpen: () => void;
};

type Props = {
    items: HomeAgendaItem[];
    /** Week strip (Monday to Sunday) that picks the day; without it the list shows every item. */
    week?: boolean;
    emptyText: string;
    listLabel: string;
};

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/** Monday of the week that holds `dateKey` (`Y-m-d`). */
function mondayOf(dateKey: string): string {
    const [year, month, day] = dateKey.split('-').map(Number);
    const weekday = (new Date(year, (month ?? 1) - 1, day).getDay() + 6) % 7;

    return addDays(dateKey, -weekday);
}

/** Week strip + cards of the picked day (or the plain list): turnos and cirugías use the same card as «Próximos». */
export default function HomeAgenda({ items, week = false, emptyText, listLabel }: Props) {
    const today = todayKey();
    const days = useMemo(() => {
        const monday = mondayOf(today);

        return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
    }, [today]);
    const [picked, setPicked] = useState(today);
    const sorted = useMemo(() => [...items].sort((a, b) => a.starts_at.localeCompare(b.starts_at)), [items]);
    const visible = week ? sorted.filter((item) => item.starts_at.slice(0, 10) === picked) : sorted;

    return (
        <>
            {week ? (
                <div
                    role="group"
                    aria-label="Semana"
                    className="border-rule mb-[var(--space-sm)] grid shrink-0 grid-cols-7 gap-[0.25rem] border-b pb-[var(--space-sm)]"
                >
                    {days.map((day, index) => {
                        const count = sorted.filter((item) => item.starts_at.slice(0, 10) === day).length;
                        const selected = day === picked;

                        return (
                            <button
                                key={day}
                                type="button"
                                aria-pressed={selected}
                                aria-label={`${day === today ? 'Hoy, ' : ''}${day.slice(8, 10)}: ${count === 0 ? 'sin actividad' : count === 1 ? '1 actividad' : `${count} actividades`}`}
                                onClick={() => setPicked(day)}
                                className={cn(
                                    'text-ink grid min-h-[var(--control-h)] cursor-pointer justify-items-center gap-[0.1rem] rounded-md border px-0 py-[0.35rem] transition-[background-color,border-color] duration-[150ms] ease-out',
                                    selected ? 'border-accent bg-accent text-accent-ink' : 'border-rule bg-paper hover:border-accent',
                                    day === today && !selected && 'border-accent',
                                    focusVisibleClass,
                                )}
                            >
                                <span className={cn('text-xs', selected ? 'text-accent-ink' : 'text-ink-2')}>{WEEKDAYS[index]}</span>
                                <span className="font-display text-[length:var(--text-md)] leading-none font-semibold">
                                    {Number(day.slice(8, 10))}
                                </span>
                                <span className={cn('font-mono text-xs leading-none', selected ? 'text-accent-ink' : 'text-ink-2')}>
                                    {count === 0 ? '–' : count}
                                </span>
                            </button>
                        );
                    })}
                </div>
            ) : null}
            {visible.length === 0 ? (
                <Empty>{emptyText}</Empty>
            ) : (
                <ResultList role="list" aria-label={listLabel} className="auto-rows-max md:grid-cols-2 xl:grid-cols-3">
                    {visible.map((item) => (
                        <div role="listitem" key={item.key}>
                            <UpcomingCard
                                tone={item.tone}
                                startsAt={item.starts_at}
                                endsAt={item.ends_at}
                                title={item.title}
                                lines={item.lines}
                                onOpen={item.onOpen}
                            />
                        </div>
                    ))}
                </ResultList>
            )}
        </>
    );
}
