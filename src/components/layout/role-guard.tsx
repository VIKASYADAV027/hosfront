"use client";

import * as React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import type { UserRole } from "@/lib/types";
import { Button } from "@/components/ui/button";

export interface RoleGuardProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
  showUnauthorizedCard?: boolean;
}

export function RoleGuard({
  allowedRoles,
  children,
  fallback = null,
  showUnauthorizedCard = false,
}: RoleGuardProps) {
  const { role, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  if (!role || !allowedRoles.includes(role)) {
    if (showUnauthorizedCard) {
      return (
        <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">Access Denied</h2>
          <p className="mt-2 text-sm text-slate-500">
            You do not have the required permissions ({allowedRoles.join(" / ")}) to view
            this section.
          </p>
          <div className="mt-6">
            <Link href="/dashboard">
              <Button variant="primary">Back to Dashboard</Button>
            </Link>
          </div>
        </div>
      );
    }
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
