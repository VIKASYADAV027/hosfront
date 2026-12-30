import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, decodeJwtPayload, isTokenExpired } from "@/lib/auth";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/patients",
  "/relatives",
  "/diagnoses",
  "/symptoms",
  "/products",
  "/users",
];

const ADMIN_ONLY_PREFIXES = ["/users"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const hasValidToken = Boolean(token && !isTokenExpired(token));

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (pathname === "/") {
    return NextResponse.redirect(
      new URL(hasValidToken ? "/dashboard" : "/login", request.url)
    );
  }

  if (isProtected && !hasValidToken) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    const response = NextResponse.redirect(loginUrl);
    if (token) {
      response.cookies.delete(AUTH_COOKIE_NAME);
    }
    return response;
  }

  if (pathname === "/login" && hasValidToken) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  const isAdminOnly = ADMIN_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isAdminOnly && token) {
    const payload = decodeJwtPayload(token);
    if (payload?.role && payload.role !== "Admin") {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/dashboard/:path*",
    "/patients/:path*",
    "/relatives/:path*",
    "/diagnoses/:path*",
    "/symptoms/:path*",
    "/products/:path*",
    "/users/:path*",
  ],
};
