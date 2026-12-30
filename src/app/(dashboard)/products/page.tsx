"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Edit3,
  Package,
  Pill,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type {
  CreateProductPayload,
  Product,
  UpdateProductPayload,
} from "@/lib/types";
import { useDebounce } from "@/hooks/use-debounce";
import { useResetPageOnChange } from "@/hooks/use-reset-page-on-change";
import { RoleGuard } from "@/components/layout/role-guard";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Pagination } from "@/components/ui/pagination";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatDate, toInputDate } from "@/lib/utils";

type StockEditMode = "exact" | "adjust";

interface ProductFormState {
  product_name: string;
  generic_name: string;
  category: string;
  unit_price: string;
  stock_quantity: string;
  stock_adjustment: string;
  reorder_level: string;
  expiry_date: string;
  is_common: boolean;
}

const EMPTY_FORM: ProductFormState = {
  product_name: "",
  generic_name: "",
  category: "",
  unit_price: "",
  stock_quantity: "0",
  stock_adjustment: "",
  reorder_level: "10",
  expiry_date: "",
  is_common: true,
};

const PAGE_LIMIT = 50;

function getProductId(product: Product): number | string {
  return product.product_id ?? product.id ?? "";
}

function getProductName(product: Product): string {
  return product.product_name ?? product.name ?? "Unnamed Medicine";
}

export default function ProductsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [commonOnly, setCommonOnly] = React.useState(false);
  const [lowStockOnly, setLowStockOnly] = React.useState(false);
  const [categoryInput, setCategoryInput] = React.useState("");
  const [searchInput, setSearchInput] = React.useState("");
  const [page, setPage] = React.useState(1);

  const debouncedSearch = useDebounce(searchInput.trim(), 300);
  const debouncedCategory = useDebounce(categoryInput.trim(), 300);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<Product | null>(null);
  const [stockMode, setStockMode] = React.useState<StockEditMode>("exact");
  const [form, setForm] = React.useState<ProductFormState>(EMPTY_FORM);

  useResetPageOnChange(
    [debouncedSearch, debouncedCategory, commonOnly, lowStockOnly],
    setPage
  );

  const productsQuery = useQuery({
    queryKey: [
      "products",
      {
        search: debouncedSearch,
        category: debouncedCategory,
        is_common: commonOnly,
        low_stock: lowStockOnly,
        page,
        limit: PAGE_LIMIT,
      },
    ],
    queryFn: () =>
      api.get<Product[]>("/products", {
        search: debouncedSearch || undefined,
        category: debouncedCategory || undefined,
        is_common: commonOnly ? true : undefined,
        low_stock: lowStockOnly ? true : undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    placeholderData: (prev) => prev,
  });

  const products = productsQuery.data?.data ?? [];
  const meta = productsQuery.data?.meta;
  const totalPages = meta?.total_pages ?? meta?.totalPages ?? 1;
  const total = meta?.total;

  const openCreateModal = () => {
    setEditingProduct(null);
    setStockMode("exact");
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setStockMode("exact");
    setForm({
      product_name: getProductName(product),
      generic_name: product.generic_name || "",
      category: product.category || "",
      unit_price: String(product.unit_price ?? ""),
      stock_quantity: String(product.stock_quantity ?? 0),
      stock_adjustment: "",
      reorder_level: String(product.reorder_level ?? 10),
      expiry_date: toInputDate(product.expiry_date),
      is_common: Boolean(product.is_common),
    });
    setModalOpen(true);
  };

  const createMutation = useMutation({
    mutationFn: (payload: CreateProductPayload) =>
      api.post<Product>("/products", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Medicine added to inventory.");
      setModalOpen(false);
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to create medicine."
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string | number;
      payload: UpdateProductPayload;
    }) => api.patch<Product>(`/products/${id}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Medicine details & stock updated.");
      setModalOpen(false);
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to update medicine."
      );
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const productName = form.product_name.trim();
    const category = form.category.trim();

    if (!productName || !category) {
      toast.warning("Product name and category are required.");
      return;
    }

    const unitPrice = Number(form.unit_price);
    const reorderLevel = Number(form.reorder_level);

    if (Number.isNaN(unitPrice) || unitPrice < 0) {
      toast.warning("Please enter a valid non-negative unit price.");
      return;
    }

    if (editingProduct) {
      const basePayload: UpdateProductPayload = {
        product_name: productName,
        generic_name: form.generic_name.trim() || undefined,
        category,
        unit_price: unitPrice,
        reorder_level: reorderLevel,
        expiry_date: form.expiry_date || undefined,
        is_common: form.is_common,
      };

      if (stockMode === "adjust") {
        const delta = Number(form.stock_adjustment);
        if (form.stock_adjustment.trim() === "" || Number.isNaN(delta)) {
          toast.warning("Enter a stock adjustment delta (e.g. +50 or -10).");
          return;
        }
        basePayload.stock_adjustment = delta;
      } else {
        const exactQty = Number(form.stock_quantity);
        if (Number.isNaN(exactQty) || exactQty < 0) {
          toast.warning("Enter a valid non-negative stock quantity.");
          return;
        }
        basePayload.stock_quantity = exactQty;
      }

      updateMutation.mutate({
        id: getProductId(editingProduct),
        payload: basePayload,
      });
    } else {
      const stockQty = Number(form.stock_quantity);
      if (Number.isNaN(stockQty) || stockQty < 0) {
        toast.warning("Enter a valid non-negative stock quantity.");
        return;
      }

      createMutation.mutate({
        product_name: productName,
        generic_name: form.generic_name.trim() || undefined,
        category,
        unit_price: unitPrice,
        stock_quantity: stockQty,
        reorder_level: reorderLevel,
        expiry_date: form.expiry_date || undefined,
        is_common: form.is_common,
      });
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Medicines & Inventory
          </h2>
          <p className="text-sm text-slate-500">
            Track pharmacy stock quantities, reorder levels, pricing, and expiry
            dates.
          </p>
        </div>

        <RoleGuard allowedRoles={["Admin"]}>
          <Button variant="primary" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Medicine
          </Button>
        </RoleGuard>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center flex-1">
              <div className="w-full max-w-sm">
                <Input
                  placeholder="Search name, generic name, or category..."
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

              <div className="w-full sm:w-52">
                <Input
                  placeholder="Filter by category..."
                  value={categoryInput}
                  onChange={(e) => setCategoryInput(e.target.value)}
                  rightElement={
                    categoryInput ? (
                      <button
                        type="button"
                        onClick={() => setCategoryInput("")}
                        aria-label="Clear category filter"
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    ) : null
                  }
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCommonOnly((v) => !v)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer ${
                  commonOnly
                    ? "border-teal-300 bg-teal-50 text-teal-800 shadow-sm"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Common Only
              </button>

              <button
                type="button"
                onClick={() => setLowStockOnly((v) => !v)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer ${
                  lowStockOnly
                    ? "border-amber-300 bg-amber-50 text-amber-800 shadow-sm"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Low Stock Only
              </button>

              {typeof total === "number" && (
                <span className="ml-1 text-xs font-medium text-slate-500 whitespace-nowrap">
                  {total} {total === 1 ? "item" : "items"}
                </span>
              )}
            </div>
          </div>
        </CardContent>

        {productsQuery.isLoading ? (
          <TableSkeleton rows={6} columns={7} />
        ) : productsQuery.isError ? (
          <EmptyState
            icon={<Package className="h-5 w-5 text-rose-500" />}
            title="Failed to load medicines inventory"
            description="Verify the backend API is running and accessible."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => productsQuery.refetch()}
              >
                Retry
              </Button>
            }
          />
        ) : products.length === 0 ? (
          <EmptyState
            icon={<Pill className="h-5 w-5" />}
            title="No medicines match the current filters"
            description="Try adjusting your search, category, or toggle filters."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setCommonOnly(false);
                  setLowStockOnly(false);
                  setCategoryInput("");
                  setSearchInput("");
                }}
              >
                Reset Filters
              </Button>
            }
          />
        ) : (
          <>
            <TableContainer>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Unit Price</TableHead>
                    <TableHead>Stock / Reorder</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Expiry Date</TableHead>
                    <RoleGuard allowedRoles={["Admin"]}>
                      <TableHead className="text-right">Action</TableHead>
                    </RoleGuard>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((product) => {
                    const stock = Number(product.stock_quantity);
                    const reorder = Number(product.reorder_level);
                    const isOut = stock === 0;
                    const isLow =
                      product.is_low_stock === true || (!isOut && stock <= reorder);

                    return (
                      <TableRow
                        key={getProductId(product)}
                        className={
                          isOut
                            ? "bg-rose-50/35 hover:bg-rose-50/60"
                            : isLow
                              ? "bg-amber-50/30 hover:bg-amber-50/55"
                              : undefined
                        }
                      >
                        <TableCell>
                          <p className="font-semibold text-slate-900">
                            {getProductName(product)}
                          </p>
                          {product.generic_name && (
                            <p className="text-xs text-slate-500">
                              {product.generic_name}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="text-slate-700">
                          {product.category}
                        </TableCell>
                        <TableCell className="font-medium text-slate-900 whitespace-nowrap">
                          {formatCurrency(product.unit_price)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              isOut
                                ? "text-rose-700"
                                : isLow
                                  ? "text-amber-700"
                                  : "text-slate-900"
                            }`}
                          >
                            {stock}
                          </span>
                          <span className="text-slate-400"> / {reorder}</span>
                        </TableCell>
                        <TableCell>
                          {isOut ? (
                            <Badge variant="danger" dot>
                              Out of Stock
                            </Badge>
                          ) : isLow ? (
                            <Badge variant="warning" dot>
                              Low Stock
                            </Badge>
                          ) : (
                            <Badge variant="success" dot>
                              In Stock
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {product.is_common ? (
                            <Badge variant="teal">Common</Badge>
                          ) : (
                            <Badge variant="neutral">Standard</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-slate-500 whitespace-nowrap">
                          {product.expiry_date
                            ? formatDate(product.expiry_date)
                            : "—"}
                        </TableCell>
                        <RoleGuard allowedRoles={["Admin"]}>
                          <TableCell className="text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditModal(product)}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit / Adjust
                            </Button>
                          </TableCell>
                        </RoleGuard>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>

            <Pagination
              page={meta?.page ?? page}
              totalPages={totalPages}
              total={total}
              limit={meta?.limit ?? PAGE_LIMIT}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      {/* Admin Create / Edit / Adjust Stock Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProduct ? "Edit / Adjust Medicine Stock" : "Add New Medicine"}
        description={
          editingProduct
            ? `Update details or adjust stock for ${getProductName(editingProduct)} (current: ${editingProduct.stock_quantity} units).`
            : "Add a new medicine to the pharmacy catalog."
        }
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Product Name"
              placeholder="e.g. Paracetamol 500mg"
              required
              value={form.product_name}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, product_name: e.target.value }))
              }
            />
            <Input
              label="Generic Name"
              placeholder="e.g. Acetaminophen"
              value={form.generic_name}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, generic_name: e.target.value }))
              }
            />
            <Input
              label="Category"
              placeholder="e.g. Analgesic / Antipyretic"
              required
              value={form.category}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, category: e.target.value }))
              }
            />
            <Input
              label="Unit Price ($)"
              type="number"
              step="0.01"
              min="0"
              required
              value={form.unit_price}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, unit_price: e.target.value }))
              }
            />
            <Input
              label="Reorder Level"
              type="number"
              min="0"
              required
              value={form.reorder_level}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, reorder_level: e.target.value }))
              }
            />
            <Input
              label="Expiry Date"
              type="date"
              value={form.expiry_date}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, expiry_date: e.target.value }))
              }
            />
          </div>

          {/* Stock update section: mutually exclusive mode on edit */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            {editingProduct ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Stock Update Mode
                  </p>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => setStockMode("exact")}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        stockMode === "exact"
                          ? "bg-sky-600 text-white"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      Set Exact Quantity
                    </button>
                    <button
                      type="button"
                      onClick={() => setStockMode("adjust")}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        stockMode === "adjust"
                          ? "bg-sky-600 text-white"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      Adjust by Delta (+/-)
                    </button>
                  </div>
                </div>

                {stockMode === "exact" ? (
                  <Input
                    label="New Stock Quantity"
                    type="number"
                    min="0"
                    required
                    hint={`Replaces current stock (${editingProduct.stock_quantity} units).`}
                    value={form.stock_quantity}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        stock_quantity: e.target.value,
                      }))
                    }
                  />
                ) : (
                  <Input
                    label="Stock Adjustment Delta"
                    type="number"
                    placeholder="e.g. 50 or -10"
                    required
                    hint={`Adds/subtracts from current stock (${editingProduct.stock_quantity} units).`}
                    value={form.stock_adjustment}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        stock_adjustment: e.target.value,
                      }))
                    }
                  />
                )}
              </>
            ) : (
              <Input
                label="Initial Stock Quantity"
                type="number"
                min="0"
                required
                value={form.stock_quantity}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    stock_quantity: e.target.value,
                  }))
                }
              />
            )}
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              checked={form.is_common}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, is_common: e.target.checked }))
              }
            />
            Common Medicine (Pre-stored &amp; monitored for low-stock alerts)
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSaving}>
              {editingProduct ? "Save Changes" : "Add Medicine"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
