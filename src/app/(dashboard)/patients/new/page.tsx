"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Search,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type {
  CreatePatientPayload,
  Patient,
  Relative,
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
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const RELATIONSHIPS = [
  "Spouse",
  "Parent",
  "Child",
  "Sibling",
  "Guardian",
  "Relative",
  "Friend",
  "Other",
];

const patientSchema = z.object({
  patient_code: z.string().trim().max(40).optional(),
  full_name: z.string().trim().min(2, "Full name is required."),
  date_of_birth: z.string().min(1, "Date of birth is required."),
  gender: z.enum(["Male", "Female", "Other"]),
  phone: z.string().trim().min(6, "Valid phone number is required."),
  blood_group: z.string().optional(),
  address: z.string().trim().optional(),
  assigned_to: z.string().optional(),
  include_relative: z.boolean(),
  relative_phone: z.string().trim().optional(),
  relative_full_name: z.string().trim().optional(),
  relative_address: z.string().trim().optional(),
  relative_relationship: z.string().trim().optional(),
  relative_is_emergency: z.boolean(),
});

type PatientFormValues = z.infer<typeof patientSchema>;

export default function NewPatientPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { role } = useAuth();
  const isAdminUser = role === "Admin";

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

  const [lookupStatus, setLookupStatus] = React.useState<
    "idle" | "checking" | "found" | "not_found"
  >("idle");
  const [matchedRelative, setMatchedRelative] = React.useState<Relative | null>(
    null
  );

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<PatientFormValues>({
    resolver: zodResolver(patientSchema),
    defaultValues: {
      patient_code: "",
      full_name: "",
      date_of_birth: "",
      gender: "Male",
      phone: "",
      blood_group: "",
      address: "",
      assigned_to: "",
      include_relative: true,
      relative_phone: "",
      relative_full_name: "",
      relative_address: "",
      relative_relationship: "Spouse",
      relative_is_emergency: true,
    },
  });

  const includeRelative = watch("include_relative");
  const relativePhone = watch("relative_phone");

  const checkRelativePhone = React.useCallback(
    async (phoneValue?: string) => {
      const cleaned = (phoneValue ?? relativePhone ?? "").trim();
      if (cleaned.length < 6) {
        setLookupStatus("idle");
        setMatchedRelative(null);
        return;
      }

      setLookupStatus("checking");
      try {
        const res = await api.get<RelativeLookupResponse>(
          `/relatives/by-phone/${encodeURIComponent(cleaned)}`
        );
        const existingRelative = res.data?.relative;
        if (res.data?.exists && existingRelative) {
          setMatchedRelative(existingRelative);
          setLookupStatus("found");
          setValue("relative_full_name", existingRelative.full_name || "");
          setValue("relative_address", existingRelative.address || "");
          toast.info(
            `Found existing relative: ${existingRelative.full_name}`,
            "Contact matched"
          );
        } else {
          setMatchedRelative(null);
          setLookupStatus("not_found");
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setMatchedRelative(null);
          setLookupStatus("not_found");
        } else {
          setLookupStatus("idle");
          setMatchedRelative(null);
        }
      }
    },
    [relativePhone, setValue, toast]
  );

  const createPatientMutation = useMutation({
    mutationFn: (payload: CreatePatientPayload) =>
      api.post<Patient>("/patients", payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      queryClient.invalidateQueries({ queryKey: ["relatives"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Patient registered successfully.");
      const createdId = res.data?.patient_id;
      router.push(createdId ? `/patients/${createdId}` : "/patients");
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Failed to register patient. Please try again.";
      toast.error(msg, "Registration failed");
    },
  });

  const onSubmit = (values: PatientFormValues) => {
    const payload: CreatePatientPayload = {
      patient_code: values.patient_code || undefined,
      full_name: values.full_name,
      date_of_birth: values.date_of_birth,
      gender: values.gender,
      phone: values.phone,
      blood_group: values.blood_group || undefined,
      address: values.address || undefined,
      assigned_to:
        isAdminUser && values.assigned_to
          ? Number(values.assigned_to)
          : undefined,
    };

    if (
      values.include_relative &&
      values.relative_phone &&
      values.relative_full_name &&
      values.relative_relationship
    ) {
      payload.relatives = [
        {
          phone: values.relative_phone.trim(),
          full_name: values.relative_full_name.trim(),
          address: values.relative_address?.trim() || undefined,
          relationship: values.relative_relationship,
          is_emergency: values.relative_is_emergency,
        },
      ];
    }

    createPatientMutation.mutate(payload);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/patients">
            <Button variant="outline" size="icon" aria-label="Back to patients">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Register New Patient
            </h2>
            <p className="text-sm text-slate-500">
              Enter patient demographics and optionally link a relative contact.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        {/* Patient Demographics Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                <UserPlus className="h-4 w-4" />
              </div>
              <div>
                <CardTitle>Patient Details</CardTitle>
                <CardDescription>
                  Core demographic and contact information
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              placeholder="e.g. Sarah Jenkins"
              required
              error={errors.full_name?.message}
              {...register("full_name")}
            />

            <Input
              label="Patient Code (Optional)"
              placeholder="Auto-generated if left blank"
              hint="Custom ID like PAT-2026-001"
              error={errors.patient_code?.message}
              {...register("patient_code")}
            />

            <Input
              label="Date of Birth"
              type="date"
              required
              error={errors.date_of_birth?.message}
              {...register("date_of_birth")}
            />

            <Select
              label="Gender"
              required
              error={errors.gender?.message}
              options={[
                { value: "Male", label: "Male" },
                { value: "Female", label: "Female" },
                { value: "Other", label: "Other" },
              ]}
              {...register("gender")}
            />

            <Input
              label="Phone Number"
              placeholder="+1 555 234 5678"
              required
              error={errors.phone?.message}
              {...register("phone")}
            />

            <Select
              label="Blood Group"
              placeholder="Select blood group"
              options={BLOOD_GROUPS.map((bg) => ({ value: bg, label: bg }))}
              {...register("blood_group")}
            />

            <RoleGuard allowedRoles={["Admin"]}>
              <div className="sm:col-span-2">
                <Select
                  label="Assign to Staff (Optional)"
                  placeholder={
                    staffQuery.isLoading
                      ? "Loading staff members..."
                      : "Leave unassigned for now"
                  }
                  hint="You can also assign or reassign a Staff member later from the patient list or profile."
                  options={activeStaff.map((staff) => ({
                    value: String(staff.user_id),
                    label: `${staff.full_name} (${staff.email})`,
                  }))}
                  {...register("assigned_to")}
                />
              </div>
            </RoleGuard>

            <div className="sm:col-span-2">
              <Textarea
                label="Address"
                placeholder="Street address, city, state, postal code"
                rows={2}
                {...register("address")}
              />
            </div>
          </CardContent>
        </Card>

        {/* Relative Auto-Lookup Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                <Users className="h-4 w-4" />
              </div>
              <div>
                <CardTitle>Linked Relative / Emergency Contact</CardTitle>
                <CardDescription>
                  Enter a phone number to auto-lookup existing contacts in the hospital
                  directory
                </CardDescription>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                {...register("include_relative")}
              />
              Add / Link Relative
            </label>
          </CardHeader>

          {includeRelative && (
            <CardContent className="space-y-4">
              {lookupStatus === "found" && matchedRelative && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <UserCheck className="h-5 w-5 text-emerald-600 shrink-0" />
                    <div className="text-sm">
                      <p className="font-semibold text-emerald-900">
                        Existing contact — will be linked to this patient
                      </p>
                      <p className="text-xs text-emerald-700">
                        Matched {matchedRelative.full_name} ({matchedRelative.phone})
                      </p>
                    </div>
                  </div>
                  <Badge variant="success" dot>
                    Matched
                  </Badge>
                </div>
              )}

              {lookupStatus === "not_found" && (
                <div className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs text-sky-800">
                  <CheckCircle2 className="h-4 w-4 text-sky-600 shrink-0" />
                  <span>
                    No existing relative found with this phone number. A new contact
                    record will be created and linked.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Input
                      label="Relative Phone Number"
                      placeholder="Enter phone & click Check"
                      hint="Auto-checks on blur"
                      {...register("relative_phone", {
                        onBlur: (e) => {
                          void checkRelativePhone(e.target.value);
                        },
                      })}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="mb-5 h-9.5 shrink-0"
                    onClick={() => checkRelativePhone()}
                    disabled={lookupStatus === "checking"}
                  >
                    {lookupStatus === "checking" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                    Check
                  </Button>
                </div>

                <Select
                  label="Relationship"
                  options={RELATIONSHIPS.map((rel) => ({ value: rel, label: rel }))}
                  {...register("relative_relationship")}
                />

                <Input
                  label="Relative Full Name"
                  placeholder="e.g. Michael Jenkins"
                  {...register("relative_full_name")}
                />

                <div className="flex items-center sm:pt-6">
                  <label className="inline-flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-700 cursor-pointer w-full">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                      {...register("relative_is_emergency")}
                    />
                    Designate as Emergency Contact
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <Textarea
                    label="Relative Address"
                    placeholder="Residential address"
                    rows={2}
                    {...register("relative_address")}
                  />
                </div>
              </div>
            </CardContent>
          )}
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Link href="/patients">
            <Button variant="outline">Cancel</Button>
          </Link>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={createPatientMutation.isPending}
          >
            Save Patient Record
          </Button>
        </div>
      </form>
    </div>
  );
}
