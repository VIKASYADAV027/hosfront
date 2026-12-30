"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { LogOut, Menu } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { Badge, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRoleLabel } from "@/lib/auth";
import { getInitials } from "@/lib/utils";

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/patients": "Patients",
  "/patients/new": "Add New Patient",
  "/relatives": "Relatives & Shared Contacts",
  "/diagnoses": "Diagnoses",
  "/diagnoses/new": "New Diagnosis",
  "/symptoms": "Symptoms Master List",
  "/products": "Medicines & Inventory",
  "/users": "User Management",
};

function getPageTitle(pathname: string): string {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  if (/^\/patients\/[^/]+$/.test(pathname)) return "Patient Profile";
  return "MedCore HMS";
}

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [signingOut, setSigningOut] = React.useState(false);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-white/80 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-base font-semibold text-slate-900 sm:text-lg">
            {getPageTitle(pathname)}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-3 sm:gap-4">
        {user && (
          <div className="flex items-center gap-2.5">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-slate-900 leading-tight">
                {user.full_name}
              </p>
              <div className="mt-0.5 flex items-center justify-end gap-1.5">
                <Badge variant={statusToBadgeVariant(user.role)} className="px-2 py-0 text-[11px]">
                  {formatRoleLabel(user.role)}
                </Badge>
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-100 text-xs font-bold text-sky-700 ring-1 ring-sky-200">
              {getInitials(user.full_name)}
            </div>
          </div>
        )}

        <div className="h-6 w-px bg-slate-200 hidden sm:block" />

        <Button
          variant="outline"
          size="sm"
          onClick={handleLogout}
          isLoading={signingOut}
          aria-label="Log out"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Logout</span>
        </Button>
      </div>
    </header>
  );
}
