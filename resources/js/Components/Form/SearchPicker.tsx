import { useFieldA11y } from '@/Components/Form/field-context';
import { controlClass } from '@/lib/clinico-control';
import { cn } from '@/lib/utils';
import { Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';

export type SearchPickerOption = {
    id: number;
    label: string;
    detail?: string;
};

type Props = {
    id?: string;
    /** Chosen option: the input shows it (with a clear button) instead of the search text. */
    picked: SearchPickerOption | null;
    query: string;
    onQueryChange: (query: string) => void;
    options: SearchPickerOption[];
    onPick: (option: SearchPickerOption) => void;
    onClear: () => void;
    placeholder?: string;
    /** Shown in the floating list when there is a query and no options. */
    emptyText?: string;
    /** Open the list on focus even without a query (short, local lists such as professionals). */
    openOnFocus?: boolean;
    disabled?: boolean;
    clearLabel?: string;
};

type Box = { top: number; left: number; width: number; maxHeight: number };

function place(anchor: HTMLElement): Box {
    const rect = anchor.getBoundingClientRect();
    const viewport = window.visualViewport;
    const viewTop = viewport?.offsetTop ?? 0;
    const viewHeight = viewport?.height ?? window.innerHeight;
    const below = viewTop + viewHeight - rect.bottom - 12;

    return { top: rect.bottom + 4, left: rect.left, width: rect.width, maxHeight: Math.max(120, Math.min(280, below)) };
}

/**
 * Search input with a floating results list (portal, so it never pushes the form down nor gets clipped by the
 * scrolling dialog body). Same footprint as every other control; once picked, the choice lives inside the input.
 */
export default function SearchPicker({
    id,
    picked,
    query,
    onQueryChange,
    options,
    onPick,
    onClear,
    placeholder,
    emptyText = 'Sin resultados.',
    openOnFocus = false,
    disabled = false,
    clearLabel = 'Cambiar',
}: Props) {
    const a11y = useFieldA11y({});
    const autoId = useId();
    const inputId = id ?? autoId;
    const listId = `${inputId}-list`;
    const anchorRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const [focused, setFocused] = useState(false);
    const [box, setBox] = useState<Box | null>(null);
    const [highlight, setHighlight] = useState(0);
    const hasQuery = query.trim() !== '';
    const open = !picked && !disabled && focused && (hasQuery || openOnFocus);

    useEffect(() => {
        if (!open || !anchorRef.current) {
            return;
        }

        const anchor = anchorRef.current;
        const reposition = () => setBox(place(anchor));
        reposition();
        window.addEventListener('resize', reposition);
        window.addEventListener('scroll', reposition, true);
        window.visualViewport?.addEventListener('resize', reposition);

        return () => {
            window.removeEventListener('resize', reposition);
            window.removeEventListener('scroll', reposition, true);
            window.visualViewport?.removeEventListener('resize', reposition);
        };
    }, [open]);

    useEffect(() => setHighlight(0), [query, options]);

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (!open || options.length === 0) {
            return;
        }

        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setHighlight((current) => (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            onPick(options[highlight]);
        }
    };

    return (
        <div ref={anchorRef} className="relative">
            {picked ? (
                <div className={cn(controlClass(), 'flex items-center gap-2 pr-1', disabled && 'opacity-60')}>
                    <span className="min-w-0 flex-1 truncate text-sm">
                        <strong className="font-semibold">{picked.label}</strong>
                        {picked.detail ? <span className="text-ink-2"> · {picked.detail}</span> : null}
                    </span>
                    <button
                        type="button"
                        aria-label={clearLabel}
                        className="text-ink hover:bg-paper-2 grid size-9 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent"
                        onClick={onClear}
                        disabled={disabled}
                    >
                        <X className="size-[1.05rem]" aria-hidden />
                    </button>
                </div>
            ) : (
                <>
                    <input
                        id={inputId}
                        type="text"
                        value={query}
                        placeholder={placeholder}
                        autoComplete="off"
                        disabled={disabled}
                        role="combobox"
                        aria-expanded={open}
                        aria-controls={listId}
                        aria-autocomplete="list"
                        className={cn(controlClass(), 'pr-10')}
                        onChange={(event) => onQueryChange(event.target.value)}
                        onFocus={() => setFocused(true)}
                        onBlur={(event) => {
                            if (!panelRef.current?.contains(event.relatedTarget as Node | null)) {
                                setFocused(false);
                            }
                        }}
                        onKeyDown={onKeyDown}
                        {...a11y}
                    />
                    <Search className="text-ink-2 pointer-events-none absolute top-1/2 right-3 size-[1.05rem] -translate-y-1/2" aria-hidden />
                </>
            )}
            {open && box
                ? createPortal(
                      <div
                          ref={panelRef}
                          id={listId}
                          role="listbox"
                          className="border-rule bg-paper fixed z-[210] overflow-auto rounded-lg border shadow-md"
                          style={{ top: box.top, left: box.left, width: box.width, maxHeight: box.maxHeight }}
                      >
                          {options.length === 0 ? (
                              <p className="text-ink-2 m-0 px-3 py-2 text-sm">{emptyText}</p>
                          ) : (
                              options.map((option, index) => (
                                  <button
                                      key={option.id}
                                      type="button"
                                      role="option"
                                      aria-selected={index === highlight}
                                      className={cn(
                                          'border-rule block w-full cursor-pointer border-0 bg-transparent px-3 py-2 text-left [&:not(:first-child)]:border-t',
                                          index === highlight ? 'bg-paper-2' : 'hover:bg-paper-2',
                                      )}
                                      onMouseDown={(event) => event.preventDefault()}
                                      onClick={() => onPick(option)}
                                  >
                                      <strong className="text-ink block text-sm">{option.label}</strong>
                                      {option.detail ? <span className="text-ink-2 block text-sm">{option.detail}</span> : null}
                                  </button>
                              ))
                          )}
                      </div>,
                      document.body,
                  )
                : null}
        </div>
    );
}
