import type { ApiResponse, PaginationMeta } from "./types";

export class ApiError extends Error {
  public readonly status: number;
  public readonly errors?: Array<{ field?: string; message: string }>;
  public readonly raw?: unknown;

  constructor(
    message: string,
    status: number,
    errors?: Array<{ field?: string; message: string }>,
    raw?: unknown
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
    this.raw = raw;
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined | null>;
}

export interface ApiResult<T> {
  data: T;
  meta?: PaginationMeta;
  message?: string;
}

function buildQueryString(
  params?: Record<string, string | number | boolean | undefined | null>
): string {
  if (!params) return "";
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

/**
 * Typed fetch wrapper targeting Next.js server-side proxy (`/api/proxy/...`)
 * which attaches the `httpOnly` JWT cookie as a Bearer Authorization header.
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<ApiResult<T>> {
  const { body, params, headers, ...rest } = options;
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const isAuthRoute = cleanEndpoint.startsWith("/api/auth/");
  const url = isAuthRoute
    ? `${cleanEndpoint}${buildQueryString(params)}`
    : `/api/proxy${cleanEndpoint}${buildQueryString(params)}`;

  const requestHeaders = new Headers(headers);
  if (body !== undefined && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: "include",
      cache: "no-store",
    });
  } catch (err) {
    throw new ApiError(
      err instanceof Error
        ? `Network error: ${err.message}`
        : "Unable to reach the server. Please check your connection.",
      0
    );
  }

  let payload: ApiResponse<T> | null = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      payload = (await response.json()) as ApiResponse<T>;
    } catch {
      payload = null;
    }
  }

  if (!response.ok || (payload && payload.success === false)) {
    const fieldMessage =
      payload?.errors && payload.errors.length > 0
        ? payload.errors.map((e) => e.message).join(", ")
        : undefined;
    const message =
      (payload?.message && payload.message !== "Validation failed"
        ? payload.message
        : fieldMessage || payload?.message) ||
      (response.status === 401
        ? "Your session has expired. Please sign in again."
        : response.status === 403
          ? "You do not have permission to perform this action."
          : `Request failed with status ${response.status}`);

    if (
      response.status === 401 &&
      typeof window !== "undefined" &&
      !window.location.pathname.startsWith("/login")
    ) {
      window.dispatchEvent(new CustomEvent("hcrm:unauthorized"));
    }

    throw new ApiError(message, response.status, payload?.errors, payload);
  }

  if (payload && "data" in payload) {
    return {
      data: payload.data,
      meta: payload.meta,
      message: payload.message,
    };
  }

  return {
    data: (payload as unknown as T) ?? (undefined as T),
  };
}

export const api = {
  get: <T>(
    endpoint: string,
    params?: Record<string, string | number | boolean | undefined | null>
  ) => apiRequest<T>(endpoint, { method: "GET", params }),

  post: <T>(endpoint: string, body?: unknown) =>
    apiRequest<T>(endpoint, { method: "POST", body }),

  patch: <T>(endpoint: string, body?: unknown) =>
    apiRequest<T>(endpoint, { method: "PATCH", body }),

  put: <T>(endpoint: string, body?: unknown) =>
    apiRequest<T>(endpoint, { method: "PUT", body }),

  delete: <T>(endpoint: string) =>
    apiRequest<T>(endpoint, { method: "DELETE" }),
};
