"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { AuthLoginPayload, User, UserRole } from "@/lib/types";
import { hasRole } from "@/lib/auth";

interface AuthContextValue {
  user: User | null;
  role: UserRole | undefined;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: AuthLoginPayload) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasAnyRole: (roles: UserRole[]) => boolean;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

async function fetchCurrentUser(): Promise<User | null> {
  try {
    const res = await api.get<User>("/api/auth/me");
    return res.data ?? null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const router = useRouter();
  const queryClient = useQueryClient();

  const refreshUser = React.useCallback(async () => {
    try {
      setUser(await fetchCurrentUser());
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;

    void fetchCurrentUser().then((nextUser) => {
      if (cancelled) return;
      setUser(nextUser);
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      queryClient.clear();
      router.replace("/login");
    };

    window.addEventListener("hcrm:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("hcrm:unauthorized", handleUnauthorized);
    };
  }, [queryClient, router]);

  const login = React.useCallback(
    async (payload: AuthLoginPayload): Promise<User> => {
      const res = await api.post<{ user: User }>("/api/auth/login", payload);
      const loggedInUser = res.data.user;
      setUser(loggedInUser);
      queryClient.clear();
      return loggedInUser;
    },
    [queryClient]
  );

  const logout = React.useCallback(async () => {
    try {
      await api.post("/api/auth/logout");
    } finally {
      setUser(null);
      queryClient.clear();
      router.replace("/login");
    }
  }, [queryClient, router]);

  const hasAnyRole = React.useCallback(
    (roles: UserRole[]) => hasRole(user?.role, roles),
    [user?.role]
  );

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      role: user?.role,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      logout,
      refreshUser,
      hasAnyRole,
    }),
    [user, isLoading, login, logout, refreshUser, hasAnyRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
