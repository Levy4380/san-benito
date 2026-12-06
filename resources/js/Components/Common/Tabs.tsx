import { focusVisibleClass } from '@/lib/clinico-control';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';
import { useRef, type KeyboardEvent } from 'react';

export type TabOption<T extends string> = {
    value: T;
    label: string;
    icon?: LucideIcon;
};

type Props<T extends string> = {
    options: readonly TabOption<T>[];
    value: T;
    onChange: (value: T) => void;
    /** Accessible name of the tablist. */
    label: string;
    /** Id prefix: each tab controls `${idPrefix}-panel`. */
    idPrefix: string;
    className?: string;
};

/**
 * Segmented tabs (same look as `ViewSwitch`): full width, equal tabs. The caller renders the panel with
 * `id={`${idPrefix}-panel`}`, `role="tabpanel"` and `aria-labelledby={`${idPrefix}-${value}`}`.
 */
export default function Tabs<T extends string>({ options, value, onChange, label, idPrefix, className }: Props<T>) {
    const listRef = useRef<HTMLDivElement>(null);

    /* Tabs keyboard pattern: arrows move and select, only the selected tab is tabbable. */
    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        if (delta === 0) {
            return;
        }

        event.preventDefault();
        const index = options.findIndex((option) => option.value === value);
        const next = (index + delta + options.length) % options.length;
        onChange(options[next].value);
        listRef.current?.querySelectorAll<HTMLButtonElement>('[role=tab]')[next]?.focus();
    };

    return (
        <div
            ref={listRef}
            role="tablist"
            aria-label={label}
            onKeyDown={onKeyDown}
            className={cn(
                'border-rule-strong bg-paper flex h-[var(--control-h)] min-h-[var(--control-h)] w-full shrink-0 items-stretch rounded-md border p-[0.15rem]',
                className,
            )}
        >
            {options.map(({ value: option, label: text, icon: Icon }) => {
                const on = value === option;

                return (
                    <button
                        key={option}
                        id={`${idPrefix}-${option}`}
                        type="button"
                        role="tab"
                        aria-selected={on}
                        aria-controls={`${idPrefix}-panel`}
                        tabIndex={on ? 0 : -1}
                        className={cn(
                            `duration-short inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-[0.35rem] rounded-sm border-0 px-[0.55rem] text-sm leading-[1.2] font-medium whitespace-nowrap transition-[background-color,color] ease-out ${focusVisibleClass}`,
                            on ? 'bg-accent text-accent-ink' : 'text-ink-2 hover:text-ink bg-transparent',
                        )}
                        onClick={() => onChange(option)}
                    >
                        {Icon ? <Icon className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} /> : null}
                        <span className="truncate">{text}</span>
                    </button>
                );
            })}
        </div>
    );
}
