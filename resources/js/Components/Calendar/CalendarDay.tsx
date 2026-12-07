import { cva } from 'class-variance-authority';
import type { MouseEvent } from 'react';

import { formatDateLabel } from '@/lib/datetime';

import type { CalDay } from '@/lib/datetime';
import { cn } from '@/lib/utils';

const dayVariants = cva(
    'm-0 flex h-full w-full min-h-0 min-w-0 items-center justify-center rounded-md border-0 p-0 text-center font-mono text-[clamp(0.68rem,5cqh,var(--text-sm))] font-medium leading-none outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus',
    {
        variants: {
            tone: {
                empty: 'bg-day text-day-ink',
                has: 'bg-day-has text-day-has-ink',
                full: 'bg-day-full font-semibold text-day-full-ink',
            },
            muted: {
                true: 'cursor-default opacity-35',
                false: 'cursor-pointer',
            },
            past: {
                true: 'opacity-70 saturate-50',
                false: '',
            },
            paint: {
                true: '',
                false: '',
            },
        },
        compoundVariants: [{ muted: false, paint: true, class: 'cursor-crosshair' }],
        defaultVariants: {
            tone: 'empty',
            muted: false,
            past: false,
            paint: false,
        },
    },
);

type Props = {
    day: CalDay;
    tone?: 'empty' | 'has' | 'full';
    /** Sanatorium exception. Closed is faded green; a different schedule is solid green. */
    mark?: 'closed' | 'shifted' | 'off' | null;
    selected?: boolean;
    muted?: boolean;
    past?: boolean;
    disabled?: boolean;
    paint?: boolean;
    /** Spoken day state, e.g. «Con turnos» (taken from the calendar legend). */
    description?: string;
    isToday?: boolean;
    onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
};

export default function CalendarDay({
    day,
    tone = 'empty',
    mark = null,
    selected = false,
    muted = false,
    past = false,
    disabled = false,
    paint = false,
    description,
    isToday = false,
    onClick,
}: Props) {
    const faded = muted && mark !== 'shifted';
    const markLabel = mark === 'closed' ? 'Día cerrado' : mark === 'off' ? 'No atiende' : mark === 'shifted' ? 'Horario distinto' : undefined;
    const label = day.inMonth ? [formatDateLabel(day.key), isToday ? 'hoy' : null, description, markLabel].filter(Boolean).join(', ') : undefined;

    return (
        <button
            type="button"
            data-day={day.inMonth ? day.key : undefined}
            disabled={disabled || muted}
            aria-label={label}
            aria-pressed={paint || selected ? selected : undefined}
            aria-current={isToday ? 'date' : undefined}
            aria-hidden={day.inMonth ? undefined : true}
            tabIndex={day.inMonth ? undefined : -1}
            title={markLabel}
            className={cn(
                dayVariants({ tone, muted: faded, past: past && !faded && mark !== 'closed', paint: paint && !disabled && !muted }),
                mark === 'closed' && 'bg-day-closed text-day-closed-ink',
                mark === 'closed' && !faded && !selected && 'opacity-45',
                mark === 'off' && 'bg-status-pending text-status-pending-ink',
                mark === 'shifted' && 'bg-day-shifted text-day-shifted-ink',
                selected && 'bg-accent text-accent-ink shadow-[inset_0_0_0_2px_var(--color-day-ring)]',
                isToday && !selected && 'underline decoration-2 underline-offset-[0.2em]',
            )}
            onClick={onClick}
        >
            {day.day}
        </button>
    );
}
