import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, getBackendApiUrl } from "@/lib/auth";
import type { ApiResponse, AuthLoginResponse, User } from "@/lib/types";

function normalizeUser(raw: User): User {
  return {
    ...raw,
    user_id: Number(raw.user_id ?? raw.id ?? 0),
    id: raw.id ?? raw.user_id ?? "",
    role: raw.role ?? raw.role_name ?? "Staff",
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const backendUrl = `${getBackendApiUrl()}/auth/login`;

    const backendRes = await fetch(backendUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const data = (await backendRes.json().catch(() => null)) as
      | ApiResponse<AuthLoginResponse>
      | null;

    if (!backendRes.ok || !data || data.success === false) {
      return NextResponse.json(
        {
          success: false,
          message: data?.message || "Invalid email or password",
          errors: data?.errors,
        },
        { status: backendRes.status || 401 }
      );
    }

    const token = data.data?.token;
    const rawUser = data.data?.user;

    if (!token || !rawUser) {
      return NextResponse.json(
        { success: false, message: "Malformed login response from server." },
        { status: 502 }
      );
    }

    const user = normalizeUser(rawUser);

    const response = NextResponse.json({
      success: true,
      data: { user },
      message: data.message || "Signed in successfully",
    });

    response.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24, // 24 hours
    });

    return response;
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        message:
          err instanceof Error
            ? `Unable to connect to authentication server: ${err.message}`
            : "Unable to connect to authentication server.",
      },
      { status: 503 }
    );
  }
}
