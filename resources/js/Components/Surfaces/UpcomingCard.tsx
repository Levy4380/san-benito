import { focusVisibleClass } from '@/lib/clinico-control';
import { dayHeading, wallTime } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import { Info } from 'lucide-react';

export type UpcomingTone = 'appointment' | 'surgery';

const toneBand: Record<UpcomingTone, string> = { appointment: 'bg-accent text-accent-ink', surgery: 'bg-ok text-white' };

type Props = {
    tone: UpcomingTone;
    startsAt: string;
    endsAt: string;
    /** Main line (the professional, or the patient for staff). */
    title: string;
    lines: string[];
    /** Opens the detail dialog: the whole card is the button. */
    onOpen: () => void;
    className?: string;
};

/**
 * Card of a turno (blue header) or cirugía (green header): day and time on the band, data below. Clickable as a whole and
 * opens the detail. «Próximos» and every home use it, so a turno looks the same wherever the person sees it.
 */
export default function UpcomingCard({ tone, startsAt, endsAt, title, lines, onOpen, className }: Props) {
    return (
        <button
            type="button"
            onClick={onOpen}
            aria-haspopup="dialog"
            aria-label={`Ver detalle del ${tone === 'surgery' ? 'cirugía' : 'turno'} · ${dayHeading(startsAt)}, ${wallTime(startsAt)}`}
            className={cn(
                'border-rule bg-paper-2 hover:border-accent block min-h-fit w-full cursor-pointer rounded-[var(--radius-card)] border p-0 text-left transition-[border-color] duration-[150ms] ease-out',
                focusVisibleClass,
                className,
            )}
        >
            <span
                className={cn(
                    'flex items-baseline justify-between gap-[0.5rem] rounded-t-[calc(var(--radius-card)-1px)] px-[0.75rem] py-[0.6rem] text-[0.95rem] font-semibold tracking-[0.02em] uppercase',
                    toneBand[tone],
                )}
            >
                <span className="min-w-0 truncate">{dayHeading(startsAt)}</span>
                <span className="shrink-0 font-mono text-[1.15rem] leading-none tabular-nums">
                    {wallTime(startsAt)} — {wallTime(endsAt)}
                </span>
            </span>
            <span className="flex items-center justify-between gap-[0.5rem] px-[0.75rem] py-[0.7rem]">
                <span className="grid min-w-0 gap-[0.2rem]">
                    <span className="font-display text-ink truncate text-[length:var(--text-md)] font-semibold">{title}</span>
                    {lines.map((line) => (
                        <span key={line} className="text-ink-2 truncate text-[0.8125rem]">
                            {line}
                        </span>
                    ))}
                </span>
                <span className="bg-accent-soft text-accent grid size-[2rem] shrink-0 place-items-center rounded-full" aria-hidden>
                    <Info className="size-[1.05rem]" strokeWidth={2} />
                </span>
            </span>
        </button>
    );
}
