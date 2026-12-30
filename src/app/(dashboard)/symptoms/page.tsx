"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Plus, Search, Stethoscope, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Symptom } from "@/lib/types";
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
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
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
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { useDebounce } from "@/hooks/use-debounce";
import { formatDate } from "@/lib/utils";

export default function SymptomsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search.trim(), 300);

  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [description, setDescription] = React.useState("");

  const [editing, setEditing] = React.useState<Symptom | null>(null);
  const [editForm, setEditForm] = React.useState({
    name: "",
    category: "",
    description: "",
  });

  const symptomsQuery = useQuery({
    queryKey: ["symptoms", { search: debouncedSearch }],
    queryFn: () =>
      api.get<Symptom[]>("/symptoms", {
        search: debouncedSearch || undefined,
      }),
  });

  const addSymptomMutation = useMutation({
    mutationFn: () =>
      api.post<Symptom>("/symptoms", {
        symptom_name: name.trim(),
        category: category.trim() || undefined,
        description: description.trim() || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["symptoms"] });
      toast.success(`Symptom "${name.trim()}" added.`);
      setName("");
      setCategory("");
      setDescription("");
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to add symptom."
      );
    },
  });

  const updateSymptomMutation = useMutation({
    mutationFn: () => {
      if (!editing) throw new Error("No symptom selected");
      return api.patch<Symptom>(`/symptoms/${editing.symptom_id}`, {
        symptom_name: editForm.name.trim(),
        category: editForm.category.trim() || null,
        description: editForm.description.trim() || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["symptoms"] });
      toast.success("Symptom updated.");
      setEditing(null);
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to update symptom."
      );
    },
  });

  const deleteSymptomMutation = useMutation({
    mutationFn: (id: string | number) => api.delete(`/symptoms/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["symptoms"] });
      toast.success("Symptom deleted.");
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to delete symptom."
      );
    },
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.warning("Symptom name is required.");
      return;
    }
    addSymptomMutation.mutate();
  };

  const getSymptomName = (symptom: Symptom) =>
    symptom.symptom_name ?? symptom.name ?? "";

  const openEdit = (symptom: Symptom) => {
    setEditing(symptom);
    setEditForm({
      name: getSymptomName(symptom),
      category: symptom.category || "",
      description: symptom.description || "",
    });
  };

  const symptoms = symptomsQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Master Symptoms Catalog
        </h2>
        <p className="text-sm text-slate-500">
          Standardized symptom definitions used during patient diagnosis intake.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Add Symptom Form */}
        <Card className="h-fit">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-sky-600" />
              <CardTitle>Add New Symptom</CardTitle>
            </div>
            <CardDescription>Available to all clinical staff</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="space-y-4">
              <Input
                label="Symptom Name"
                placeholder="e.g. Persistent Cough"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input
                label="Category (Optional)"
                placeholder="e.g. Respiratory, Neurological"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
              <Textarea
                label="Description (Optional)"
                placeholder="Clinical description or criteria..."
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <Button
                type="submit"
                variant="primary"
                className="w-full"
                isLoading={addSymptomMutation.isPending}
              >
                <Plus className="h-4 w-4" />
                Add Symptom
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Symptoms List */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Symptoms List</CardTitle>
              <CardDescription>
                {symptoms.length} registered {symptoms.length === 1 ? "symptom" : "symptoms"}
              </CardDescription>
            </div>
            <div className="w-full sm:w-64">
              <Input
                placeholder="Filter symptoms..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
          </CardHeader>

          {symptomsQuery.isLoading ? (
            <TableSkeleton rows={6} columns={5} />
          ) : symptomsQuery.isError ? (
            <EmptyState
              icon={<Stethoscope className="h-5 w-5 text-rose-500" />}
              title="Failed to load symptoms"
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => symptomsQuery.refetch()}
                >
                  Retry
                </Button>
              }
            />
          ) : symptoms.length === 0 ? (
            <EmptyState
              icon={<Stethoscope className="h-5 w-5" />}
              title="No symptoms found"
              description={
                debouncedSearch
                  ? "No symptoms match your filter."
                  : "Add your first symptom using the form."
              }
            />
          ) : (
            <TableContainer>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Added</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {symptoms.map((symptom) => (
                    <TableRow key={symptom.symptom_id}>
                      <TableCell className="font-medium text-slate-900">
                        {getSymptomName(symptom)}
                      </TableCell>
                      <TableCell>
                        {symptom.category ? (
                          <Badge variant="info">{symptom.category}</Badge>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </TableCell>
                      <TableCell className="max-w-[220px] truncate text-slate-500">
                        {symptom.description || "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-slate-500">
                        {formatDate(symptom.created_at)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${getSymptomName(symptom)}`}
                            onClick={() => openEdit(symptom)}
                          >
                            <Edit3 className="h-4 w-4 text-slate-500" />
                          </Button>
                          <RoleGuard allowedRoles={["Admin"]}>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Delete ${getSymptomName(symptom)}`}
                              disabled={deleteSymptomMutation.isPending}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Delete symptom "${getSymptomName(symptom)}"?`
                                  )
                                ) {
                                  deleteSymptomMutation.mutate(symptom.symptom_id);
                                }
                              }}
                            >
                              <Trash2 className="h-4 w-4 text-rose-500" />
                            </Button>
                          </RoleGuard>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Card>
      </div>

      {/* Edit Symptom Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Symptom"
        description="Update symptom name, category, or clinical description."
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateSymptomMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Symptom Name"
            required
            value={editForm.name}
            onChange={(e) =>
              setEditForm((prev) => ({ ...prev, name: e.target.value }))
            }
          />
          <Input
            label="Category (Optional)"
            value={editForm.category}
            onChange={(e) =>
              setEditForm((prev) => ({ ...prev, category: e.target.value }))
            }
          />
          <Textarea
            label="Description (Optional)"
            rows={3}
            value={editForm.description}
            onChange={(e) =>
              setEditForm((prev) => ({ ...prev, description: e.target.value }))
            }
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={updateSymptomMutation.isPending}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
