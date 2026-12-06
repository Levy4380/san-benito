import DataTable, { type DataTableColumn } from '@/Components/Surfaces/DataTable';
import Empty from '@/Components/Surfaces/Empty';
import Filters, { type FilterChip, type FilterValues } from '@/Components/Surfaces/Filters';
import Pagination, { ListSummary } from '@/Components/Surfaces/Pagination';
import Results from '@/Components/Surfaces/Results';
import type { Paginated } from '@/types';
import type { Key, ReactNode } from 'react';

/** The listing's table (DataTable): its own rows and columns. */
export type CatalogTable<T> = {
    label: string;
    columns: DataTableColumn<T>[];
    rows: T[];
    rowKey: (row: T) => Key;
};

type Props<T> = {
    primary: ReactNode;
    advanced?: ReactNode;
    applied?: FilterValues;
    /** Phones (d80): applied advanced filters as removable chips. */
    chips?: FilterChip[];
    onApply: (data: FilterValues) => void;
    empty: ReactNode;
    table: CatalogTable<T>;
    /** Server page of the listing (d72): pager under the table. */
    page?: Paginated<unknown>;
    /** «pacientes», «profesionales»… for the pager total. */
    pageLabel?: string;
    /** Locked primary (buscador with a fixed criterion, d79): Enter does not search. */
    locked?: boolean;
    /** Left of the toolbar (e.g. the «Buscar por» switch, d79). */
    listExtras?: ReactNode;
};

/** Filtered listing: toolbar + always a table (d71, no view switch). */
export default function Catalog<T>({ primary, advanced, applied, chips, onApply, empty, table, page, pageLabel, locked, listExtras }: Props<T>) {
    return (
        <Results>
            <Filters primary={primary} advanced={advanced} applied={applied} chips={chips} onApply={onApply} locked={locked} listExtras={listExtras}>
                {page ? <ListSummary page={page} label={pageLabel} /> : null}
                {table.rows.length === 0 ? (
                    <Empty>{empty}</Empty>
                ) : (
                    <DataTable label={table.label} columns={table.columns} rows={table.rows} rowKey={table.rowKey} />
                )}
                {page ? <Pagination page={page} label={pageLabel} /> : null}
            </Filters>
        </Results>
    );
}
