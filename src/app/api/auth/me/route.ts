import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, getBackendApiUrl } from "@/lib/auth";
import type { ApiResponse, User } from "@/lib/types";

function normalizeUser(raw: User): User {
  return {
    ...raw,
    user_id: Number(raw.user_id ?? raw.id ?? 0),
    id: raw.id ?? raw.user_id ?? "",
    role: raw.role ?? raw.role_name ?? "Staff",
  };
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    return NextResponse.json(
      { success: false, message: "Not authenticated" },
      { status: 401 }
    );
  }

  try {
    const backendRes = await fetch(`${getBackendApiUrl()}/auth/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const data = (await backendRes.json().catch(() => null)) as
      | ApiResponse<User>
      | null;

    if (!backendRes.ok || !data || data.success === false) {
      const response = NextResponse.json(
        {
          success: false,
          message: data?.message || "Session expired",
        },
        { status: backendRes.status || 401 }
      );
      if (backendRes.status === 401) {
        response.cookies.set(AUTH_COOKIE_NAME, "", {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 0,
        });
      }
      return response;
    }

    return NextResponse.json({
      success: true,
      data: normalizeUser(data.data),
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        message:
          err instanceof Error
            ? `Authentication check failed: ${err.message}`
            : "Authentication check failed.",
      },
      { status: 503 }
    );
  }
}
