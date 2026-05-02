'use client';

import { useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type HeaderContext,
  type SortingState,
} from '@tanstack/react-table';
import { CaretDown, CaretUp, CaretUpDown } from '@phosphor-icons/react'

function SortableHeader<T>({
  column,
  children,
}: {
  column: HeaderContext<T, unknown>['column'];
  children: React.ReactNode;
}) {
  if (!column.getCanSort()) {
    return <span className="font-bold text-[#4A6A8A]">{children}</span>;
  }
  const sorted = column.getIsSorted();
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1.5 text-left font-bold text-[#4A6A8A] hover:text-[#0F2854]
        transition-colors select-none"
      onClick={column.getToggleSortingHandler()}
    >
      {children}
      {sorted === 'asc' ? (
        <CaretUp size={14} className="text-[#4988C4] shrink-0" weight="bold" />
      ) : sorted === 'desc' ? (
        <CaretDown size={14} className="text-[#4988C4] shrink-0" weight="bold" />
      ) : (
        <CaretUpDown size={14} className="text-[#A3BFDB] shrink-0" />
      )}
    </button>
  );
}

export { SortableHeader };

interface AdminSortableTableProps<T> {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  emptyMessage?: string;
  caption?: string;
}

export function AdminSortableTable<T>({
  data,
  columns,
  emptyMessage = 'Không có dữ liệu',
  caption,
}: AdminSortableTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div
      className="w-full overflow-hidden rounded-2xl border border-[#D6E6F2] bg-white
        shadow-md shadow-[#4988C4]/[0.04]"
    >
      {caption && (
        <div className="px-4 pt-4 pb-2 border-b border-[#EAF3FA]">
          <p className="text-sm font-bold text-[#0F2854]">{caption}</p>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[560px]">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => (
                  <th
                    key={header.id}
                    className="px-4 py-3.5 text-left text-xs uppercase tracking-wide align-bottom
                      bg-gradient-to-b from-[#F4F9FD] to-[#EAF3FA] border-b border-[#D6E6F2]"
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-14 text-center text-[#7393B0] text-sm"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row, i) => (
                <tr
                  key={row.id}
                  className={`border-b border-[#EAF3FA] transition-colors hover:bg-[#4988C4]/[0.04]
                    ${i % 2 === 0 ? 'bg-white' : 'bg-[#FAFCFE]'}`}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 text-[#0F2854] align-middle">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
