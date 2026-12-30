"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Eye,
  HeartPulse,
  Phone,
  Plus,
  Search,
  UserPlus,
  UserX,
  X,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Patient, User } from "@/lib/types";
import { useAuth } from "@/contexts/auth-context";
import { RoleGuard } from "@/components/layout/role-guard";
import { useDebounce } from "@/hooks/use-debounce";
import { useResetPageOnChange } from "@/hooks/use-reset-page-on-change";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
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
import { calculateAge, formatDate } from "@/lib/utils";

const PAGE_LIMIT = 10;

function PatientsContent() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { role } = useAuth();
  const isAdminUser = role === "Admin";

  const initialUnassigned = searchParams.get("unassigned") === "true";
  const initialAssignedTo = searchParams.get("assigned_to") || "";

  const [searchInput, setSearchInput] = React.useState("");
  const [genderFilter, setGenderFilter] = React.useState("");
  const [bloodGroupFilter, setBloodGroupFilter] = React.useState("");
  const [assignedToFilter, setAssignedToFilter] = React.useState(initialAssignedTo);
  const [unassignedOnly, setUnassignedOnly] = React.useState(initialUnassigned);
  const [page, setPage] = React.useState(1);
  const debouncedSearch = useDebounce(searchInput.trim(), 350);

  useResetPageOnChange(
    [debouncedSearch, genderFilter, bloodGroupFilter, assignedToFilter, unassignedOnly],
    setPage
  );

  // Fetch active Staff users for Admin filter & inline assignment dropdown
  const staffQuery = useQuery({
    queryKey: ["users", "staff"],
    queryFn: () =>
      api.get<User[]>("/users", { role: "Staff", is_active: true, limit: 100 }),
    enabled: isAdminUser,
  });

  const activeStaff = React.useMemo(() => {
    const allUsers = staffQuery.data?.data ?? [];
    return allUsers.filter(
      (u) => (u.role ?? u.role_name) === "Staff" && u.is_active !== false
    );
  }, [staffQuery.data?.data]);

  const patientsQuery = useQuery({
    queryKey: [
      "patients",
      {
        search: debouncedSearch,
        gender: genderFilter,
        blood_group: bloodGroupFilter,
        assigned_to: isAdminUser && !unassignedOnly ? assignedToFilter : "",
        unassigned: isAdminUser && unassignedOnly,
        page,
        limit: PAGE_LIMIT,
      },
    ],
    queryFn: () =>
      api.get<Patient[]>("/patients", {
        search: debouncedSearch || undefined,
        gender: genderFilter || undefined,
        blood_group: bloodGroupFilter || undefined,
        assigned_to:
          isAdminUser && !unassignedOnly && assignedToFilter
            ? assignedToFilter
            : undefined,
        unassigned: isAdminUser && unassignedOnly ? true : undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    placeholderData: (prev) => prev,
  });

  const assignMutation = useMutation({
    mutationFn: ({
      patientId,
      staffId,
    }: {
      patientId: number | string;
      staffId: number | null;
    }) =>
      api.patch<Patient>(`/patients/${patientId}/assign`, {
        staff_id: staffId,
      }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      queryClient.invalidateQueries({ queryKey: ["patient", String(vars.patientId)] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(
        vars.staffId
          ? "Patient assigned to staff member."
          : "Patient marked as unassigned."
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Failed to update patient assignment."
      );
    },
  });

  const patients = patientsQuery.data?.data ?? [];
  const meta = patientsQuery.data?.meta;
  const totalPages = meta?.total_pages ?? meta?.totalPages ?? 1;
  const total = meta?.total;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Patient Directory
          </h2>
          <p className="text-sm text-slate-500">
            {isAdminUser
              ? "Manage all registered patients and assign staff ownership."
              : "Patients currently assigned to your care."}
          </p>
        </div>
        <Link href="/patients/new">
          <Button variant="primary">
            <UserPlus className="h-4 w-4" />
            Add Patient
          </Button>
        </Link>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="w-full max-w-md">
              <Input
                placeholder="Search by name, patient code, or phone..."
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

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="w-32">
                <Select
                  aria-label="Filter by gender"
                  placeholder="All Genders"
                  value={genderFilter}
                  onChange={(e) => setGenderFilter(e.target.value)}
                  options={[
                    { value: "Male", label: "Male" },
                    { value: "Female", label: "Female" },
                    { value: "Other", label: "Other" },
                  ]}
                />
              </div>

              <div className="w-32">
                <Select
                  aria-label="Filter by blood group"
                  placeholder="All Blood"
                  value={bloodGroupFilter}
                  onChange={(e) => setBloodGroupFilter(e.target.value)}
                  options={["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(
                    (bg) => ({ value: bg, label: bg })
                  )}
                />
              </div>

              <RoleGuard allowedRoles={["Admin"]}>
                <div className="w-full sm:w-52">
                  <Select
                    aria-label="Filter by assigned staff"
                    placeholder="All Staff Members"
                    value={unassignedOnly ? "" : assignedToFilter}
                    disabled={unassignedOnly}
                    onChange={(e) => {
                      setAssignedToFilter(e.target.value);
                      if (e.target.value) setUnassignedOnly(false);
                    }}
                    options={activeStaff.map((staff) => ({
                      value: String(staff.user_id),
                      label: staff.full_name,
                    }))}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const next = !unassignedOnly;
                    setUnassignedOnly(next);
                    if (next) setAssignedToFilter("");
                  }}
                  className={`inline-flex h-9.5 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer ${
                    unassignedOnly
                      ? "border-amber-300 bg-amber-50 text-amber-800 shadow-sm"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <UserX className="h-3.5 w-3.5" />
                  Unassigned Only
                </button>
              </RoleGuard>

              {typeof total === "number" && (
                <p className="text-xs font-medium text-slate-500 whitespace-nowrap">
                  {total} {total === 1 ? "patient" : "patients"}
                </p>
              )}
            </div>
          </div>
        </CardContent>

        {patientsQuery.isLoading ? (
          <TableSkeleton rows={6} columns={isAdminUser ? 8 : 6} />
        ) : patientsQuery.isError ? (
          <EmptyState
            icon={<HeartPulse className="h-5 w-5 text-rose-500" />}
            title="Failed to load patients"
            description="Could not fetch patient records from the server."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => patientsQuery.refetch()}
              >
                Retry
              </Button>
            }
          />
        ) : patients.length === 0 ? (
          <EmptyState
            icon={<HeartPulse className="h-5 w-5" />}
            title={
              debouncedSearch || unassignedOnly || assignedToFilter
                ? "No matching patients found"
                : isAdminUser
                  ? "No patients registered yet"
                  : "No patients assigned to you yet"
            }
            description={
              debouncedSearch || unassignedOnly || assignedToFilter
                ? "Try clearing your search or assignment filters."
                : isAdminUser
                  ? "Register your first patient to start recording diagnoses."
                  : "Once a Doctor (Admin) assigns patients to you, they will appear here."
            }
            action={
              debouncedSearch || unassignedOnly || assignedToFilter ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchInput("");
                    setAssignedToFilter("");
                    setUnassignedOnly(false);
                  }}
                >
                  Clear Filters
                </Button>
              ) : (
                <Link href="/patients/new">
                  <Button variant="primary" size="sm">
                    <Plus className="h-4 w-4" />
                    Add Patient
                  </Button>
                </Link>
              )
            }
          />
        ) : (
          <>
            <TableContainer>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Gender / Age</TableHead>
                    <TableHead>Blood Group</TableHead>
                    <TableHead>Phone</TableHead>
                    <RoleGuard allowedRoles={["Admin"]}>
                      <TableHead>Assigned To</TableHead>
                    </RoleGuard>
                    <TableHead>Diagnoses</TableHead>
                    <TableHead>Registered</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {patients.map((patient) => {
                    const pid = patient.patient_id;
                    const isAssigning =
                      assignMutation.isPending &&
                      String(assignMutation.variables?.patientId) ===
                        String(pid);
                    const hasAssignee = Boolean(
                      patient.assigned_to || patient.assigned_to_name
                    );

                    return (
                      <TableRow key={pid}>
                        <TableCell className="font-medium text-slate-900">
                          <Link
                            href={`/patients/${pid}`}
                            className="hover:text-sky-600 transition-colors"
                          >
                            {patient.full_name}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <Badge variant="neutral" className="font-mono text-[11px]">
                            {patient.patient_code}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span>{patient.gender}</span>
                          <span className="text-slate-400">
                            {" "}
                            &bull; {calculateAge(patient.date_of_birth)}
                          </span>
                        </TableCell>
                        <TableCell>
                          {patient.blood_group ? (
                            <Badge variant="danger">{patient.blood_group}</Badge>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-1.5 text-slate-600">
                            <Phone className="h-3.5 w-3.5 text-slate-400" />
                            {patient.phone}
                          </span>
                        </TableCell>

                        <RoleGuard allowedRoles={["Admin"]}>
                          <TableCell>
                            <div className="flex flex-col gap-1.5 min-w-[165px]">
                              {hasAssignee ? (
                                <span className="text-xs font-medium text-slate-800">
                                  {patient.assigned_to_name || "Assigned"}
                                </span>
                              ) : (
                                <Badge variant="warning" dot className="w-fit text-[10px]">
                                  Unassigned
                                </Badge>
                              )}
                              <select
                                aria-label={`Assign staff to ${patient.full_name}`}
                                value={
                                  patient.assigned_to ? String(patient.assigned_to) : ""
                                }
                                disabled={isAssigning || staffQuery.isLoading}
                                onChange={(e) => {
                                  const nextStaffId = e.target.value
                                    ? Number(e.target.value)
                                    : null;
                                  assignMutation.mutate({
                                    patientId: pid,
                                    staffId: nextStaffId,
                                  });
                                }}
                                className="h-7.5 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:opacity-50 cursor-pointer"
                              >
                                <option value="">— Unassigned —</option>
                                {activeStaff.map((staff) => (
                                  <option
                                    key={staff.user_id}
                                    value={String(staff.user_id)}
                                  >
                                    {staff.full_name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </TableCell>
                        </RoleGuard>

                        <TableCell>
                          <Badge variant="neutral">
                            {patient.diagnoses_count ?? patient.diagnoses?.length ?? 0}
                          </Badge>
                        </TableCell>

                        <TableCell className="text-slate-500 whitespace-nowrap">
                          {formatDate(patient.created_at)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link href={`/patients/${pid}`}>
                            <Button variant="outline" size="sm">
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>

            <Pagination
              page={page}
              totalPages={totalPages}
              total={total}
              limit={meta?.limit ?? PAGE_LIMIT}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
    </div>
  );
}

export default function PatientsPage() {
  return (
    <React.Suspense fallback={<TableSkeleton rows={6} columns={6} />}>
      <PatientsContent />
    </React.Suspense>
  );
}
