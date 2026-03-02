// components/DataTable.tsx
import {
    ColumnDef,
    flexRender,
    getCoreRowModel,
    getSortedRowModel,
    getFilteredRowModel,
    SortingState,
    useReactTable,
    VisibilityState,
    ColumnFiltersState,
    ColumnSort
} from '@tanstack/react-table';
import { useState } from 'react';
import Entypo from '@expo/vector-icons/Entypo';
import '../styles/datatable.css';

interface DataTableProps<TData, TValue> {
    columns: ColumnDef<TData, TValue>[];
    data: TData[];
    initialSort?: ColumnSort[];
    sorting?: SortingState;
    onSortingChange?: (sorting: SortingState) => void;
    onRowClick?: (row: TData) => void;
}

export function DataTable<TData, TValue>({
                                             columns,
                                             data,
                                             initialSort,
                                             sorting: controlledSorting,
                                             onSortingChange,
                                             onRowClick,
                                         }: DataTableProps<TData, TValue>) {
    // Only use internal state if NOT controlled
    const [internalSorting, setInternalSorting] = useState<SortingState>(initialSort ?? []);
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
    const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});

    // Determine which sorting to use
    const isControlled = controlledSorting !== undefined && onSortingChange !== undefined;
    const activeSorting = isControlled ? controlledSorting : internalSorting;

    const handleSortingChange = (updaterOrValue: typeof activeSorting | ((old: typeof activeSorting) => typeof activeSorting)) => {
        const newSorting = typeof updaterOrValue === 'function' ? updaterOrValue(activeSorting) : updaterOrValue;

        if (isControlled && onSortingChange) {
            onSortingChange(newSorting);
        } else {
            setInternalSorting(newSorting);
        }
    };

    const table = useReactTable({
        data,
        columns,
        state: {
            sorting: activeSorting,
            columnFilters,
            columnVisibility,
        },
        onSortingChange: handleSortingChange,
        onColumnFiltersChange: setColumnFilters,
        onColumnVisibilityChange: setColumnVisibility,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
    });

    return (
        <div className="w-full h-full overflow-x-auto rounded-lg border border-border dark:border-border-dark">
            <table className="w-full border-collapse">
                <thead className="bg-muted/50 dark:bg-muted-dark/50 sticky top-0">
                {table.getHeaderGroups().map((headerGroup) => (
                    <tr key={headerGroup.id}>
                        {headerGroup.headers.map((header) => (
                            <th
                                key={header.id}
                                className="px-4 py-3 text-left text-sm font-medium text-muted-foreground dark:text-muted-foreground-dark"
                            >
                                {header.isPlaceholder ? null : (
                                    <div
                                        className={
                                            header.column.getCanSort()
                                                ? 'cursor-pointer select-none sortable-header hover:text-foreground'
                                                : ''
                                        }
                                        onClick={header.column.getToggleSortingHandler()}
                                        data-sorted={header.column.getIsSorted()}
                                    >
                                        {flexRender(header.column.columnDef.header, header.getContext())}
                                        {header.column.getCanSort() && (
                                            <span className="sort-icon">
                                                {header.column.getIsSorted() === 'asc' ? (
                                                    <Entypo name='arrow-up' size={14} color="currentColor" />
                                                ) : header.column.getIsSorted() === 'desc' ? (
                                                    <Entypo name='arrow-down' size={14} color="currentColor" />
                                                ) : null}
                                            </span>
                                        )}
                                    </div>
                                )}
                            </th>
                        ))}
                    </tr>
                ))}
                </thead>
                <tbody>
                {table.getRowModel().rows?.length ? (
                    table.getRowModel().rows.map((row) => (
                        <tr
                            key={row.id}
                            className="border-b border-border dark:border-border-dark hover:bg-muted/50 dark:hover:bg-muted-dark/50 cursor-pointer transition-colors"
                            onClick={() => onRowClick?.(row.original)}
                        >
                            {row.getVisibleCells().map((cell) => (
                                <td key={cell.id} className="px-4 py-4 text-sm text-foreground dark:text-foreground-dark">
                                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                </td>
                            ))}
                        </tr>
                    ))
                ) : (
                    <tr>
                        <td colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                            No results.
                        </td>
                    </tr>
                )}
                </tbody>
            </table>
        </div>
    );
}