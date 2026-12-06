import type { ChipValue } from '@/Components/Common/Chip';
import ViewSwitch, { type ViewSwitchOption } from '@/Components/Common/ViewSwitch';
import CatalogCard, { CatalogGrid, type CatalogAction } from '@/Components/Surfaces/CatalogCard';
import DataTable, { type DataTableColumn } from '@/Components/Surfaces/DataTable';
import Empty from '@/Components/Surfaces/Empty';
import Filters, { type FilterValues } from '@/Components/Surfaces/Filters';
import Results from '@/Components/Surfaces/Results';
import { LayoutGrid, List, Table } from 'lucide-react';
import { useEffect, useState, type Key, type ReactNode } from 'react';

export type CatalogLayout = 'grid' | 'list' | 'table';

const gridOptions: readonly ViewSwitchOption<CatalogLayout>[] = [
    { value: 'grid', label: 'Cuadrícula', icon: LayoutGrid },
    { value: 'list', label: 'Lista', icon: List },
];

/* Person listings (d67): Lista + Tabla; the table replaces the grid. */
const tableOptions: readonly ViewSwitchOption<CatalogLayout>[] = [
    { value: 'list', label: 'Lista', icon: List },
    { value: 'table', label: 'Tabla', icon: Table },
];

/** Table view of a listing: its own rows and columns (DataTable). */
export type CatalogTable<T> = {
    label: string;
    columns: DataTableColumn<T>[];
    rows: T[];
    rowKey: (row: T) => Key;
};

export type CatalogItem = {
    key: string | number;
    title: string;
    chip?: ChipValue;
    meta?: string;
    metaMono?: boolean;
    actions?: CatalogAction[];
};

type Props<T> = {
    primary: ReactNode;
    advanced?: ReactNode;
    applied?: FilterValues;
    onApply: (data: FilterValues) => void;
    defaultLayout?: CatalogLayout;
    empty: ReactNode;
    items: CatalogItem[];
    /** With a table the view switch offers Lista / Tabla instead of Cuadrícula / Lista. */
    table?: CatalogTable<T>;
};

/** md (768px) and up: the view switch is visible; phones always get the list. */
function useMd(): boolean {
    const query = '(min-width: 768px)';
    const [md, setMd] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);

    useEffect(() => {
        const media = window.matchMedia(query);
        const update = () => setMd(media.matches);
        update();
        media.addEventListener('change', update);

        return () => media.removeEventListener('change', update);
    }, []);

    return md;
}

export default function Catalog<T>({ primary, advanced, applied, onApply, defaultLayout, empty, items, table }: Props<T>) {
    /* Person listings open in Tabla (d67); the rest in Lista. */
    const initialLayout = defaultLayout ?? (table ? 'table' : 'list');
    const [layout, setLayout] = useState<CatalogLayout>(initialLayout);
    const md = useMd();

    return (
        <Results>
            <Filters
                primary={primary}
                advanced={advanced}
                applied={applied}
                onApply={onApply}
                listExtras={
                    <ViewSwitch
                        className="shrink-0 max-md:hidden"
                        options={table ? tableOptions : gridOptions}
                        defaultValue={initialLayout}
                        value={layout}
                        onChange={setLayout}
                    />
                }
            >
                {items.length === 0 ? (
                    <Empty>{empty}</Empty>
                ) : table && layout === 'table' && md ? (
                    <DataTable label={table.label} columns={table.columns} rows={table.rows} rowKey={table.rowKey} />
                ) : (
                    <CatalogGrid layout={layout === 'grid' ? 'grid' : 'list'}>
                        {items.map((item) => (
                            <CatalogCard
                                key={item.key}
                                as="div"
                                title={item.title}
                                chip={item.chip}
                                meta={item.meta}
                                metaMono={item.metaMono}
                                actions={item.actions}
                            />
                        ))}
                    </CatalogGrid>
                )}
            </Filters>
        </Results>
    );
}

export type { CatalogAction };
