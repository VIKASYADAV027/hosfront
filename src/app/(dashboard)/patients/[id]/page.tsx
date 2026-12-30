"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Calendar,
  ClipboardPlus,
  Edit3,
  HeartPulse,
  Loader2,
  MapPin,
  Phone,
  Pill,
  Plus,
  Search,
  ShieldAlert,
  Stethoscope,
  Trash2,
  UserCheck,
  UserRoundCheck,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type {
  Diagnosis,
  Gender,
  Patient,
  RelativeLookupResponse,
  User,
} from "@/lib/types";
import { useAuth } from "@/contexts/auth-context";
import { RoleGuard } from "@/components/layout/role-guard";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import {
  calculateAge,
  formatDate,
  formatDateTime,
  getInitials,
  toInputDate,
} from "@/lib/utils";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export default function PatientProfilePage() {
  const params = useParams<{ id: string }>();
  const patientId = params?.id;
  const queryClient = useQueryClient();
  const toast = useToast();
  const { role } = useAuth();
  const isAdminUser = role === "Admin";

  const [editOpen, setEditOpen] = React.useState(false);
  const [linkRelOpen, setLinkRelOpen] = React.useState(false);
  const [relLookupStatus, setRelLookupStatus] = React.useState<
    "idle" | "checking" | "found" | "not_found"
  >("idle");
  const [relForm, setRelForm] = React.useState({
    phone: "",
    full_name: "",
    relationship: "Spouse",
    address: "",
    is_emergency: true,
  });
  const [selectedStaffId, setSelectedStaffId] = React.useState("");
  const [editForm, setEditForm] = React.useState({
    full_name: "",
    date_of_birth: "",
    gender: "Male" as Gender,
    phone: "",
    blood_group: "",
    address: "",
  });

  const patientQuery = useQuery({
    queryKey: ["patient", patientId],
    queryFn: () => api.get<Patient>(`/patients/${patientId}`),
    enabled: Boolean(patientId),
  });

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

  const patient = patientQuery.data?.data;

  // Sync editable fields when patient data arrives or is refetched. Adjusting
  // state during render (rather than in an effect) follows React's
  // "adjusting state when a prop changes" pattern and avoids an extra commit.
  const [syncedPatient, setSyncedPatient] = React.useState<Patient | undefined>(
    undefined
  );
  if (patient && patient !== syncedPatient) {
    setSyncedPatient(patient);
    setEditForm({
      full_name: patient.full_name || "",
      date_of_birth: toInputDate(patient.date_of_birth),
      gender: patient.gender || "Male",
      phone: patient.phone || "",
      blood_group: patient.blood_group || "",
      address: patient.address || "",
    });
    setSelectedStaffId(
      patient.assigned_to ? String(patient.assigned_to) : ""
    );
  }

  const updatePatientMutation = useMutation({
    mutationFn: () =>
      api.patch<Patient>(`/patients/${patientId}`, {
        ...editForm,
        full_name: editForm.full_name.trim(),
        phone: editForm.phone.trim(),
        blood_group: editForm.blood_group || null,
        address: editForm.address.trim() || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patient", patientId] });
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      toast.success("Patient details updated.");
      setEditOpen(false);
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to update patient."
      );
    },
  });

  const assignMutation = useMutation({
    mutationFn: (staffId: number | null) =>
      api.patch<Patient>(`/patients/${patientId}/assign`, {
        staff_id: staffId,
      }),
    onSuccess: (_res, staffId) => {
      queryClient.invalidateQueries({ queryKey: ["patient", patientId] });
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(
        staffId
          ? "Patient assignment updated."
          : "Patient marked as unassigned."
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Failed to assign patient."
      );
    },
  });

  const linkRelativeMutation = useMutation({
    mutationFn: () =>
      api.post(`/patients/${patientId}/relatives`, {
        phone: relForm.phone.trim(),
        full_name: relForm.full_name.trim(),
        relationship: relForm.relationship,
        address: relForm.address.trim() || undefined,
        is_emergency: relForm.is_emergency,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patient", patientId] });
      queryClient.invalidateQueries({ queryKey: ["relatives"] });
      toast.success("Relative linked to patient.");
      setLinkRelOpen(false);
      setRelForm({
        phone: "",
        full_name: "",
        relationship: "Spouse",
        address: "",
        is_emergency: true,
      });
      setRelLookupStatus("idle");
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to link relative."
      );
    },
  });

  const unlinkRelativeMutation = useMutation({
    mutationFn: (relativeId: string | number) =>
      api.delete(`/patients/${patientId}/relatives/${relativeId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patient", patientId] });
      queryClient.invalidateQueries({ queryKey: ["relatives"] });
      toast.success("Relative unlinked from patient.");
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to unlink relative."
      );
    },
  });

  const handleRelativePhoneLookup = async (phoneValue?: string) => {
    const cleaned = (phoneValue ?? relForm.phone).trim();
    if (cleaned.length < 6) {
      setRelLookupStatus("idle");
      return;
    }
    setRelLookupStatus("checking");
    try {
      const res = await api.get<RelativeLookupResponse>(
        `/relatives/by-phone/${encodeURIComponent(cleaned)}`
      );
      const existingRelative = res.data?.relative;
      if (res.data?.exists && existingRelative) {
        setRelForm((prev) => ({
          ...prev,
          full_name: existingRelative.full_name || prev.full_name,
          address: existingRelative.address || prev.address,
        }));
        setRelLookupStatus("found");
        toast.info(`Found existing contact: ${existingRelative.full_name}`);
      } else {
        setRelLookupStatus("not_found");
      }
    } catch {
      setRelLookupStatus("not_found");
    }
  };

  if (patientQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 rounded-xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl lg:col-span-2" />
        </div>
      </div>
    );
  }

  // Handle 403 Forbidden cleanly for Staff trying to access an unassigned patient
  if (
    patientQuery.isError &&
    patientQuery.error instanceof ApiError &&
    patientQuery.error.status === 403
  ) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-12 text-center shadow-sm">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600 ring-8 ring-rose-50/50">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-widest text-rose-600">
          Error 403 &bull; Access Denied
        </p>
        <h2 className="mt-1 text-xl font-bold text-slate-900">
          Patient Not Assigned to You
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          You do not have permission to view this patient&apos;s profile because
          they are not currently assigned to your account. Please ask a Doctor
          (Admin) to assign this patient to you if needed.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Link href="/patients">
            <Button variant="primary">
              <ArrowLeft className="h-4 w-4" />
              Back to Patients
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (patientQuery.isError || !patient) {
    return (
      <Card>
        <EmptyState
          icon={<HeartPulse className="h-6 w-6 text-rose-500" />}
          title="Patient record not found"
          description="The requested patient profile could not be loaded."
          action={
            <Link href="/patients">
              <Button variant="outline">Back to Patients</Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const relatives = patient.relatives ?? [];
  const diagnoses: Diagnosis[] = patient.diagnoses ?? [];
  const hasAssignee = Boolean(
    patient.assigned_to || patient.assigned_to_name
  );

  return (
    <div className="space-y-6">
      {/* Header banner */}
      <Card>
        <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <Link href="/patients" className="mt-1">
              <Button variant="outline" size="icon" aria-label="Back to patients">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-lg font-bold text-sky-700 ring-1 ring-sky-200">
              {getInitials(patient.full_name)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900">
                  {patient.full_name}
                </h2>
                <Badge variant="neutral" className="font-mono text-xs">
                  {patient.patient_code}
                </Badge>
                {patient.blood_group && (
                  <Badge variant="danger">{patient.blood_group}</Badge>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  {formatDate(patient.date_of_birth)} ({calculateAge(patient.date_of_birth)})
                </span>
                <span>{patient.gender}</span>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-4 w-4 text-slate-400" />
                  {patient.phone}
                </span>
              </div>
              {patient.address && (
                <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-500">
                  <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                  {patient.address}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:self-start">
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Edit3 className="h-4 w-4" />
              Edit Profile
            </Button>
            <Link href={`/diagnoses/new?patientId=${patient.patient_id}`}>
              <Button variant="primary" size="sm">
                <ClipboardPlus className="h-4 w-4" />
                New Diagnosis
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left column: Assignment card + Linked Relatives */}
        <div className="space-y-6">
          {/* Assignment Info Card */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-sky-600" />
                <CardTitle>Assignment</CardTitle>
              </div>
              <Badge variant={hasAssignee ? "info" : "warning"} dot>
                {hasAssignee ? "Assigned" : "Unassigned"}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Assigned Staff</span>
                  <span className="font-semibold text-slate-900">
                    {patient.assigned_to_name || "Unassigned"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Assigned By</span>
                  <span className="font-medium text-slate-700">
                    {patient.assigned_by_name || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Assigned At</span>
                  <span className="text-xs font-medium text-slate-700">
                    {patient.assigned_at
                      ? formatDateTime(patient.assigned_at)
                      : "—"}
                  </span>
                </div>
              </div>

              <RoleGuard allowedRoles={["Admin"]}>
                <div className="border-t border-slate-100 pt-4 space-y-2.5">
                  <Select
                    label="Assign / Reassign Staff"
                    placeholder="— Unassigned —"
                    value={selectedStaffId}
                    disabled={staffQuery.isLoading || assignMutation.isPending}
                    onChange={(e) => setSelectedStaffId(e.target.value)}
                    options={activeStaff.map((staff) => ({
                      value: String(staff.user_id),
                      label: staff.full_name,
                    }))}
                  />
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full"
                    isLoading={assignMutation.isPending}
                    onClick={() =>
                      assignMutation.mutate(
                        selectedStaffId ? Number(selectedStaffId) : null
                      )
                    }
                  >
                    Save Assignment
                  </Button>
                </div>
              </RoleGuard>
            </CardContent>
          </Card>

          {/* Linked Relatives */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <UserRoundCheck className="h-4 w-4 text-teal-600" />
                <CardTitle>Linked Relatives</CardTitle>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="neutral">{relatives.length}</Badge>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setRelLookupStatus("idle");
                    setLinkRelOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Link
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {relatives.length === 0 ? (
                <p className="py-4 text-center text-sm text-slate-500">
                  No relatives linked to this patient yet.
                </p>
              ) : (
                relatives.map((rel, idx) => (
                  <div
                    key={`${rel.relative_id}-${idx}`}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {rel.full_name}
                        </p>
                        <p className="text-xs text-slate-500">{rel.relationship}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {rel.is_emergency && (
                          <Badge variant="danger" className="text-[10px]">
                            Emergency
                          </Badge>
                        )}
                        <button
                          type="button"
                          aria-label={`Unlink ${rel.full_name}`}
                          disabled={unlinkRelativeMutation.isPending}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Unlink ${rel.full_name} from ${patient.full_name}?`
                              )
                            ) {
                              unlinkRelativeMutation.mutate(rel.relative_id);
                            }
                          }}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="flex items-center gap-1.5 text-xs text-slate-600">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      {rel.phone}
                    </p>
                    {rel.address && (
                      <p className="flex items-start gap-1.5 text-xs text-slate-500">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{rel.address}</span>
                      </p>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Diagnosis History */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Diagnosis History</CardTitle>
              <CardDescription>
                Recorded diagnoses with attached symptoms and prescribed medicines
              </CardDescription>
            </div>
            <Badge variant="info">{diagnoses.length} records</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {diagnoses.length === 0 ? (
              <EmptyState
                icon={<ClipboardPlus className="h-5 w-5" />}
                title="No diagnosis history yet"
                description="Create a diagnosis record to attach symptoms and prescriptions."
                action={
                  <Link href={`/diagnoses/new?patientId=${patient.patient_id}`}>
                    <Button variant="primary" size="sm">
                      <ClipboardPlus className="h-4 w-4" />
                      Add Diagnosis
                    </Button>
                  </Link>
                }
              />
            ) : (
              diagnoses.map((dx) => (
                <div
                  key={dx.diagnosis_id}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h4 className="text-base font-semibold text-slate-900">
                        {dx.diagnosis_title}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {formatDateTime(dx.diagnosed_at || dx.created_at)}
                        {dx.diagnosed_by_name ? ` • By ${dx.diagnosed_by_name}` : ""}
                      </p>
                    </div>
                    <Badge variant={statusToBadgeVariant(dx.status)} dot>
                      {dx.status}
                    </Badge>
                  </div>

                  {dx.notes && (
                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
                      {dx.notes}
                    </p>
                  )}

                  {/* Symptoms */}
                  {dx.symptoms && dx.symptoms.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <Stethoscope className="h-3.5 w-3.5" />
                        Symptoms
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {dx.symptoms.map((sym, idx) => (
                          <span
                            key={`${sym.symptom_id}-${idx}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                          >
                            {sym.symptom_name || sym.name}
                            <Badge
                              variant={statusToBadgeVariant(sym.severity)}
                              className="px-1.5 py-0 text-[10px]"
                            >
                              {sym.severity}
                            </Badge>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Prescribed Medicines */}
                  {dx.products && dx.products.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <Pill className="h-3.5 w-3.5" />
                        Prescribed Medicines
                      </p>
                      <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                        {dx.products.map((med, idx) => (
                          <div
                            key={`${med.product_id}-${idx}`}
                            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-slate-800">
                                {med.product_name || med.name}
                              </span>
                              {med.dosage_notes && (
                                <p className="text-slate-500">{med.dosage_notes}</p>
                              )}
                            </div>
                            <Badge variant="neutral">Qty: {med.quantity}</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Patient Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Patient Profile"
        description="Update demographic details for this patient."
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updatePatientMutation.mutate();
          }}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <Input
            label="Full Name"
            required
            value={editForm.full_name}
            onChange={(e) =>
              setEditForm((prev) => ({ ...prev, full_name: e.target.value }))
            }
          />
          <Input
            label="Phone"
            required
            value={editForm.phone}
            onChange={(e) =>
              setEditForm((prev) => ({ ...prev, phone: e.target.value }))
            }
          />
          <Input
            label="Date of Birth"
            type="date"
            required
            value={editForm.date_of_birth}
            onChange={(e) =>
              setEditForm((prev) => ({ ...prev, date_of_birth: e.target.value }))
            }
          />
          <Select
            label="Gender"
            value={editForm.gender}
            options={[
              { value: "Male", label: "Male" },
              { value: "Female", label: "Female" },
              { value: "Other", label: "Other" },
            ]}
            onChange={(e) =>
              setEditForm((prev) => ({
                ...prev,
                gender: e.target.value as Gender,
              }))
            }
          />
          <Select
            label="Blood Group"
            placeholder="Select blood group"
            value={editForm.blood_group}
            options={BLOOD_GROUPS.map((bg) => ({ value: bg, label: bg }))}
            onChange={(e) =>
              setEditForm((prev) => ({ ...prev, blood_group: e.target.value }))
            }
          />
          <div className="sm:col-span-2">
            <Textarea
              label="Address"
              value={editForm.address}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, address: e.target.value }))
              }
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={updatePatientMutation.isPending}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>
      {/* Link Relative Modal */}
      <Modal
        open={linkRelOpen}
        onClose={() => setLinkRelOpen(false)}
        title="Link Relative"
        description="Enter a phone number to auto-fill an existing shared contact or add a new relative."
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            linkRelativeMutation.mutate();
          }}
          className="space-y-4"
        >
          {relLookupStatus === "found" && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              Existing contact found — will be linked to this patient.
            </div>
          )}

          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Input
                label="Phone Number"
                required
                placeholder="+1 555 234 5678"
                value={relForm.phone}
                onChange={(e) =>
                  setRelForm((prev) => ({ ...prev, phone: e.target.value }))
                }
                onBlur={(e) => void handleRelativePhoneLookup(e.target.value)}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-9.5 shrink-0"
              disabled={relLookupStatus === "checking"}
              onClick={() => void handleRelativePhoneLookup()}
            >
              {relLookupStatus === "checking" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Check
            </Button>
          </div>

          <Input
            label="Full Name"
            required
            value={relForm.full_name}
            onChange={(e) =>
              setRelForm((prev) => ({ ...prev, full_name: e.target.value }))
            }
          />

          <Select
            label="Relationship"
            value={relForm.relationship}
            options={[
              "Spouse",
              "Parent",
              "Child",
              "Sibling",
              "Guardian",
              "Relative",
              "Friend",
              "Other",
            ].map((r) => ({ value: r, label: r }))}
            onChange={(e) =>
              setRelForm((prev) => ({ ...prev, relationship: e.target.value }))
            }
          />

          <Textarea
            label="Address (Optional)"
            rows={2}
            value={relForm.address}
            onChange={(e) =>
              setRelForm((prev) => ({ ...prev, address: e.target.value }))
            }
          />

          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              checked={relForm.is_emergency}
              onChange={(e) =>
                setRelForm((prev) => ({
                  ...prev,
                  is_emergency: e.target.checked,
                }))
              }
            />
            Emergency Contact
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setLinkRelOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={linkRelativeMutation.isPending}
            >
              Link Relative
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
