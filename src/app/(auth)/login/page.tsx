"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Activity,
  Lock,
  Mail,
  ShieldCheck,
  Stethoscope,
  Pill,
  AlertCircle,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";

const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Please enter your username or email address."),
  password: z.string().min(1, "Password is required."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();
  const toast = useToast();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "" },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const user = await login(values);
      toast.success(`Welcome back, ${user.full_name}.`, "Signed in");
      const from = searchParams.get("from");
      const target =
        from && from.startsWith("/") && !from.startsWith("//")
          ? from
          : "/dashboard";
      router.replace(target);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Unable to sign in. Please verify your credentials.";
      setServerError(message);
      toast.error(message, "Authentication failed");
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7fa] flex flex-col lg:flex-row">
      {/* Left clinical brand panel */}
      <div className="relative hidden lg:flex lg:w-1/2 xl:w-[48%] flex-col justify-between bg-gradient-to-br from-sky-700 via-sky-800 to-teal-800 p-12 text-white overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-96 w-96 rounded-full bg-teal-400/15 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur ring-1 ring-white/25">
            <Activity className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">MedCore HMS</h1>
            <p className="text-xs text-sky-100">Clinical Operations Platform</p>
          </div>
        </div>

        <div className="relative space-y-6 max-w-md">
          <h2 className="text-3xl font-bold leading-tight tracking-tight">
            Unified Patient Care, Diagnoses & Pharmacy Stock
          </h2>
          <p className="text-sm leading-relaxed text-sky-100/90">
            Streamline hospital intake with automatic relative contact lookup, track
            active diagnoses with severity levels, and monitor critical medicine
            stock in real time.
          </p>

          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm ring-1 ring-white/15">
              <Stethoscope className="h-5 w-5 text-sky-200 shrink-0" />
              <div>
                <p className="text-sm font-medium">Diagnosis & Symptom Tracking</p>
                <p className="text-xs text-sky-100/80">
                  Real-time status updates and severity classification
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm ring-1 ring-white/15">
              <Pill className="h-5 w-5 text-teal-200 shrink-0" />
              <div>
                <p className="text-sm font-medium">Smart Inventory Alerts</p>
                <p className="text-xs text-sky-100/80">
                  Automatic stock deduction and low-stock monitoring
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm ring-1 ring-white/15">
              <ShieldCheck className="h-5 w-5 text-emerald-200 shrink-0" />
              <div>
                <p className="text-sm font-medium">Role-Based Access Control</p>
                <p className="text-xs text-sky-100/80">
                  Secure httpOnly JWT sessions for Admin and Staff teams
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative text-xs text-sky-200/75">
          MedCore Hospital Management System &bull; Authorized Personnel Only
        </p>
      </div>

      {/* Right login card panel */}
      <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex flex-col items-center text-center lg:hidden">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm">
              <Activity className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">MedCore HMS</h1>
            <p className="text-xs text-slate-500">Clinical Operations Platform</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-sm">
            <div className="mb-6">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Sign in
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Enter your staff or administrator credentials to continue.
              </p>
            </div>

            {serverError && (
              <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <Input
                label="Username or Email"
                type="text"
                placeholder="e.g. ananya.verma or name@hospital.org"
                autoComplete="username"
                required
                leftIcon={<Mail className="h-4 w-4" />}
                error={errors.identifier?.message}
                {...register("identifier")}
              />

              <Input
                label="Password"
                type="password"
                placeholder="Enter your password"
                autoComplete="current-password"
                required
                leftIcon={<Lock className="h-4 w-4" />}
                error={errors.password?.message}
                {...register("password")}
              />

              <Button
                type="submit"
                size="lg"
                className="mt-2 w-full"
                isLoading={isSubmitting}
              >
                Sign in to Dashboard
              </Button>
            </form>

            <div className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">
              Accounts are created by a Doctor (Admin). Contact your administrator if you need login credentials.
            </div>
          </div>

          <p className="text-center text-xs text-slate-500">
            Session protected via encrypted <code className="font-mono text-slate-600">httpOnly</code> cookie.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f4f7fa]">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-sky-600 border-t-transparent" />
        </div>
      }
    >
      <LoginForm />
    </React.Suspense>
  );
}
