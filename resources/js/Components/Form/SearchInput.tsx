import TextInput, { type TextInputProps } from '@/Components/Form/TextInput';
import { focusVisibleClass } from '@/lib/clinico-control';
import { cn } from '@/lib/utils';
import { Search } from 'lucide-react';
import * as React from 'react';

export type SearchInputProps = Omit<TextInputProps, 'type'> & {
    /** Accessible name; the compact toolbar shows no visible label (d54). */
    label: string;
    /** Filters as you type: the magnifier is decorative and there is nothing to submit. */
    live?: boolean;
    /** Extra classes for the wrapper (the input takes `className`). */
    wrapperClassName?: string;
};

/**
 * Search field with the magnifier inside (d54). Inside a form, the magnifier is the submit button
 * and Enter submits natively; with `live` it only decorates a field that filters in place.
 */
const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
    ({ label, live = false, className, wrapperClassName, ...props }, ref) => {
        const icon = <Search className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />;

        return (
            <div className={cn('relative min-w-0 flex-1', wrapperClassName)}>
                <TextInput
                    ref={ref}
                    type="search"
                    aria-label={label}
                    autoComplete="off"
                    enterKeyHint="search"
                    className={cn('pr-10 [&::-webkit-search-cancel-button]:hidden', className)}
                    {...props}
                />
                {live ? (
                    <span className="pointer-events-none absolute inset-y-0 right-0 flex w-10 items-center justify-center text-ink-2">{icon}</span>
                ) : (
                    <button
                        type="submit"
                        aria-label="Buscar"
                        title="Buscar"
                        className={cn(
                            'absolute inset-y-[3px] right-[3px] flex w-[calc(2.5rem-6px)] cursor-pointer items-center justify-center rounded-[calc(var(--radius-md,0.375rem)-2px)] text-ink-2 transition-colors duration-short hover:bg-accent-soft hover:text-accent',
                            focusVisibleClass,
                        )}
                    >
                        {icon}
                    </button>
                )}
            </div>
        );
    },
);
SearchInput.displayName = 'SearchInput';

export default SearchInput;
