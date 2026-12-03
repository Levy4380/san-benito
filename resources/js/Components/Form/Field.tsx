import { FieldContext } from '@/Components/Form/field-context';
import FieldError from '@/Components/Form/FieldError';
import { cn } from '@/lib/utils';
import { useId, type ReactNode } from 'react';

type Props = {
    label: ReactNode;
    htmlFor?: string;
    error?: ReactNode;
    hint?: ReactNode;
    flush?: boolean;
    children: ReactNode;
    className?: string;
};

export default function Field({ label, htmlFor, error, hint, flush = false, children, className }: Props) {
    const baseId = useId();
    const errorId = `${baseId}-error`;
    const hintId = `${baseId}-hint`;
    const labelId = `${baseId}-label`;
    const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;

    return (
        <div className={cn('grid content-start gap-[0.35rem]', flush ? 'mb-0' : 'mb-[var(--space-sm)]', className)}>
            <label id={labelId} htmlFor={htmlFor} className="text-sm leading-[1.3] font-medium text-ink">
                {label}
            </label>
            <FieldContext.Provider value={{ describedBy, invalid: Boolean(error), labelId }}>{children}</FieldContext.Provider>
            {error ? <FieldError id={errorId}>{error}</FieldError> : null}
            {hint ? (
                <p id={hintId} className="m-0 text-sm text-ink-2">
                    {hint}
                </p>
            ) : null}
        </div>
    );
}
