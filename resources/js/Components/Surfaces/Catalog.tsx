import DataTable, { type DataTableColumn } from '@/Components/Surfaces/DataTable';
import Empty from '@/Components/Surfaces/Empty';
import Filters, { type FilterValues } from '@/Components/Surfaces/Filters';
import Results from '@/Components/Surfaces/Results';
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
    onApply: (data: FilterValues) => void;
    empty: ReactNode;
    table: CatalogTable<T>;
};

/** Filtered listing: toolbar + always a table (d71, no view switch). */
export default function Catalog<T>({ primary, advanced, applied, onApply, empty, table }: Props<T>) {
    return (
        <Results>
            <Filters primary={primary} advanced={advanced} applied={applied} onApply={onApply}>
                {table.rows.length === 0 ? (
                    <Empty>{empty}</Empty>
                ) : (
                    <DataTable label={table.label} columns={table.columns} rows={table.rows} rowKey={table.rowKey} />
                )}
            </Filters>
        </Results>
    );
}
