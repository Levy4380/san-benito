import { useFieldA11y, useFieldLabelId } from '@/Components/Form/field-context';
import TextInput from '@/Components/Form/TextInput';
import Empty from '@/Components/Surfaces/Empty';
import { canAutoFocus } from '@/lib/auto-focus';
import { controlClass } from '@/lib/clinico-control';
import { cn } from '@/lib/utils';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';

export type ComboboxOption = {
    value: string;
    label: string;
};

type ComboboxBase = {
    id?: string;
    name?: string;
    options: ComboboxOption[];
    placeholder?: string;
    searchLabel?: string;
    empty?: string;
    emptyFiltered?: string;
    disabled?: boolean;
    required?: boolean;
    className?: string;
    /** Accessible name when there is no surrounding `Field` label. */
    'aria-label'?: string;
    /** Show the search box (default: only with more than `SEARCH_THRESHOLD` options, so short lists don't pop the phone keyboard). */
    searchable?: boolean;
};

const SEARCH_THRESHOLD = 6;

export type ComboboxProps =
    | (ComboboxBase & {
          multiple?: false;
          value?: string;
          defaultValue?: string;
          onChange?: (value: string) => void;
      })
    | (ComboboxBase & {
          multiple: true;
          value?: string[];
          defaultValue?: string[];
          onChange?: (value: string[]) => void;
      });

type PanelBox = {
    top: number;
    left: number;
    width: number;
    maxHeight: number;
};

function placePanel(trigger: HTMLElement): PanelBox | null {
    const rect = trigger.getBoundingClientRect();

    if (rect.width < 1 || rect.height < 1) {
        return null;
    }

    const gap = 4;
    const viewportPad = 8;
    /* Visual viewport: on phones the on-screen keyboard shrinks it, innerHeight does not. */
    const viewport = window.visualViewport;
    const viewTop = viewport?.offsetTop ?? 0;
    const viewHeight = viewport?.height ?? window.innerHeight;
    const spaceBelow = viewTop + viewHeight - rect.bottom - gap - viewportPad;
    const spaceAbove = rect.top - viewTop - gap - viewportPad;
    const openBelow = spaceBelow >= 12 * 16 || spaceBelow >= spaceAbove;
    const maxHeight = Math.max(8 * 16, Math.min(16 * 16, openBelow ? spaceBelow : spaceAbove));

    return {
        top: openBelow ? rect.bottom + gap : Math.max(viewTop + viewportPad, rect.top - gap - maxHeight),
        left: Math.min(rect.left, window.innerWidth - rect.width - viewportPad),
        width: rect.width,
        maxHeight,
    };
}

function toValues(props: ComboboxProps): string[] {
    if (props.multiple) {
        return props.value ?? props.defaultValue ?? [];
    }

    const single = props.value ?? props.defaultValue ?? '';

    return single === '' ? [] : [single];
}

export default function Combobox(props: ComboboxProps) {
    const {
        id,
        name,
        options,
        placeholder = 'Elegí una opción',
        searchLabel = 'Buscar',
        empty,
        emptyFiltered = 'No hay coincidencias.',
        disabled = false,
        required = false,
        className,
    } = props;
    const multiple = props.multiple === true;
    const searchable = props.searchable ?? options.length > SEARCH_THRESHOLD;
    const fieldA11y = useFieldA11y({});
    const fieldLabelId = useFieldLabelId();
    const autoId = useId();
    const triggerId = id ?? autoId;
    const listId = `${triggerId}-list`;
    const searchId = `${triggerId}-search`;
    const triggerRef = useRef<HTMLElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
    const openedAtRef = useRef(0);
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [highlight, setHighlight] = useState(0);
    const [box, setBox] = useState<PanelBox | null>(null);
    const [internal, setInternal] = useState<string[]>(() => toValues(props));
    const selectedValues = useMemo(() => {
        if (multiple) {
            return Array.isArray(props.value) ? props.value : internal;
        }

        if (typeof props.value === 'string') {
            return props.value === '' ? [] : [props.value];
        }

        return internal;
    }, [internal, multiple, props.value]);
    const selectedSet = useMemo(() => new Set(selectedValues), [selectedValues]);
    const selectedOptions = selectedValues
        .map((value) => options.find((option) => option.value === value))
        .filter((option): option is ComboboxOption => option !== undefined);
    const visible = useMemo(() => {
        const needle = query.trim().toLowerCase();

        if (needle === '') {
            return options;
        }

        return options.filter((option) => option.label.toLowerCase().includes(needle));
    }, [options, query]);

    const closePanel = useCallback((focusTrigger = false) => {
        setOpen(false);
        setQuery('');
        setBox(null);

        if (focusTrigger) {
            triggerRef.current?.focus();
        }
    }, []);

    const commit = useCallback(
        (next: string[]) => {
            if (props.multiple) {
                if (props.value === undefined) {
                    setInternal(next);
                }

                props.onChange?.(next);
                return;
            }

            const single = next[0] ?? '';

            if (props.value === undefined) {
                setInternal(single === '' ? [] : [single]);
            }

            props.onChange?.(single);
        },
        [props],
    );

    const openPanel = useCallback(() => {
        if (disabled) {
            return;
        }

        openedAtRef.current = Date.now();
        setQuery('');
        setHighlight(
            Math.max(
                0,
                options.findIndex((option) => selectedSet.has(option.value)),
            ),
        );

        const nextBox = triggerRef.current ? placePanel(triggerRef.current) : null;

        if (!nextBox) {
            return;
        }

        setBox(nextBox);
        setOpen(true);
    }, [disabled, options, selectedSet]);

    const choose = useCallback(
        (next: string) => {
            if (multiple) {
                const already = selectedSet.has(next);
                commit(already ? selectedValues.filter((value) => value !== next) : [...selectedValues, next]);
                return;
            }

            commit([next]);
            closePanel(true);
        },
        [closePanel, commit, multiple, selectedSet, selectedValues],
    );

    const updateBox = useCallback(() => {
        const next = triggerRef.current ? placePanel(triggerRef.current) : null;

        if (next) {
            setBox(next);
        }
    }, []);

    useEffect(() => {
        if (open && multiple) {
            updateBox();
        }
    }, [multiple, open, selectedValues, updateBox]);

    useEffect(() => {
        if (!open) {
            return;
        }

        const onPointer = (event: MouseEvent) => {
            const target = event.target as Node | null;

            if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) {
                return;
            }

            closePanel();
        };

        const onReposition = (event: Event) => {
            if (event.type === 'scroll' && panelRef.current?.contains(event.target as Node)) {
                return;
            }

            updateBox();
        };

        const focusId = window.setTimeout(() => ((canAutoFocus() ? searchRef.current : null) ?? listRef.current)?.focus(), 0);
        const listenId = window.setTimeout(() => {
            document.addEventListener('mousedown', onPointer);
        }, 0);

        window.addEventListener('resize', onReposition);
        window.addEventListener('scroll', onReposition, true);
        window.visualViewport?.addEventListener('resize', onReposition);

        return () => {
            window.visualViewport?.removeEventListener('resize', onReposition);
            window.clearTimeout(focusId);
            window.clearTimeout(listenId);
            document.removeEventListener('mousedown', onPointer);
            window.removeEventListener('resize', onReposition);
            window.removeEventListener('scroll', onReposition, true);
        };
    }, [closePanel, open, updateBox]);

    useEffect(() => {
        optionRefs.current[highlight]?.scrollIntoView({ block: 'nearest' });
    }, [highlight, visible]);

    const moveHighlight = (delta: number) => {
        if (visible.length === 0) {
            return;
        }

        setHighlight((current) => (current + delta + visible.length) % visible.length);
    };

    const toggleOpen = () => {
        if (disabled) {
            return;
        }

        if (open) {
            if (Date.now() - openedAtRef.current < 300) {
                return;
            }

            closePanel();
            return;
        }

        openPanel();
    };

    const onTriggerKeyDown = (event: KeyboardEvent<HTMLElement>) => {
        if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openPanel();
        }
    };

    const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            moveHighlight(1);
            return;
        }

        if (event.key === 'ArrowUp') {
            event.preventDefault();
            moveHighlight(-1);
            return;
        }

        if (event.key === 'Enter') {
            event.preventDefault();
            const option = visible[highlight];

            if (option) {
                choose(option.value);
            }

            return;
        }

        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            closePanel(true);
        }
    };

    const highlighted = visible[highlight];
    const triggerClass = cn(
        controlClass(),
        multiple && 'h-auto py-[0.35rem]',
        'flex items-center gap-2 pr-2 text-left disabled:cursor-not-allowed disabled:opacity-45',
    );
    const activeDescendant = open && highlighted ? `${listId}-${highlight}` : undefined;
    const triggerAria = {
        id: triggerId,
        role: 'combobox' as const,
        'aria-haspopup': 'listbox' as const,
        'aria-expanded': open,
        'aria-controls': listId,
        'aria-label': props['aria-label'],
        /* `<label for>` can't name a div: point at the Field label (single: the button already gets it). */
        ...(multiple && fieldLabelId && !props['aria-label'] ? { 'aria-labelledby': fieldLabelId } : {}),
        ...(multiple ? { 'aria-disabled': disabled || undefined } : {}),
        ...fieldA11y,
    };

    if (options.length === 0 && empty) {
        return <Empty>{empty}</Empty>;
    }

    return (
        <div className={cn('relative min-w-0', className)}>
            {name && !multiple ? <input type="hidden" name={name} value={selectedValues[0] ?? ''} required={required} /> : null}
            {name && multiple ? selectedValues.map((value) => <input key={value} type="hidden" name={`${name}[]`} value={value} />) : null}
            {multiple ? (
                <div
                    ref={(node) => {
                        triggerRef.current = node;
                    }}
                    tabIndex={disabled ? -1 : 0}
                    className={cn(triggerClass, disabled && 'pointer-events-none opacity-45')}
                    {...triggerAria}
                    onClick={toggleOpen}
                    onKeyDown={onTriggerKeyDown}
                >
                    <span className="flex min-w-0 flex-1 flex-wrap content-center gap-[0.35rem]">
                        {selectedOptions.length === 0 ? (
                            <span className="text-ink-2">{placeholder}</span>
                        ) : (
                            selectedOptions.map((option) => (
                                <span
                                    key={option.value}
                                    className="bg-accent-soft text-ink inline-flex max-w-full items-center gap-[0.2rem] rounded-md px-[0.45rem] py-[0.15rem] text-xs leading-[1.3]"
                                >
                                    <span className="min-w-0 truncate">{option.label}</span>
                                    <button
                                        type="button"
                                        className="text-ink-2 hover:text-ink -my-[0.4rem] -mr-[0.35rem] grid size-8 shrink-0 place-items-center rounded-sm md:-my-0 md:-mr-0 md:size-5"
                                        aria-label={`Quitar ${option.label}`}
                                        onClick={(event) => {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            choose(option.value);
                                        }}
                                    >
                                        <X className="size-3.5" aria-hidden strokeWidth={2} />
                                    </button>
                                </span>
                            ))
                        )}
                    </span>
                    <ChevronDown
                        className={cn('text-ink-2 duration-short size-4 shrink-0 transition-transform ease-out', open && 'rotate-180')}
                        aria-hidden
                        strokeWidth={2}
                    />
                </div>
            ) : (
                <button
                    ref={(node) => {
                        triggerRef.current = node;
                    }}
                    type="button"
                    disabled={disabled}
                    className={triggerClass}
                    {...triggerAria}
                    onClick={toggleOpen}
                    onKeyDown={onTriggerKeyDown}
                >
                    <span className={cn('min-w-0 flex-1 truncate', selectedOptions[0] ? 'text-ink' : 'text-ink-2')}>
                        {selectedOptions[0]?.label ?? placeholder}
                    </span>
                    <ChevronDown
                        className={cn('text-ink-2 duration-short size-4 shrink-0 transition-transform ease-out', open && 'rotate-180')}
                        aria-hidden
                        strokeWidth={2}
                    />
                </button>
            )}
            {open && box
                ? createPortal(
                      <div
                          ref={panelRef}
                          className="border-rule bg-paper fixed z-[210] flex flex-col overflow-hidden rounded-lg border p-[0.35rem] shadow-md"
                          style={{ top: box.top, left: box.left, width: box.width, maxHeight: box.maxHeight }}
                      >
                          {searchable ? (
                              <>
                                  <label className="sr-only" htmlFor={searchId}>
                                      {searchLabel}
                                  </label>
                                  {/* Same look as every search field (d54): magnifier inside, on the right. */}
                                  <div className="relative mb-[0.35rem] shrink-0">
                                      <TextInput
                                          ref={searchRef}
                                          id={searchId}
                                          value={query}
                                          placeholder={searchLabel}
                                          autoComplete="off"
                                          role="combobox"
                                          aria-expanded
                                          aria-controls={listId}
                                          aria-autocomplete="list"
                                          aria-activedescendant={activeDescendant}
                                          className="h-[var(--control-h-sm)] min-h-[var(--control-h-sm)] pr-9 focus-visible:outline-offset-1"
                                          onChange={(event) => {
                                              setQuery(event.target.value);
                                              setHighlight(0);
                                          }}
                                          onKeyDown={onSearchKeyDown}
                                      />
                                      <Search
                                          className="text-ink-2 pointer-events-none absolute top-1/2 right-3 size-[1rem] -translate-y-1/2"
                                          aria-hidden
                                          strokeWidth={2}
                                      />
                                  </div>
                              </>
                          ) : null}
                          <div
                              ref={listRef}
                              id={listId}
                              role="listbox"
                              tabIndex={searchable ? undefined : -1}
                              aria-labelledby={fieldLabelId}
                              aria-activedescendant={searchable ? undefined : activeDescendant}
                              className="focus-visible:ring-focus min-h-0 overflow-y-auto rounded-md outline-none focus-visible:ring-2"
                              onKeyDown={searchable ? undefined : onSearchKeyDown}
                              {...(multiple ? { 'aria-multiselectable': true } : {})}
                          >
                              {visible.length === 0 ? (
                                  <Empty className="px-[0.45rem] py-[0.55rem]">{emptyFiltered}</Empty>
                              ) : (
                                  visible.map((option, index) => {
                                      const isSelected = selectedSet.has(option.value);
                                      const isHighlighted = index === highlight;

                                      return (
                                          <button
                                              key={`${option.value}:${option.label}`}
                                              ref={(node) => {
                                                  optionRefs.current[index] = node;
                                              }}
                                              type="button"
                                              id={`${listId}-${index}`}
                                              role="option"
                                              tabIndex={-1}
                                              aria-selected={isSelected}
                                              className={cn(
                                                  'text-ink flex min-h-[var(--control-h-sm)] w-full min-w-0 cursor-pointer items-center gap-[0.45rem] rounded-md px-[0.55rem] py-[0.45rem] text-left text-sm md:min-h-0',
                                                  isSelected && 'bg-accent-soft',
                                                  isHighlighted && 'outline-focus outline-2 -outline-offset-2 outline-solid',
                                              )}
                                              onMouseEnter={() => setHighlight(index)}
                                              onClick={() => choose(option.value)}
                                          >
                                              <Check
                                                  className={cn('size-4 shrink-0', isSelected ? 'text-accent' : 'opacity-0')}
                                                  aria-hidden
                                                  strokeWidth={2}
                                              />
                                              <span className="min-w-0 flex-1 truncate">{option.label}</span>
                                          </button>
                                      );
                                  })
                              )}
                          </div>
                      </div>,
                      document.body,
                  )
                : null}
        </div>
    );
}
