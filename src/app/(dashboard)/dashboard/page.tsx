"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  ClipboardPlus,
  HeartPulse,
  Package,
  Pill,
  Plus,
  RefreshCw,
  UserX,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/auth-context";
import { RoleGuard } from "@/components/layout/role-guard";
import type {
  DashboardSummary,
  DiagnosesTodayChartItem,
  DiagnosisStatusChartItem,
  MostUsedProductChartItem,
  Product,
} from "@/lib/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CardSkeleton,
  ChartSkeleton,
  TableSkeleton,
} from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { DiagnosisStatusPieChart } from "@/components/charts/diagnosis-status-pie-chart";
import { DiagnosesTodayChart } from "@/components/charts/diagnoses-today-chart";
import { MostUsedProductsChart } from "@/components/charts/most-used-products-chart";
import { formatDate, formatNumber } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

interface KpiCardProps {
  title: string;
  value: number | string;
  subtitle: string;
  icon: React.ReactNode;
  accentClass: string;
  href?: string;
}

function KpiCard({
  title,
  value,
  subtitle,
  icon,
  accentClass,
  href,
}: KpiCardProps) {
  const inner = (
    <Card className="h-full transition-shadow hover:shadow-md">
      <CardContent className="flex flex-col justify-between gap-3 p-5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {title}
          </p>
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accentClass}`}
          >
            {icon}
          </div>
        </div>
        <div>
          <p className="text-2xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
          <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
        </div>
      </CardContent>
    </Card>
  );

  if (href) {
    return (
      <Link href={href} className="block h-full">
        {inner}
      </Link>
    );
  }
  return inner;
}

export default function DashboardPage() {
  const toast = useToast();
  const { role } = useAuth();
  const isAdminUser = role === "Admin";

  const summaryQuery = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: () => api.get<DashboardSummary>("/dashboard/summary"),
  });

  const statusChartQuery = useQuery({
    queryKey: ["dashboard", "diagnosis-status"],
    queryFn: () =>
      api.get<DiagnosisStatusChartItem[]>("/dashboard/charts/diagnosis-status"),
  });

  const todayChartQuery = useQuery({
    queryKey: ["dashboard", "diagnoses-today"],
    queryFn: () =>
      api.get<DiagnosesTodayChartItem[]>("/dashboard/charts/diagnoses-today"),
  });

  const mostUsedQuery = useQuery({
    queryKey: ["dashboard", "most-used-products", 10],
    queryFn: () =>
      api.get<MostUsedProductChartItem[]>("/dashboard/charts/most-used-products", {
        limit: 10,
      }),
  });

  const lowStockQuery = useQuery({
    queryKey: ["dashboard", "low-stock"],
    queryFn: () => api.get<Product[]>("/dashboard/alerts/low-stock"),
  });

  const isRefreshing =
    summaryQuery.isFetching ||
    statusChartQuery.isFetching ||
    todayChartQuery.isFetching ||
    mostUsedQuery.isFetching ||
    lowStockQuery.isFetching;

  const handleRefresh = async () => {
    try {
      await Promise.all([
        summaryQuery.refetch(),
        statusChartQuery.refetch(),
        todayChartQuery.refetch(),
        mostUsedQuery.refetch(),
        lowStockQuery.refetch(),
      ]);
      toast.success("Dashboard metrics refreshed.");
    } catch {
      toast.error("Failed to refresh dashboard data.");
    }
  };

  const summary = summaryQuery.data?.data;
  const lowStockItems = lowStockQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      {/* Header action strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Clinical Overview
          </h2>
          <p className="text-sm text-slate-500">
            Monitor patient records, diagnosis volume, and medicine stock health.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            isLoading={isRefreshing}
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
          <Link href="/patients/new">
            <Button variant="outline" size="sm">
              <Plus className="h-4 w-4" />
              Add Patient
            </Button>
          </Link>
          <Link href="/diagnoses/new">
            <Button variant="primary" size="sm">
              <ClipboardPlus className="h-4 w-4" />
              New Diagnosis
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Summary Cards */}
      {summaryQuery.isLoading ? (
        <div
          className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 ${
            isAdminUser ? "xl:grid-cols-6" : "xl:grid-cols-5"
          }`}
        >
          {Array.from({ length: isAdminUser ? 6 : 5 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : summaryQuery.isError ? (
        <Card className="border-rose-200 bg-rose-50/50">
          <CardContent className="flex items-center justify-between gap-4 py-4">
            <div className="flex items-center gap-3 text-sm text-rose-700">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <span>
                Unable to load summary KPIs. Verify the backend API is running and
                accessible.
              </span>
            </div>
            <Button variant="outline" size="sm" onClick={() => summaryQuery.refetch()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div
          className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 ${
            isAdminUser ? "xl:grid-cols-6" : "xl:grid-cols-5"
          }`}
        >
          <KpiCard
            title="Total Patients"
            value={formatNumber(summary?.total_patients)}
            subtitle="Registered patient profiles"
            icon={<HeartPulse className="h-5 w-5" />}
            accentClass="bg-sky-50 text-sky-600"
            href="/patients"
          />
          <RoleGuard allowedRoles={["Admin"]}>
            <KpiCard
              title="Unassigned Patients"
              value={formatNumber(summary?.unassigned_patients ?? 0)}
              subtitle="Awaiting staff assignment"
              icon={<UserX className="h-5 w-5" />}
              accentClass={
                (summary?.unassigned_patients ?? 0) > 0
                  ? "bg-amber-50 text-amber-600"
                  : "bg-emerald-50 text-emerald-600"
              }
              href="/patients?unassigned=true"
            />
          </RoleGuard>
          <KpiCard
            title="Total Diagnoses"
            value={formatNumber(summary?.total_diagnoses)}
            subtitle="All-time clinical records"
            icon={<ClipboardCheck className="h-5 w-5" />}
            accentClass="bg-teal-50 text-teal-600"
            href="/diagnoses"
          />
          <KpiCard
            title="Diagnoses Today"
            value={formatNumber(summary?.diagnoses_today)}
            subtitle="Recorded since midnight"
            icon={<ClipboardPlus className="h-5 w-5" />}
            accentClass="bg-indigo-50 text-indigo-600"
            href="/diagnoses"
          />
          <KpiCard
            title="Low Stock Alerts"
            value={formatNumber(summary?.low_stock_count)}
            subtitle="At or below reorder level"
            icon={<AlertTriangle className="h-5 w-5" />}
            accentClass={
              (summary?.low_stock_count ?? 0) > 0
                ? "bg-rose-50 text-rose-600"
                : "bg-emerald-50 text-emerald-600"
            }
            href="/products"
          />
          <KpiCard
            title="Total Products"
            value={formatNumber(summary?.total_products)}
            subtitle="Catalogued medicines"
            icon={<Package className="h-5 w-5" />}
            accentClass="bg-slate-100 text-slate-600"
            href="/products"
          />
        </div>
      )}

      {/* Charts row 1: Pie Chart + Bar Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Diagnosis Status Distribution</CardTitle>
              <CardDescription>
                Active, Recovered, and Under Observation breakdown
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {statusChartQuery.isLoading ? (
              <ChartSkeleton height={290} />
            ) : statusChartQuery.isError ? (
              <EmptyState
                icon={<AlertTriangle className="h-5 w-5 text-rose-500" />}
                title="Failed to load status chart"
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => statusChartQuery.refetch()}
                  >
                    Retry
                  </Button>
                }
              />
            ) : (
              <DiagnosisStatusPieChart data={statusChartQuery.data?.data ?? []} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Diagnoses Today</CardTitle>
              <CardDescription>
                Breakdown of today&apos;s cases by diagnosis title
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {todayChartQuery.isLoading ? (
              <ChartSkeleton height={290} />
            ) : todayChartQuery.isError ? (
              <EmptyState
                icon={<AlertTriangle className="h-5 w-5 text-rose-500" />}
                title="Failed to load today's diagnoses"
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => todayChartQuery.refetch()}
                  >
                    Retry
                  </Button>
                }
              />
            ) : (
              <DiagnosesTodayChart data={todayChartQuery.data?.data ?? []} />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Horizontal Bar Chart: Most Used Products */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Top Prescribed Medicines vs. Current Stock</CardTitle>
            <CardDescription>
              Top 10 most used medicines comparing total units dispensed against
              available stock
            </CardDescription>
          </div>
          <Link href="/products">
            <Button variant="ghost" size="sm">
              View Catalog
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {mostUsedQuery.isLoading ? (
            <ChartSkeleton height={300} />
          ) : mostUsedQuery.isError ? (
            <EmptyState
              icon={<AlertTriangle className="h-5 w-5 text-rose-500" />}
              title="Failed to load medicine usage chart"
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => mostUsedQuery.refetch()}
                >
                  Retry
                </Button>
              }
            />
          ) : (
            <MostUsedProductsChart data={mostUsedQuery.data?.data ?? []} />
          )}
        </CardContent>
      </Card>

      {/* Low Stock Alert Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div>
              <CardTitle>Low-Stock Medicine Alerts</CardTitle>
              <CardDescription>
                Common pre-stored medicines where current stock is at or below the
                reorder level
              </CardDescription>
            </div>
          </div>
          <Link href="/products">
            <Button variant="outline" size="sm">
              Manage Stock
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </CardHeader>

        {lowStockQuery.isLoading ? (
          <TableSkeleton rows={4} columns={5} />
        ) : lowStockQuery.isError ? (
          <EmptyState
            icon={<AlertTriangle className="h-5 w-5 text-rose-500" />}
            title="Could not load low-stock alerts"
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => lowStockQuery.refetch()}
              >
                Retry
              </Button>
            }
          />
        ) : lowStockItems.length === 0 ? (
          <EmptyState
            icon={<Pill className="h-5 w-5 text-emerald-500" />}
            title="All common medicines are adequately stocked"
            description="No items are currently at or below their reorder level."
          />
        ) : (
          <TableContainer>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Medicine</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Stock Qty</TableHead>
                  <TableHead>Reorder Level</TableHead>
                  <TableHead>Deficit</TableHead>
                  <TableHead>Expiry Date</TableHead>
                  <TableHead>Alert Level</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lowStockItems.map((item) => {
                  const isOut =
                    item.alert_level === "OUT_OF_STOCK" ||
                    Number(item.stock_quantity) <= 0;
                  const isCritical = item.alert_level === "CRITICAL";
                  const deficit =
                    item.deficit ??
                    Math.max(
                      0,
                      Number(item.reorder_level) - Number(item.stock_quantity)
                    );
                  const alertLabel = item.alert_level
                    ? item.alert_level.replace(/_/g, " ")
                    : isOut
                      ? "OUT OF STOCK"
                      : "LOW";

                  return (
                    <TableRow
                      key={item.product_id ?? item.id}
                      className={
                        isOut
                          ? "bg-rose-50/40 hover:bg-rose-50/70"
                          : item.is_common
                            ? "bg-amber-50/35 hover:bg-amber-50/60"
                            : undefined
                      }
                    >
                      <TableCell className="font-medium text-slate-900">
                        <div className="flex items-center gap-2">
                          <span>{item.product_name ?? item.name}</span>
                          {item.is_common && (
                            <Badge variant="teal" className="text-[10px] px-1.5 py-0">
                              Common
                            </Badge>
                          )}
                        </div>
                        {item.sku && (
                          <p className="text-xs font-normal text-slate-400">
                            SKU: {item.sku}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>{item.category}</TableCell>
                      <TableCell>
                        <span
                          className={`font-semibold ${
                            isOut ? "text-rose-700" : "text-amber-700"
                          }`}
                        >
                          {item.stock_quantity}
                        </span>
                      </TableCell>
                      <TableCell>{item.reorder_level}</TableCell>
                      <TableCell>
                        <span className="font-medium text-rose-600">
                          {deficit > 0 ? `-${deficit}` : "0"}
                        </span>
                      </TableCell>
                      <TableCell>{formatDate(item.expiry_date)}</TableCell>
                      <TableCell>
                        <Badge
                          variant={isOut || isCritical ? "danger" : "warning"}
                          dot
                        >
                          {alertLabel}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>
    </div>
  );
}
