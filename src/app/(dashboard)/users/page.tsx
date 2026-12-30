"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Mail,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { CreateUserPayload, User } from "@/lib/types";
import { RoleGuard } from "@/components/layout/role-guard";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge, statusToBadgeVariant } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { useDebounce } from "@/hooks/use-debounce";
import { useResetPageOnChange } from "@/hooks/use-reset-page-on-change";
import { formatRoleLabel } from "@/lib/auth";
import { formatDate, getInitials } from "@/lib/utils";

const createUserSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required."),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      "Only letters, numbers, dots, underscores, and hyphens are allowed."
    ),
  email: z.string().trim().email("Valid email address is required."),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || (val.length >= 7 && val.length <= 20),
      "Phone number must be between 7 and 20 characters."
    )
    .optional(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be 128 characters or fewer."),
  role_name: z.enum(["Admin", "Staff"]),
  is_active: z.boolean(),
});

type CreateUserFormValues = z.infer<typeof createUserSchema>;

const PAGE_LIMIT = 15;

function UsersContent() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [modalOpen, setModalOpen] = React.useState(false);

  const [searchInput, setSearchInput] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("");
  const [activeFilter, setActiveFilter] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [revealedIds, setRevealedIds] = React.useState<Record<number, boolean>>({});
  const [copiedId, setCopiedId] = React.useState<number | null>(null);
  const debouncedSearch = useDebounce(searchInput.trim(), 300);

  const toggleRevealPassword = (userId: number) => {
    setRevealedIds((prev) => ({ ...prev, [userId]: !prev[userId] }));
  };

  const handleCopyPassword = async (userId: number, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(userId);
      toast.success("Password copied to clipboard.");
      window.setTimeout(() => {
        setCopiedId((current) => (current === userId ? null : current));
      }, 1500);
    } catch {
      toast.error("Unable to copy password.");
    }
  };

  useResetPageOnChange([debouncedSearch, roleFilter, activeFilter], setPage);

  const usersQuery = useQuery({
    queryKey: [
      "users",
      {
        search: debouncedSearch,
        role: roleFilter,
        is_active: activeFilter,
        page,
        limit: PAGE_LIMIT,
      },
    ],
    queryFn: () =>
      api.get<User[]>("/users", {
        search: debouncedSearch || undefined,
        role: roleFilter || undefined,
        is_active: activeFilter === "" ? undefined : activeFilter === "true",
        page,
        limit: PAGE_LIMIT,
      }),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      full_name: "",
      username: "",
      email: "",
      phone: "",
      password: "",
      role_name: "Staff",
      is_active: true,
    },
  });

  const createUserMutation = useMutation({
    mutationFn: (payload: CreateUserPayload) =>
      api.post<User>("/users", payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success(
        `Account created for ${res.data?.full_name || "user"}.`,
        "User added"
      );
      reset();
      setModalOpen(false);
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to create user account."
      );
    },
  });

  const onSubmit = (values: CreateUserFormValues) => {
    createUserMutation.mutate({
      full_name: values.full_name,
      username: values.username,
      email: values.email.toLowerCase(),
      phone: values.phone || undefined,
      password: values.password,
      role_name: values.role_name,
      is_active: values.is_active,
    });
  };

  const users = usersQuery.data?.data ?? [];
  const meta = usersQuery.data?.meta;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Staff & User Management
          </h2>
          <p className="text-sm text-slate-500">
            Admin-only directory for creating and managing Staff and Doctor
            (Admin) accounts.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => {
            reset();
            setModalOpen(true);
          }}
        >
          <UserPlus className="h-4 w-4" />
          Create User
        </Button>
      </div>

      <Card>
        <CardHeader className="gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <CardTitle>Staff & Administrator Accounts</CardTitle>
              <CardDescription>
                {meta?.total ?? users.length} total accounts
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-48">
              <Input
                placeholder="Search users..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
            <div className="w-36">
              <Select
                placeholder="All Roles"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                options={[
                  { value: "Admin", label: "Doctor (Admin)" },
                  { value: "Staff", label: "Staff" },
                ]}
              />
            </div>
            <div className="w-32">
              <Select
                placeholder="All Status"
                value={activeFilter}
                onChange={(e) => setActiveFilter(e.target.value)}
                options={[
                  { value: "true", label: "Active" },
                  { value: "false", label: "Inactive" },
                ]}
              />
            </div>
          </div>
        </CardHeader>

        {usersQuery.isLoading ? (
          <TableSkeleton rows={5} columns={6} />
        ) : usersQuery.isError ? (
          <EmptyState
            icon={<Users className="h-5 w-5 text-rose-500" />}
            title="Failed to load users"
            description="Verify you are signed in as a Doctor (Admin)."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => usersQuery.refetch()}
              >
                Retry
              </Button>
            }
          />
        ) : users.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No user accounts found"
            action={
              <Button
                variant="primary"
                size="sm"
                onClick={() => setModalOpen(true)}
              >
                <Plus className="h-4 w-4" />
                Create User
              </Button>
            }
          />
        ) : (
          <>
            <TableContainer>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Email / Phone</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Password</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((account) => {
                    const roleValue = account.role ?? account.role_name ?? "Staff";
                    const active = account.is_active !== false;
                    return (
                      <TableRow key={account.user_id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                              {getInitials(account.full_name)}
                            </div>
                            <div>
                              <p className="font-medium text-slate-900">
                                {account.full_name}
                              </p>
                              {account.username && (
                                <p className="font-mono text-[11px] text-slate-400">
                                  {account.username}
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1.5 text-slate-600 text-xs">
                              <Mail className="h-3.5 w-3.5 text-slate-400" />
                              {account.email}
                            </span>
                            {account.phone && (
                              <p className="flex items-center gap-1.5 text-slate-500 text-xs">
                                <Phone className="h-3 w-3 text-slate-400" />
                                {account.phone}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusToBadgeVariant(roleValue)} dot>
                            {formatRoleLabel(roleValue)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {account.visible_password ? (
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs text-slate-700 select-all">
                                {revealedIds[account.user_id]
                                  ? account.visible_password
                                  : "••••••••"}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleRevealPassword(account.user_id)}
                                title={
                                  revealedIds[account.user_id]
                                    ? "Hide password"
                                    : "Show password"
                                }
                                aria-label={
                                  revealedIds[account.user_id]
                                    ? "Hide password"
                                    : "Show password"
                                }
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                              >
                                {revealedIds[account.user_id] ? (
                                  <EyeOff className="h-3.5 w-3.5" />
                                ) : (
                                  <Eye className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyPassword(
                                    account.user_id,
                                    account.visible_password!
                                  )
                                }
                                title="Copy password"
                                aria-label="Copy password"
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                              >
                                {copiedId === account.user_id ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">
                              Not stored
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={active ? "success" : "neutral"} dot>
                            {active ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-slate-500 whitespace-nowrap">
                          {formatDate(account.created_at)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>

            <Pagination
              page={page}
              totalPages={meta?.total_pages ?? meta?.totalPages ?? 1}
              total={meta?.total}
              limit={meta?.limit ?? PAGE_LIMIT}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create New User"
        description="Provision a new Staff or Doctor (Admin) account."
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              placeholder="e.g. Dr. Priya Sharma"
              required
              error={errors.full_name?.message}
              {...register("full_name")}
            />
            <Input
              label="Username"
              placeholder="e.g. priya.sharma"
              required
              error={errors.username?.message}
              {...register("username")}
            />
            <Input
              label="Email Address"
              type="email"
              placeholder="priya.sharma@hospital.org"
              required
              error={errors.email?.message}
              {...register("email")}
            />
            <Input
              label="Phone Number (Optional)"
              placeholder="+1 555 234 5678"
              {...register("phone")}
            />
            <Input
              label="Password"
              type="password"
              placeholder="Minimum 8 characters"
              required
              error={errors.password?.message}
              {...register("password")}
            />
            <Select
              label="Role"
              required
              error={errors.role_name?.message}
              options={[
                { value: "Staff", label: "Staff (Operational Access)" },
                { value: "Admin", label: "Doctor (Admin) — Full Access" },
              ]}
              {...register("role_name")}
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              {...register("is_active")}
            />
            Account Active
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={createUserMutation.isPending}
            >
              Create Account
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function UsersPage() {
  return (
    <RoleGuard allowedRoles={["Admin"]} showUnauthorizedCard>
      <UsersContent />
    </RoleGuard>
  );
}
