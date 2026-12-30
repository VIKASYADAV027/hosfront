"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Pill } from "lucide-react";
import type { MostUsedProductChartItem } from "@/lib/types";
import { EmptyState } from "@/components/ui/empty-state";

interface NormalizedRow {
  label: string;
  fullName: string;
  total_used: number;
  current_stock: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: NormalizedRow }>;
}

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-slate-900">{row.fullName}</p>
      <div className="mt-1.5 space-y-0.5 text-slate-600">
        <p className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-sky-600" />
          Total Used:{" "}
          <span className="font-semibold text-slate-900">{row.total_used}</span>
        </p>
        <p className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-teal-500" />
          Current Stock:{" "}
          <span className="font-semibold text-slate-900">{row.current_stock}</span>
        </p>
      </div>
    </div>
  );
}

export function MostUsedProductsChart({
  data,
}: {
  data: MostUsedProductChartItem[];
}) {
  const normalized = React.useMemo<NormalizedRow[]>(
    () =>
      data.map((item) => {
        const fullName = item.product_name || item.name || "Unknown";
        return {
          fullName,
          label: fullName.length > 18 ? `${fullName.slice(0, 17)}…` : fullName,
          total_used: Number(item.total_used || 0),
          current_stock: Number(item.current_stock || 0),
        };
      }),
    [data]
  );

  if (normalized.length === 0) {
    return (
      <EmptyState
        icon={<Pill className="h-5 w-5" />}
        title="No medicine usage recorded"
        description="Top prescribed medicines vs. stock will appear once diagnoses include prescriptions."
      />
    );
  }

  const dynamicHeight = Math.max(290, normalized.length * 42);

  return (
    <div style={{ height: `${dynamicHeight}px` }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={normalized}
          layout="vertical"
          margin={{ top: 8, right: 24, left: 10, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "#64748b" }}
            axisLine={{ stroke: "#e2e8f0" }}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={130}
            tick={{ fontSize: 11, fill: "#334155" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f1f5f9" }} />
          <Legend
            wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
            iconType="circle"
          />
          <Bar
            dataKey="total_used"
            name="Total Used"
            fill="#0284c7"
            radius={[0, 4, 4, 0]}
            barSize={12}
          />
          <Bar
            dataKey="current_stock"
            name="Current Stock"
            fill="#14b8a6"
            radius={[0, 4, 4, 0]}
            barSize={12}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
