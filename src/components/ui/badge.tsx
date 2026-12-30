import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "neutral"
  | "info"
  | "success"
  | "warning"
  | "danger"
  | "purple"
  | "teal";

const variantStyles: Record<BadgeVariant, string> = {
  neutral: "bg-slate-100 text-slate-700 ring-slate-200/80",
  info: "bg-sky-50 text-sky-700 ring-sky-200/80",
  success: "bg-emerald-50 text-emerald-700 ring-emerald-200/80",
  warning: "bg-amber-50 text-amber-800 ring-amber-200/80",
  danger: "bg-rose-50 text-rose-700 ring-rose-200/80",
  purple: "bg-indigo-50 text-indigo-700 ring-indigo-200/80",
  teal: "bg-teal-50 text-teal-700 ring-teal-200/80",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
}

export function Badge({
  className,
  variant = "neutral",
  dot = false,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap",
        variantStyles[variant],
        className
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            variant === "success" && "bg-emerald-500",
            variant === "warning" && "bg-amber-500",
            variant === "danger" && "bg-rose-500",
            variant === "info" && "bg-sky-500",
            variant === "teal" && "bg-teal-500",
            variant === "purple" && "bg-indigo-500",
            variant === "neutral" && "bg-slate-400"
          )}
        />
      )}
      {children}
    </span>
  );
}

export function statusToBadgeVariant(status?: string): BadgeVariant {
  switch (status) {
    case "Active":
      return "info";
    case "Recovered":
      return "success";
    case "Under Observation":
      return "warning";
    case "Severe":
      return "danger";
    case "Moderate":
      return "warning";
    case "Mild":
      return "teal";
    case "Admin":
      return "purple";
    case "Staff":
      return "info";
    default:
      return "neutral";
  }
}
