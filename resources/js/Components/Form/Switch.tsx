import { cn } from '@/lib/utils';

type Props = {
    checked: boolean;
    onChange: (checked: boolean) => void;
    /** Accessible name; the visible label usually sits next to the switch. */
    label: string;
    disabled?: boolean;
    className?: string;
};

/** On/off switch (d110): a button with `role="switch"`, so it works with the keyboard and screen readers. */
export default function Switch({ checked, onChange, label, disabled = false, className }: Props) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className={cn(
                'focus-visible:outline-accent relative inline-flex h-[1.6rem] w-[2.9rem] shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors duration-[150ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60',
                checked ? 'bg-accent' : 'bg-ink-2/40',
                className,
            )}
        >
            <span
                aria-hidden
                className={cn(
                    'block size-[1.2rem] rounded-full bg-white shadow-sm transition-transform duration-[150ms]',
                    checked ? 'translate-x-[1.5rem]' : 'translate-x-[0.2rem]',
                )}
            />
        </button>
    );
}
