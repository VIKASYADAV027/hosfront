"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ClipboardPlus,
  Pill,
  Plus,
  Search,
  Stethoscope,
  X,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Diagnosis, DiagnosisStatus } from "@/lib/types";
import { useDebounce } from "@/hooks/use-debounce";
import { useResetPageOnChange } from "@/hooks/use-reset-page-on-change";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge, statusToBadgeVariant } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";

const STATUS_FILTERS: Array<{ value: string; label: string }> = [
  { value: "", label: "All Statuses" },
  { value: "Active", label: "Active" },
  { value: "Under Observation", label: "Under Observation" },
  { value: "Recovered", label: "Recovered" },
];

const STATUS_OPTIONS: DiagnosisStatus[] = [
  "Active",
  "Under Observation",
  "Recovered",
];

const PAGE_LIMIT = 10;

export default function DiagnosesPage() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [searchInput, setSearchInput] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [page, setPage] = React.useState(1);
  const debouncedSearch = useDebounce(searchInput.trim(), 350);

  useResetPageOnChange([debouncedSearch, statusFilter, fromDate, toDate], setPage);

  const diagnosesQuery = useQuery({
    queryKey: [
      "diagnoses",
      {
        search: debouncedSearch,
        status: statusFilter,
        from_date: fromDate,
        to_date: toDate,
        page,
        limit: PAGE_LIMIT,
      },
    ],
    queryFn: () =>
      api.get<Diagnosis[]>("/diagnoses", {
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    placeholderData: (prev) => prev,
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string | number; status: DiagnosisStatus }) =>
      api.patch<Diagnosis>(`/diagnoses/${id}/status`, { status }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ["diagnoses"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["patient"] });
      toast.success(`Diagnosis status updated to "${vars.status}".`);
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Failed to update diagnosis status."
      );
    },
  });

  const diagnoses = diagnosesQuery.data?.data ?? [];
  const meta = diagnosesQuery.data?.meta;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Diagnoses & Prescriptions
          </h2>
          <p className="text-sm text-slate-500">
            Track patient diagnoses, review symptoms and medications, and update
            clinical status.
          </p>
        </div>
        <Link href="/diagnoses/new">
          <Button variant="primary">
            <ClipboardPlus className="h-4 w-4" />
            New Diagnosis
          </Button>
        </Link>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="w-full max-w-md">
              <Input
                placeholder="Search by diagnosis title or patient..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
                rightElement={
                  searchInput ? (
                    <button
                      type="button"
                      onClick={() => setSearchInput("")}
                      aria-label="Clear search"
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : null
                }
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="From date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-9.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
              {(fromDate || toDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate("");
                    setToDate("");
                  }}
                  className="text-xs font-medium text-sky-600 hover:underline cursor-pointer"
                >
                  Clear dates
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((filter) => {
              const active = statusFilter === filter.value;
              return (
                <button
                  key={filter.label}
                  type="button"
                  onClick={() => setStatusFilter(filter.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-sky-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </CardContent>

        {diagnosesQuery.isLoading ? (
          <TableSkeleton rows={6} columns={6} />
        ) : diagnosesQuery.isError ? (
          <EmptyState
            icon={<ClipboardPlus className="h-5 w-5 text-rose-500" />}
            title="Failed to load diagnoses"
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => diagnosesQuery.refetch()}
              >
                Retry
              </Button>
            }
          />
        ) : diagnoses.length === 0 ? (
          <EmptyState
            icon={<ClipboardPlus className="h-5 w-5" />}
            title="No diagnoses found"
            description={
              debouncedSearch || statusFilter
                ? "Try clearing your search or status filter."
                : "Record a patient diagnosis to get started."
            }
            action={
              <Link href="/diagnoses/new">
                <Button variant="primary" size="sm">
                  <Plus className="h-4 w-4" />
                  Create Diagnosis
                </Button>
              </Link>
            }
          />
        ) : (
          <>
            <TableContainer>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Diagnosis</TableHead>
                    <TableHead>Patient</TableHead>
                    <TableHead>Details</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Quick Update</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {diagnoses.map((dx) => {
                    const symptomCount = dx.symptoms?.length ?? 0;
                    const productCount = dx.products?.length ?? 0;
                    const isUpdating =
                      updateStatusMutation.isPending &&
                      updateStatusMutation.variables?.id === dx.diagnosis_id;

                    return (
                      <TableRow key={dx.diagnosis_id}>
                        <TableCell>
                          <p className="font-semibold text-slate-900">
                            {dx.diagnosis_title}
                          </p>
                          {dx.notes && (
                            <p className="mt-0.5 max-w-[260px] truncate text-xs text-slate-500">
                              {dx.notes}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <Link
                            href={`/patients/${dx.patient_id}`}
                            className="font-medium text-sky-700 hover:underline"
                          >
                            {dx.patient_name || `Patient #${dx.patient_id}`}
                          </Link>
                          {dx.patient_code && (
                            <p className="font-mono text-[11px] text-slate-400">
                              {dx.patient_code}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5">
                              <Stethoscope className="h-3 w-3 text-slate-400" />
                              {symptomCount}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5">
                              <Pill className="h-3 w-3 text-slate-400" />
                              {productCount}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-slate-500">
                          {formatDateTime(dx.diagnosed_at || dx.created_at)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusToBadgeVariant(dx.status)} dot>
                            {dx.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <select
                            aria-label={`Update status for ${dx.diagnosis_title}`}
                            value={dx.status}
                            disabled={isUpdating}
                            onChange={(e) =>
                              updateStatusMutation.mutate({
                                id: dx.diagnosis_id,
                                status: e.target.value as DiagnosisStatus,
                              })
                            }
                            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:opacity-50 cursor-pointer"
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>

            <Pagination
              page={page}
              totalPages={meta?.total_pages ?? meta?.totalPages ?? 1}
              total={meta?.total}
              limit={meta?.limit ?? PAGE_LIMIT}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
    </div>
  );
}
