"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3 } from "lucide-react";
import type { DiagnosesTodayChartItem } from "@/lib/types";
import { EmptyState } from "@/components/ui/empty-state";

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ value: number; payload: DiagnosesTodayChartItem }>;
}

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-slate-900">{item.diagnosis_title}</p>
      <p className="mt-1 text-slate-600">
        Cases today:{" "}
        <span className="font-semibold text-sky-700">{item.count}</span>
      </p>
    </div>
  );
}

export function DiagnosesTodayChart({
  data,
}: {
  data: DiagnosesTodayChartItem[];
}) {
  const normalized = React.useMemo(
    () =>
      data.map((item) => ({
        ...item,
        count: Number(item.count || 0),
        shortLabel:
          item.diagnosis_title.length > 16
            ? `${item.diagnosis_title.slice(0, 15)}…`
            : item.diagnosis_title,
      })),
    [data]
  );

  if (normalized.length === 0) {
    return (
      <EmptyState
        icon={<BarChart3 className="h-5 w-5" />}
        title="No diagnoses recorded today"
        description="Today's breakdown by diagnosis title will display here."
      />
    );
  }

  return (
    <div className="h-[290px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={normalized}
          margin={{ top: 10, right: 16, left: -12, bottom: 20 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="shortLabel"
            tick={{ fontSize: 11, fill: "#64748b" }}
            axisLine={{ stroke: "#e2e8f0" }}
            tickLine={false}
            interval={0}
            angle={normalized.length > 4 ? -20 : 0}
            textAnchor={normalized.length > 4 ? "end" : "middle"}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "#64748b" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f1f5f9" }} />
          <Bar
            dataKey="count"
            name="Cases Today"
            fill="#0284c7"
            radius={[6, 6, 0, 0]}
            maxBarSize={48}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
