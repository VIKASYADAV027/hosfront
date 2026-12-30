"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  ClipboardPlus,
  Pill,
  Plus,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type {
  CreateDiagnosisPayload,
  Diagnosis,
  DiagnosisStatus,
  Patient,
  Product,
  Symptom,
  SymptomSeverity,
} from "@/lib/types";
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

interface SelectedSymptomRow {
  localId: string;
  symptom_id: string;
  severity: SymptomSeverity;
}

interface SelectedProductRow {
  localId: string;
  product_id: string;
  quantity: number;
  dosage_notes: string;
}

function NewDiagnosisForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const toast = useToast();

  const initialPatientId = searchParams.get("patientId") || "";

  const [patientId, setPatientId] = React.useState(initialPatientId);
  const [diagnosisTitle, setDiagnosisTitle] = React.useState("");
  const [status, setStatus] = React.useState<DiagnosisStatus>("Active");
  const [notes, setNotes] = React.useState("");

  const [symptomsRows, setSymptomsRows] = React.useState<SelectedSymptomRow[]>([]);
  const [productsRows, setProductsRows] = React.useState<SelectedProductRow[]>([]);

  const patientsQuery = useQuery({
    queryKey: ["patients", "select-list"],
    queryFn: () => api.get<Patient[]>("/patients", { page: 1, limit: 100 }),
  });

  const symptomsQuery = useQuery({
    queryKey: ["symptoms"],
    queryFn: () => api.get<Symptom[]>("/symptoms"),
  });

  const productsQuery = useQuery({
    queryKey: ["products", "select-list"],
    queryFn: () => api.get<Product[]>("/products", { limit: 100 }),
  });

  const patients = patientsQuery.data?.data ?? [];
  const symptoms = symptomsQuery.data?.data ?? [];
  const products = React.useMemo(
    () => productsQuery.data?.data ?? [],
    [productsQuery.data?.data]
  );

  const productMap = React.useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => map.set(String(p.product_id ?? p.id), p));
    return map;
  }, [products]);

  const addSymptomRow = () => {
    setSymptomsRows((prev) => [
      ...prev,
      {
        localId: `sym-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        symptom_id: "",
        severity: "Moderate",
      },
    ]);
  };

  const removeSymptomRow = (localId: string) => {
    setSymptomsRows((prev) => prev.filter((r) => r.localId !== localId));
  };

  const addProductRow = () => {
    setProductsRows((prev) => [
      ...prev,
      {
        localId: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        product_id: "",
        quantity: 1,
        dosage_notes: "",
      },
    ]);
  };

  const removeProductRow = (localId: string) => {
    setProductsRows((prev) => prev.filter((r) => r.localId !== localId));
  };

  // Validate stock across rows (including duplicate medicine selection)
  const stockIssues = React.useMemo(() => {
    const totals = new Map<string, number>();
    const issues = new Map<string, string>();

    productsRows.forEach((row) => {
      if (!row.product_id) return;
      totals.set(
        row.product_id,
        (totals.get(row.product_id) ?? 0) + Number(row.quantity || 0)
      );
    });

    productsRows.forEach((row) => {
      if (!row.product_id) return;
      const product = productMap.get(row.product_id);
      if (!product) return;
      const available = Number(product.stock_quantity ?? 0);
      const requestedTotal = totals.get(row.product_id) ?? 0;

      if (row.quantity <= 0) {
        issues.set(row.localId, "Quantity must be at least 1.");
      } else if (available <= 0) {
        issues.set(row.localId, "Out of stock — cannot dispense.");
      } else if (requestedTotal > available) {
        issues.set(
          row.localId,
          `Total requested (${requestedTotal}) exceeds available stock (${available}).`
        );
      }
    });

    return issues;
  }, [productsRows, productMap]);

  const createDiagnosisMutation = useMutation({
    mutationFn: (payload: CreateDiagnosisPayload) =>
      api.post<Diagnosis>("/diagnoses", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["diagnoses"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["patient", patientId] });
      toast.success("Diagnosis recorded and medicine stock updated.");
      router.push(patientId ? `/patients/${patientId}` : "/diagnoses");
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 400) {
        toast.error(err.message, "Stock / Validation Error");
      } else {
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Failed to create diagnosis."
        );
      }
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!patientId) {
      toast.warning("Please select a patient.");
      return;
    }
    if (!diagnosisTitle.trim()) {
      toast.warning("Please enter a diagnosis title.");
      return;
    }
    if (stockIssues.size > 0) {
      toast.error(
        "Please fix medicine quantity issues before saving — requested quantity cannot exceed available stock.",
        "Insufficient stock"
      );
      return;
    }

    const validSymptoms = symptomsRows
      .filter((s) => s.symptom_id)
      .map((s) => ({
        symptom_id: s.symptom_id,
        severity: s.severity,
      }));

    const validProducts = productsRows
      .filter((p) => p.product_id && p.quantity > 0)
      .map((p) => ({
        product_id: p.product_id,
        quantity: Number(p.quantity),
        dosage_notes: p.dosage_notes.trim() || undefined,
      }));

    createDiagnosisMutation.mutate({
      patient_id: patientId,
      diagnosis_title: diagnosisTitle.trim(),
      notes: notes.trim() || undefined,
      status,
      symptoms: validSymptoms,
      products: validProducts,
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/diagnoses">
          <Button variant="outline" size="icon" aria-label="Back to diagnoses">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Create Diagnosis
          </h2>
          <p className="text-sm text-slate-500">
            Select a patient, attach symptoms with severity, and prescribe medicines
            from live inventory.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Core Diagnosis Info */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                <ClipboardPlus className="h-4 w-4" />
              </div>
              <div>
                <CardTitle>Diagnosis Information</CardTitle>
                <CardDescription>Patient, title, status, and clinical notes</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Patient"
              required
              placeholder={
                patientsQuery.isLoading ? "Loading patients..." : "Select a patient"
              }
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              options={patients.map((p) => ({
                value: String(p.patient_id),
                label: `${p.full_name} (${p.patient_code})`,
              }))}
            />

            <Select
              label="Status"
              required
              value={status}
              onChange={(e) => setStatus(e.target.value as DiagnosisStatus)}
              options={[
                { value: "Active", label: "Active" },
                { value: "Under Observation", label: "Under Observation" },
                { value: "Recovered", label: "Recovered" },
              ]}
            />

            <div className="sm:col-span-2">
              <Input
                label="Diagnosis Title"
                placeholder="e.g. Acute Bronchitis, Viral Fever, Hypertension"
                required
                value={diagnosisTitle}
                onChange={(e) => setDiagnosisTitle(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <Textarea
                label="Clinical Notes"
                placeholder="Observations, examination findings, follow-up instructions..."
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Symptoms Section */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Stethoscope className="h-4 w-4" />
              </div>
              <div>
                <CardTitle>Attached Symptoms</CardTitle>
                <CardDescription>
                  Select symptoms and classify severity (Mild / Moderate / Severe)
                </CardDescription>
              </div>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addSymptomRow}>
              <Plus className="h-4 w-4" />
              Add Symptom
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {symptomsRows.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-sm text-slate-500">
                No symptoms added yet. Click &ldquo;Add Symptom&rdquo; to attach
                observed symptoms.
              </p>
            ) : (
              symptomsRows.map((row) => (
                <div
                  key={row.localId}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-[1fr_180px_auto] sm:items-end"
                >
                  <Select
                    label="Symptom"
                    placeholder="Select symptom"
                    value={row.symptom_id}
                    onChange={(e) =>
                      setSymptomsRows((prev) =>
                        prev.map((item) =>
                          item.localId === row.localId
                            ? { ...item, symptom_id: e.target.value }
                            : item
                        )
                      )
                    }
                    options={symptoms.map((sym) => ({
                      value: String(sym.symptom_id),
                      label: sym.symptom_name ?? sym.name ?? "Unnamed symptom",
                    }))}
                  />

                  <Select
                    label="Severity"
                    value={row.severity}
                    onChange={(e) =>
                      setSymptomsRows((prev) =>
                        prev.map((item) =>
                          item.localId === row.localId
                            ? { ...item, severity: e.target.value as SymptomSeverity }
                            : item
                        )
                      )
                    }
                    options={[
                      { value: "Mild", label: "Mild" },
                      { value: "Moderate", label: "Moderate" },
                      { value: "Severe", label: "Severe" },
                    ]}
                  />

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove symptom"
                    className="text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                    onClick={() => removeSymptomRow(row.localId)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Prescribed Medicines Section */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                <Pill className="h-4 w-4" />
              </div>
              <div>
                <CardTitle>Prescribed Medicines</CardTitle>
                <CardDescription>
                  Select products from stock — quantities are validated against live
                  availability
                </CardDescription>
              </div>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addProductRow}>
              <Plus className="h-4 w-4" />
              Add Medicine
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {productsRows.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-sm text-slate-500">
                No medicines prescribed yet. Click &ldquo;Add Medicine&rdquo; to select
                from pharmacy inventory.
              </p>
            ) : (
              productsRows.map((row) => {
                const selectedProduct = row.product_id
                  ? productMap.get(row.product_id)
                  : undefined;
                const available = selectedProduct
                  ? Number(selectedProduct.stock_quantity)
                  : undefined;
                const issue = stockIssues.get(row.localId);

                return (
                  <div
                    key={row.localId}
                    className={`rounded-xl border p-3.5 space-y-3 ${
                      issue
                        ? "border-rose-300 bg-rose-50/40"
                        : "border-slate-200 bg-slate-50/50"
                    }`}
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px_auto] sm:items-end">
                      <Select
                        label="Medicine / Product"
                        placeholder="Select medicine"
                        value={row.product_id}
                        onChange={(e) =>
                          setProductsRows((prev) =>
                            prev.map((item) =>
                              item.localId === row.localId
                                ? { ...item, product_id: e.target.value }
                                : item
                            )
                          )
                        }
                        options={products.map((prod) => ({
                          value: String(prod.product_id ?? prod.id),
                          label: `${prod.product_name ?? prod.name} (Stock: ${prod.stock_quantity})`,
                          disabled: Number(prod.stock_quantity) <= 0,
                        }))}
                      />

                      <Input
                        label="Quantity"
                        type="number"
                        min={1}
                        max={available !== undefined && available > 0 ? available : undefined}
                        value={row.quantity}
                        onChange={(e) =>
                          setProductsRows((prev) =>
                            prev.map((item) =>
                              item.localId === row.localId
                                ? {
                                    ...item,
                                    quantity: Math.max(0, parseInt(e.target.value, 10) || 0),
                                  }
                                : item
                            )
                          )
                        }
                      />

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remove medicine"
                        className="text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                        onClick={() => removeProductRow(row.localId)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex-1">
                        <Input
                          placeholder="Dosage notes (e.g. 1 tablet twice daily after meals for 5 days)"
                          value={row.dosage_notes}
                          onChange={(e) =>
                            setProductsRows((prev) =>
                              prev.map((item) =>
                                item.localId === row.localId
                                  ? { ...item, dosage_notes: e.target.value }
                                  : item
                              )
                            )
                          }
                        />
                      </div>

                      {selectedProduct && (
                        <div className="shrink-0">
                          <Badge
                            variant={
                              available === 0
                                ? "danger"
                                : available !== undefined &&
                                    available <= selectedProduct.reorder_level
                                  ? "warning"
                                  : "teal"
                            }
                          >
                            Available: {available} units
                          </Badge>
                        </div>
                      )}
                    </div>

                    {issue && (
                      <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        {issue}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Link href="/diagnoses">
            <Button variant="outline">Cancel</Button>
          </Link>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={createDiagnosisMutation.isPending}
            disabled={stockIssues.size > 0}
          >
            Save Diagnosis
          </Button>
        </div>
      </form>
    </div>
  );
}

export default function NewDiagnosisPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-sky-600 border-t-transparent" />
        </div>
      }
    >
      <NewDiagnosisForm />
    </React.Suspense>
  );
}
