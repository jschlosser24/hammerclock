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
} from '@tanstack/react-table';
import { useState } from 'react';
import Entypo from '@expo/vector-icons/Entypo';
import {useColorScheme} from "@/components/useColorScheme";

interface DataTableProps<TData, TValue> {
    columns: ColumnDef<TData, TValue>[];
    data: TData[];
    onRowClick?: (row: TData) => void;
}

export function DataTable<TData, TValue>({
                                             columns,
                                             data,
                                             onRowClick,
                                         }: DataTableProps<TData, TValue>) {
    const [sorting, setSorting] = useState<SortingState>([]);
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
    const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});

    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';

    const table = useReactTable({
        data,
        columns,
        state: {
            sorting,
            columnFilters,
            columnVisibility,
        },
        onSortingChange: setSorting,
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
                                                ? 'cursor-pointer select-none flex items-center gap-2 hover:text-foreground'
                                                : ''
                                        }
                                        onClick={header.column.getToggleSortingHandler()}
                                    >
                                        {flexRender(header.column.columnDef.header, header.getContext())}
                                        {{
                                            asc: <Entypo name='arrow-up' size={24} color={isDark ? '#94a3b8' : '#64748b'} />,
                                            desc: <Entypo name='arrow-down' size={24} color={isDark ? '#94a3b8' : '#64748b'} />,
                                        }[header.column.getIsSorted() as string] ?? null}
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