import { focusVisibleClass } from '@/lib/clinico-control';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';
import { useId, useRef, type KeyboardEvent } from 'react';

export type ViewSwitchOption<T extends string> = {
    value: T;
    label: string;
    icon: LucideIcon;
};

type Props<T extends string> = {
    options: readonly ViewSwitchOption<T>[];
    defaultValue: T;
    value: T;
    onChange: (value: T) => void;
    className?: string;
};

export default function ViewSwitch<T extends string>({ options, defaultValue, value, onChange, className }: Props<T>) {
    const labelId = useId();
    const groupRef = useRef<HTMLDivElement>(null);
    const current = value ?? defaultValue;

    /* Radiogroup keyboard pattern: arrows move and select, only the checked radio is tabbable. */
    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
        if (delta === 0) {
            return;
        }

        event.preventDefault();
        const index = options.findIndex((option) => option.value === current);
        const next = (index + delta + options.length) % options.length;
        onChange(options[next].value);
        groupRef.current?.querySelectorAll<HTMLButtonElement>('[role=radio]')[next]?.focus();
    };

    return (
        <div className={cn('inline-flex flex-col items-stretch gap-[0.35rem] max-md:w-full', className)}>
            <span id={labelId} className="text-xs leading-[1.3] font-medium text-ink md:text-sm">
                Cambiar vista:
            </span>
            <div
                ref={groupRef}
                role="radiogroup"
                aria-labelledby={labelId}
                onKeyDown={onKeyDown}
                className="inline-flex h-[var(--control-h)] min-h-[var(--control-h)] w-full items-stretch rounded-md border border-rule-strong bg-paper p-[0.15rem] md:w-auto"
            >
                {options.map(({ value: option, label, icon: Icon }) => {
                    const on = current === option;

                    return (
                        <button
                            key={option}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            tabIndex={on ? 0 : -1}
                            className={cn(
                                `inline-flex flex-1 cursor-pointer items-center justify-center gap-[0.35rem] rounded-sm border-0 px-[0.55rem] text-sm font-medium leading-[1.2] whitespace-nowrap transition-[background-color,color] duration-short ease-out md:px-[var(--btn-pad-x)] ${focusVisibleClass}`,
                                on ? 'bg-accent text-accent-ink' : 'bg-transparent text-ink-2 hover:text-ink',
                            )}
                            onClick={() => onChange(option)}
                        >
                            <Icon className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                            {label}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
