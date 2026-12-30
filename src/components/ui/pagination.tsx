import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./button";

export interface PaginationProps {
  page: number;
  totalPages: number;
  total?: number;
  limit?: number;
  onPageChange: (page: number) => void;
}

export function Pagination({
  page,
  totalPages,
  total,
  limit,
  onPageChange,
}: PaginationProps) {
  const computedTotalPages =
    total !== undefined && limit && limit > 0
      ? Math.max(1, Math.ceil(total / limit))
      : 1;
  const effectiveTotalPages = Math.max(1, totalPages, computedTotalPages);

  if (effectiveTotalPages <= 1 && (total === undefined || total <= (limit ?? 10))) {
    return null;
  }

  const start = total && limit ? (page - 1) * limit + 1 : undefined;
  const end =
    total && limit ? Math.min(page * limit, total) : undefined;

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 sm:flex-row">
      <p className="text-xs text-slate-500">
        {start !== undefined && end !== undefined && total !== undefined ? (
          <>
            Showing <span className="font-medium text-slate-700">{start}</span> to{" "}
            <span className="font-medium text-slate-700">{end}</span> of{" "}
            <span className="font-medium text-slate-700">{total}</span> results
          </>
        ) : (
          <>
            Page <span className="font-medium text-slate-700">{page}</span> of{" "}
            <span className="font-medium text-slate-700">{effectiveTotalPages}</span>
          </>
        )}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </Button>
        <span className="px-2 text-xs font-medium text-slate-600">
          {page} / {effectiveTotalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= effectiveTotalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
