"use client";

import * as React from "react";
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { DiagnosisStatusChartItem } from "@/lib/types";
import { EmptyState } from "@/components/ui/empty-state";
import { PieChart as PieChartIcon } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  Active: "#0284c7",
  Recovered: "#0d9488",
  "Under Observation": "#f59e0b",
};

const FALLBACK_COLORS = ["#6366f1", "#64748b", "#ec4899"];

interface ChartDatum {
  name: string;
  value: number;
  percentage: number;
  color: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartDatum }>;
}

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <div className="flex items-center gap-2 font-semibold text-slate-900">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: item.color }}
        />
        {item.name}
      </div>
      <p className="mt-1 text-slate-600">
        Count: <span className="font-semibold text-slate-900">{item.value}</span>
      </p>
      <p className="text-slate-600">
        Share:{" "}
        <span className="font-semibold text-slate-900">
          {item.percentage.toFixed(1)}%
        </span>
      </p>
    </div>
  );
}

export function DiagnosisStatusPieChart({
  data,
}: {
  data: DiagnosisStatusChartItem[];
}) {
  const chartData = React.useMemo<ChartDatum[]>(() => {
    const total = data.reduce((sum, item) => sum + Number(item.count || 0), 0);
    return data
      .filter((item) => Number(item.count || 0) > 0)
      .map((item, idx) => {
        const value = Number(item.count || 0);
        const pct =
          typeof item.percentage === "number"
            ? item.percentage
            : total > 0
              ? (value / total) * 100
              : 0;
        return {
          name: item.status,
          value,
          percentage: pct,
          color:
            STATUS_COLORS[item.status] ||
            FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
        };
      });
  }, [data]);

  if (chartData.length === 0) {
    return (
      <EmptyState
        icon={<PieChartIcon className="h-5 w-5" />}
        title="No diagnosis data yet"
        description="Status distribution will appear once diagnoses are recorded."
      />
    );
  }

  return (
    <div className="h-[290px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={chartData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="46%"
            innerRadius={62}
            outerRadius={95}
            paddingAngle={3}
            strokeWidth={2}
            stroke="#ffffff"
          >
            {chartData.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend
            verticalAlign="bottom"
            iconType="circle"
            formatter={(value) => {
              const found = chartData.find((d) => d.name === value);
              return (
                <span className="text-xs font-medium text-slate-700">
                  {value}{" "}
                  <span className="text-slate-400">
                    ({found ? `${found.value} · ${found.percentage.toFixed(0)}%` : "0"})
                  </span>
                </span>
              );
            }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
