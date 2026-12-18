import Field from '@/Components/Form/Field';
import SearchInput, { LockedSearchInput } from '@/Components/Form/SearchInput';
import { CriterionSwitch, SearchStart, type SearchCriterion, type SearchStartOption } from '@/Components/Search/SearchCriteria';
import Catalog, { type CatalogTable } from '@/Components/Surfaces/Catalog';
import type { FilterChip, FilterValues } from '@/Components/Surfaces/Filters';
import { canAutoFocus } from '@/lib/auto-focus';
import type { Paginated } from '@/types';
import { router } from '@inertiajs/react';
import { useState, type ReactNode } from 'react';

/** One criterion of a listing (d79): its query param, how it reads when locked and its Refinar field. */
export type CatalogCriterion = SearchStartOption & {
    param: string;
    /** Text of the locked primary for the current value. */
    lockedLabel: (value: string) => string;
    /** Field inside «Refinar búsqueda» when another criterion is fixed (named `param`). */
    refine: (defaultValue: string) => ReactNode;
    /** Text criteria: placeholder of the toolbar field and the empty-table hint before typing (d81). */
    placeholder?: string;
    waiting?: string;
};

type Props<T> = {
    path: string;
    /** Inertia page URL: `?by=` says which criterion is fixed. */
    url: string;
    /** Current value of every criterion param (and of `extraParams`). */
    filters: Record<string, string>;
    criteria: CatalogCriterion[];
    startTitle: string;
    /** Refinar-only filters that are not criteria (e.g. Especialidad in Mis pacientes). */
    extraRefine?: ReactNode;
    extraParams?: string[];
    /** Phones (d80): chips for the `extraParams` (criteria get theirs from `lockedLabel`). */
    extraChips?: FilterChip[];
    empty: ReactNode;
    table: CatalogTable<T>;
    page?: Paginated<unknown>;
    pageLabel?: string;
};

const ALL: SearchCriterion = 'all';

function filled(value: string | undefined): value is string {
    return value != null && value !== '' && value !== 'all';
}

/**
 * Listing with a search start step (d79): first «¿Por qué querés buscar?», then the table with that criterion
 * locked and the rest of the criteria inside «Refinar búsqueda». Old links without `by` but with a value still
 * land on the results (the first criterion that has a value is the locked one).
 */
export default function CriterionCatalog<T>({
    path,
    url,
    filters,
    criteria,
    startTitle,
    extraRefine,
    extraParams = [],
    extraChips = [],
    empty,
    table,
    page,
    pageLabel,
}: Props<T>) {
    const [startWith, setStartWith] = useState<SearchCriterion | null>(null);
    const query = new URLSearchParams(url.split('?')[1] ?? '');
    const requested = query.get('by');
    const inferred = criteria.find((criterion) => filled(filters[criterion.param]))?.key ?? null;
    const by: SearchCriterion | null =
        requested === ALL
            ? ALL
            : (criteria.find((criterion) => criterion.key === requested && (criterion.text || filled(filters[criterion.param])))?.key ??
              (requested ? null : inferred));
    const locked = criteria.find((criterion) => criterion.key === by) ?? null;

    const visit = (data: FilterValues, preserve = true) => {
        const next: FilterValues = {};
        for (const [key, value] of Object.entries(data)) {
            if (key === 'by' ? value !== '' : filled(value)) {
                next[key] = value;
            }
        }
        router.get(path, next, { preserveState: preserve });
    };

    const textCriterion = criteria.find((criterion) => criterion.text) ?? null;

    /* d81: a text criterion goes straight to its results (empty table until you type); a pick one to its own step. */
    const restart = (key: SearchCriterion | null) => {
        if (key && criteria.find((criterion) => criterion.key === key)?.text) {
            visit({ by: key });

            return;
        }
        setStartWith(key);
        router.get(path, {}, { preserveState: true });
    };

    if (by == null) {
        const initial = startWith ?? (requested && criteria.some((criterion) => criterion.key === requested) ? (requested as SearchCriterion) : null);

        return (
            <SearchStart
                key={initial ?? 'none'}
                title={startTitle}
                options={criteria}
                initial={initial}
                onSearch={(key, value) => {
                    const criterion = criteria.find((item) => item.key === key);
                    if (criterion) {
                        visit({ by: key, [criterion.param]: value });
                    }
                }}
                onText={(key) => visit({ by: key })}
                onShowAll={() => visit({ by: ALL })}
            />
        );
    }

    /* Refinar keeps the pick criteria not chosen (+ page extras); the text criterion lives in the toolbar. */
    const refineCriteria = criteria.filter((criterion) => criterion.key !== by && !criterion.text);
    const applied: FilterValues = {};
    for (const criterion of refineCriteria) {
        applied[criterion.param] = filters[criterion.param] ?? '';
    }
    for (const param of extraParams) {
        applied[param] = filters[param] ?? '';
    }

    const textValue = textCriterion ? (filters[textCriterion.param] ?? '') : '';
    const waitingForText = locked?.text === true && textValue.trim() === '';
    const textField = textCriterion ? (
        <Field label={textCriterion.fieldLabel ?? textCriterion.label} htmlFor="criterion-text" flush className="min-w-0 flex-1">
            <SearchInput
                key={`${by}-${textValue}`}
                id="criterion-text"
                name={textCriterion.param}
                label={textCriterion.fieldLabel ?? textCriterion.label}
                defaultValue={textValue}
                placeholder={textCriterion.placeholder}
                autoFocus={locked?.text === true && canAutoFocus()}
            />
        </Field>
    ) : null;
    const hasRefine = refineCriteria.length > 0 || extraRefine != null;
    /* Phones (d80): every applied refine criterion (not the locked one, not the text one in the toolbar) as a removable chip. */
    const chips: FilterChip[] = [
        ...refineCriteria
            .filter((criterion) => filled(filters[criterion.param]) && criterion.lockedLabel(filters[criterion.param] ?? '') !== '')
            .map((criterion) => ({
                name: criterion.param,
                label: `${criterion.fieldLabel ?? criterion.label}: ${criterion.lockedLabel(filters[criterion.param] ?? '')}`,
            })),
        ...extraChips,
    ];

    return (
        <Catalog
            applied={applied}
            chips={chips}
            onApply={(data) => visit(data)}
            listExtras={<CriterionSwitch options={criteria} current={by} onSwitch={(key) => restart(key)} />}
            primary={
                <div className="flex min-w-0 flex-col gap-[var(--space-xs)] min-[1440px]:flex-row min-[1440px]:items-end">
                    <input type="hidden" name="by" value={by} />
                    {locked && !locked.text ? (
                        <Field label={locked.label} htmlFor="locked-primary" flush className="min-w-0 flex-1">
                            <LockedSearchInput
                                id="locked-primary"
                                value={locked.lockedLabel(filters[locked.param] ?? '')}
                                onClear={() => restart(locked.key)}
                            />
                            <input type="hidden" name={locked.param} value={filters[locked.param] ?? ''} />
                        </Field>
                    ) : null}
                    {textField}
                </div>
            }
            advanced={
                hasRefine ? (
                    <>
                        {refineCriteria.map((criterion) => (
                            <Field
                                key={criterion.key}
                                label={criterion.fieldLabel ?? criterion.label}
                                htmlFor={`refine-${criterion.param}`}
                                flush
                                className="min-w-0"
                            >
                                {criterion.refine(filters[criterion.param] ?? '')}
                            </Field>
                        ))}
                        {extraRefine}
                    </>
                ) : undefined
            }
            empty={waitingForText ? (textCriterion?.waiting ?? 'Escribí para buscar.') : empty}
            table={waitingForText ? { ...table, rows: [] } : table}
            page={waitingForText ? undefined : page}
            pageLabel={pageLabel}
        />
    );
}
