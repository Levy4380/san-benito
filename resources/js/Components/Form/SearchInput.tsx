import TextInput, { type TextInputProps } from '@/Components/Form/TextInput';
import { focusVisibleClass } from '@/lib/clinico-control';
import { cn } from '@/lib/utils';
import { Search, X } from 'lucide-react';
import * as React from 'react';

export type SearchInputProps = Omit<TextInputProps, 'type'> & {
    /** Accessible name; the compact toolbar shows no visible label (d54). */
    label: string;
    /** Filters as you type: the magnifier is decorative and there is nothing to submit. */
    live?: boolean;
    /** Extra classes for the wrapper (the input takes `className`). */
    wrapperClassName?: string;
};

const iconClass = 'size-[1.05rem] shrink-0';

const insideBtnClass = cn(
    'text-ink-2 duration-short hover:bg-accent-soft hover:text-accent absolute inset-y-[3px] right-[3px] flex w-[calc(2.5rem-6px)] cursor-pointer items-center justify-center rounded-[calc(var(--radius-md,0.375rem)-2px)] transition-colors',
    focusVisibleClass,
);

/**
 * Search field with the magnifier inside (d54). Inside a form, the magnifier is the submit button and Enter
 * submits natively; with `live` it only decorates a field that filters in place.
 * d72: while there is text, an X takes the magnifier's place: it empties the field (and, in a form, searches
 * again without the text) and the magnifier comes back. Emptying the field by hand also brings it back.
 */
const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
    ({ label, live = false, className, wrapperClassName, onChange, ...props }, ref) => {
        const innerRef = React.useRef<HTMLInputElement>(null);
        const [text, setText] = React.useState(String(props.value ?? props.defaultValue ?? ''));
        const shown = props.value !== undefined ? String(props.value) : text;

        React.useImperativeHandle(ref, () => innerRef.current as HTMLInputElement);

        const clear = () => {
            const input = innerRef.current;

            if (!input) {
                return;
            }

            /* Native setter + input event so controlled callers (`onChange`) see the change too. */
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, '');
            input.dispatchEvent(new Event('input', { bubbles: true }));
            setText('');
            input.focus();

            if (!live) {
                input.form?.requestSubmit();
            }
        };

        return (
            <div className={cn('relative min-w-0 flex-1', wrapperClassName)}>
                <TextInput
                    ref={innerRef}
                    type="search"
                    aria-label={label}
                    autoComplete="off"
                    enterKeyHint="search"
                    className={cn('pr-10 [&::-webkit-search-cancel-button]:hidden', className)}
                    onChange={(event) => {
                        setText(event.target.value);
                        onChange?.(event);
                    }}
                    {...props}
                />
                {shown !== '' ? (
                    <button type="button" aria-label="Limpiar búsqueda" title="Limpiar búsqueda" className={insideBtnClass} onClick={clear}>
                        <X className={iconClass} aria-hidden strokeWidth={2} />
                    </button>
                ) : live ? (
                    <span className="text-ink-2 pointer-events-none absolute inset-y-0 right-0 flex w-10 items-center justify-center">
                        <Search className={iconClass} aria-hidden strokeWidth={2} />
                    </span>
                ) : (
                    <button type="submit" aria-label="Buscar" title="Buscar" className={insideBtnClass}>
                        <Search className={iconClass} aria-hidden strokeWidth={2} />
                    </button>
                )}
            </div>
        );
    },
);
SearchInput.displayName = 'SearchInput';

/**
 * Fixed criterion of a buscador (turnos, cirugías; d72): read-only field with the X inside, which drops the
 * criterion and goes back to choosing one.
 */
export function LockedSearchInput({ id, value, onClear }: { id: string; value: string; onClear: () => void }) {
    return (
        <div className="relative min-w-0 flex-1">
            <TextInput id={id} readOnly value={value} className="bg-paper-2 pr-10" />
            <button type="button" aria-label="Limpiar búsqueda" title="Limpiar búsqueda" className={insideBtnClass} onClick={onClear}>
                <X className={iconClass} aria-hidden strokeWidth={2} />
            </button>
        </div>
    );
}

export default SearchInput;
