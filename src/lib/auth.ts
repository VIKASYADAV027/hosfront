import type { UserRole } from "./types";

export const AUTH_COOKIE_NAME = "hcrm_token";

export function getBackendApiUrl(): string {
  const raw =
    process.env.API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:5000/api/v1";
  return raw.replace(/\/+$/, "");
}

export function hasRole(userRole: UserRole | undefined, allowedRoles: UserRole[]): boolean {
  if (!userRole) return false;
  return allowedRoles.includes(userRole);
}

export function isAdmin(role?: UserRole): boolean {
  return role === "Admin";
}

export function isStaff(role?: UserRole): boolean {
  return role === "Staff";
}

export function formatRoleLabel(role?: UserRole): string {
  if (role === "Admin") return "Doctor (Admin)";
  if (role === "Staff") return "Staff";
  return "";
}

interface JwtPayloadSubset {
  role?: UserRole;
  exp?: number;
  sub?: string | number;
  id?: string | number;
}

/**
 * Decodes JWT payload without signature verification (used only for fast edge
 * route-hint redirects; actual authorization is always enforced by the backend).
 */
export function decodeJwtPayload(token: string): JwtPayloadSubset | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const json = atob(padded);
    return JSON.parse(json) as JwtPayloadSubset;
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== "number") return false;
  return payload.exp * 1000 < Date.now();
}
