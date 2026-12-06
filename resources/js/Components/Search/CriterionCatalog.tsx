import Field from '@/Components/Form/Field';
import { LockedSearchInput } from '@/Components/Form/SearchInput';
import { CriterionSwitch, SearchStart, type SearchCriterion, type SearchStartOption } from '@/Components/Search/SearchCriteria';
import Catalog, { type CatalogTable } from '@/Components/Surfaces/Catalog';
import type { FilterChip, FilterValues } from '@/Components/Surfaces/Filters';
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
};

type Props<T> = {
    path: string;
    /** Inertia page URL: `?by=` says which criterion is fixed. */
    url: string;
    /** Current value of every criterion param (and of `extraParams`). */
    filters: Record<string, string>;
    criteria: CatalogCriterion[];
    startTitle: string;
    /** Locked text for «Ver todos». */
    allLabel: string;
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
    allLabel,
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
            : (criteria.find((criterion) => criterion.key === requested && filled(filters[criterion.param]))?.key ?? (requested ? null : inferred));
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

    const restart = (key: SearchCriterion | null) => {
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
                onShowAll={() => visit({ by: ALL })}
            />
        );
    }

    const applied: FilterValues = {};
    for (const criterion of criteria) {
        if (criterion.key !== by) {
            applied[criterion.param] = filters[criterion.param] ?? '';
        }
    }
    for (const param of extraParams) {
        applied[param] = filters[param] ?? '';
    }

    /* Phones (d80): every applied criterion other than the locked one, as a removable chip. */
    const chips: FilterChip[] = [
        ...criteria
            .filter(
                (criterion) =>
                    criterion.key !== by && filled(filters[criterion.param]) && criterion.lockedLabel(filters[criterion.param] ?? '') !== '',
            )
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
            locked
            listExtras={<CriterionSwitch options={criteria} current={by} onSwitch={(key) => restart(key)} />}
            primary={
                <Field label={locked ? locked.label : 'Búsqueda'} htmlFor="locked-primary" flush className="min-w-0">
                    <LockedSearchInput
                        id="locked-primary"
                        value={locked ? locked.lockedLabel(filters[locked.param] ?? '') : allLabel}
                        onClear={() => restart(locked ? locked.key : null)}
                    />
                    <input type="hidden" name="by" value={by} />
                    {locked ? <input type="hidden" name={locked.param} value={filters[locked.param] ?? ''} /> : null}
                </Field>
            }
            advanced={
                <>
                    {criteria
                        .filter((criterion) => criterion.key !== by)
                        .map((criterion) => (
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
            }
            empty={empty}
            table={table}
            page={page}
            pageLabel={pageLabel}
        />
    );
}
