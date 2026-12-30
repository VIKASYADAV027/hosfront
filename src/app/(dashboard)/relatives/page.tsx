"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  MapPin,
  Phone,
  Search,
  UserCheck,
  UserRoundCheck,
  Users,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type {
  Relative,
  RelativeLookupResponse,
  SharedRelative,
} from "@/lib/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { formatDate } from "@/lib/utils";

export default function RelativesPage() {
  const [phoneInput, setPhoneInput] = React.useState("");
  const [lookupResult, setLookupResult] = React.useState<Relative | null>(null);
  const [lookupState, setLookupState] = React.useState<
    "idle" | "loading" | "found" | "not_found" | "error"
  >("idle");
  const [lookupMessage, setLookupMessage] = React.useState<string>("");

  const sharedQuery = useQuery({
    queryKey: ["relatives", "shared"],
    queryFn: () => api.get<SharedRelative[]>("/relatives/shared"),
  });

  const handlePhoneSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phoneInput.trim();
    if (!cleaned) return;

    setLookupState("loading");
    setLookupResult(null);
    setLookupMessage("");

    try {
      const res = await api.get<RelativeLookupResponse>(
        `/relatives/by-phone/${encodeURIComponent(cleaned)}`
      );
      const relative = res.data?.relative;
      if (res.data?.exists && relative) {
        setLookupResult(relative);
        setLookupState("found");
      } else {
        setLookupState("not_found");
        setLookupMessage(`No relative found with phone number "${cleaned}".`);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setLookupState("not_found");
        setLookupMessage(`No relative found with phone number "${cleaned}".`);
      } else {
        setLookupState("error");
        setLookupMessage(
          err instanceof ApiError
            ? err.message
            : "Failed to search relative directory."
        );
      }
    }
  };

  const sharedContacts = sharedQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Relatives & Shared Contacts
        </h2>
        <p className="text-sm text-slate-500">
          Identify family members linked to multiple patients and perform quick
          phone lookups.
        </p>
      </div>

      {/* Quick Phone Lookup Tool */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <Search className="h-4 w-4" />
            </div>
            <div>
              <CardTitle>Quick Phone Lookup</CardTitle>
              <CardDescription>
                Search existing relative records by exact phone number
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handlePhoneSearch}
            className="flex flex-col gap-3 sm:flex-row sm:items-end max-w-xl"
          >
            <div className="flex-1">
              <Input
                label="Phone Number"
                placeholder="e.g. +1 555 019 2834"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                leftIcon={<Phone className="h-4 w-4" />}
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              isLoading={lookupState === "loading"}
              disabled={!phoneInput.trim()}
            >
              <Search className="h-4 w-4" />
              Lookup Contact
            </Button>
          </form>

          {lookupState === "found" && lookupResult && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-slate-900">
                        {lookupResult.full_name}
                      </p>
                      <Badge variant="success" dot>
                        Existing Contact
                      </Badge>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-700">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      {lookupResult.phone}
                    </p>
                    {lookupResult.address && (
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {lookupResult.address}
                      </p>
                    )}
                    {lookupResult.created_at && (
                      <p className="mt-1 text-xs text-slate-500">
                        Added on {formatDate(lookupResult.created_at)}
                      </p>
                    )}
                  </div>
                </div>
                <Link href="/patients/new">
                  <Button variant="outline" size="sm">
                    Link to New Patient
                  </Button>
                </Link>
              </div>
            </div>
          )}

          {(lookupState === "not_found" || lookupState === "error") && (
            <div
              className={`rounded-lg border px-4 py-3 text-sm ${
                lookupState === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              {lookupMessage}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Shared Contacts Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <CardTitle>Shared Contacts</CardTitle>
              <CardDescription>
                Relatives currently linked to more than one patient profile
              </CardDescription>
            </div>
          </div>
          <Badge variant="teal">{sharedContacts.length} shared</Badge>
        </CardHeader>

        {sharedQuery.isLoading ? (
          <TableSkeleton rows={4} columns={4} />
        ) : sharedQuery.isError ? (
          <EmptyState
            icon={<UserRoundCheck className="h-5 w-5 text-rose-500" />}
            title="Failed to load shared contacts"
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => sharedQuery.refetch()}
              >
                Retry
              </Button>
            }
          />
        ) : sharedContacts.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No shared contacts found"
            description="When the same relative phone number is linked to multiple patients, they will appear here."
          />
        ) : (
          <TableContainer>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Relative</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Patient Count</TableHead>
                  <TableHead>Linked Patients</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sharedContacts.map((contact) => {
                  const patientList = contact.patients ?? [];
                  const namesFallback = contact.patient_names ?? [];

                  return (
                    <TableRow key={contact.relative_id}>
                      <TableCell className="font-medium text-slate-900">
                        {contact.full_name}
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5 text-slate-600">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {contact.phone}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-[220px] truncate text-slate-500">
                        {contact.address || "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="info">
                          {contact.linked_patient_count ??
                            contact.patient_count ??
                            (patientList.length || namesFallback.length)}{" "}
                          patients
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          {patientList.length > 0
                            ? patientList.map((p, idx) => {
                                const pid = p.patient_id ?? p.id;
                                return pid ? (
                                  <Link
                                    key={`${pid}-${idx}`}
                                    href={`/patients/${pid}`}
                                  >
                                    <Badge
                                      variant="neutral"
                                      className="hover:bg-sky-50 hover:text-sky-700 transition-colors cursor-pointer"
                                    >
                                      {p.full_name}
                                      {p.relationship ? ` (${p.relationship})` : ""}
                                    </Badge>
                                  </Link>
                                ) : (
                                  <Badge key={idx} variant="neutral">
                                    {p.full_name}
                                  </Badge>
                                );
                              })
                            : namesFallback.map((name, idx) => (
                                <Badge key={idx} variant="neutral">
                                  {name}
                                </Badge>
                              ))}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>
    </div>
  );
}
