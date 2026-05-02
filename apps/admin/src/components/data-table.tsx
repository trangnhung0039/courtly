'use client';

import { MagnifyingGlass, CaretLeft, CaretRight } from '@phosphor-icons/react'

export interface Column {
  key: string;
  label: string;
  width?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  render?: (row: any) => React.ReactNode;
}

interface DataTableProps {
  columns: Column[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any[];
  loading?: boolean;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  searchValue?: string;
  onSearch?: (value: string) => void;
  emptyMessage?: string;
}

function SkeletonRow({ cols }: { cols: number }) {
  return (
    <tr>
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-[#EAF3FA] rounded-md animate-pulse" />
        </td>
      ))}
    </tr>
  );
}

export function DataTable({
  columns,
  data,
  loading = false,
  page,
  totalPages,
  onPageChange,
  searchValue,
  onSearch,
  emptyMessage = 'Không có dữ liệu',
}: DataTableProps) {
  return (
    <div className="bg-white rounded-2xl border border-[#D6E6F2] shadow-md overflow-hidden">
      {onSearch !== undefined && (
        <div className="p-4 border-b border-[#EAF3FA]">
          <div className="relative max-w-xs">
            <MagnifyingGlass
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7393B0]"
            />
            <input
              type="text"
              value={searchValue ?? ''}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Tìm kiếm..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#D6E6F2] bg-[#F4F9FD]
                placeholder:text-[#7393B0] text-[#0F2854] outline-none
                focus:ring-2 focus:ring-[#4988C4]/30 focus:border-[#4988C4] transition"
            />
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#F4F9FD] border-b border-[#EAF3FA]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={col.width ? { width: col.width } : undefined}
                  className="px-4 py-3 text-left text-xs font-semibold text-[#7393B0] uppercase tracking-wide"
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAF3FA]">
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <SkeletonRow key={i} cols={columns.length} />
              ))
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-12 text-center text-sm text-[#7393B0]"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row, rowIdx) => (
                <tr
                  key={rowIdx}
                  className="hover:bg-[#F4F9FD] transition-colors"
                >
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3 text-[#0F2854]">
                      {col.render ? col.render(row) : String(row[col.key] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-[#EAF3FA]">
          <span className="text-sm text-[#7393B0]">
            Trang {page} / {totalPages}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              className="p-1.5 rounded-lg text-[#7393B0] hover:bg-[#EAF3FA] disabled:opacity-30
                disabled:cursor-not-allowed transition-colors"
            >
              <CaretLeft size={16} />
            </button>
            <button
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
              className="p-1.5 rounded-lg text-[#7393B0] hover:bg-[#EAF3FA] disabled:opacity-30
                disabled:cursor-not-allowed transition-colors"
            >
              <CaretRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
