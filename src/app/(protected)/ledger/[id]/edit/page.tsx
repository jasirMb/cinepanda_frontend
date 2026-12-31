"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ledgerKeys, useLedgerCategories, useLedgerEntry } from "@/hooks/useLedger";
import { useProjects } from "@/hooks/useProjects";
import { useCustomers } from "@/hooks/useCustomers";
import { usePaymentAccounts } from "@/hooks/usePaymentAccounts";
import { useVendors } from "@/hooks/useVendors";
import { useStaff } from "@/hooks/useStaff";
import {
  updateLedgerEntry,
  type UpdateLedgerPayload,
  type EntryType,
  type PaymentMethod,
  type PaymentStatus,
} from "@/lib/api/ledger";
import type { ProjectPopulated } from "@/lib/api/projects";
import type { Customer } from "@/lib/api/customers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { DatePicker } from "@/components/ui/date-picker";
import { Combobox } from "@/components/ui/combobox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function EditLedgerEntryPage({
  params,
}: {
  params: { id: string };
}) {
  const { id } = params;
  const router = useRouter();
  const queryClient = useQueryClient();

  const entryQuery = useLedgerEntry(id);
  const projectsQuery = useProjects();
  const projects = projectsQuery.data?.data ?? [];
  const customersQuery = useCustomers();
  const customers = customersQuery.data?.data ?? [];
  const accounts = usePaymentAccounts().data?.data ?? [];
  const vendors = useVendors().data?.data ?? [];
  const staffQuery = useStaff();
  const staff = staffQuery.data ?? [];

  const [form, setForm] = useState({
    entryType: "EXPENSE" as EntryType,
    category: "",
    amount: 0,
    description: "",
    entryDate: "",
    paymentMethod: "" as PaymentMethod | "",
    paymentAccountId: "",
    vendorId: "",
    staffId: "",
    itemType: "" as "GOODS" | "SERVICE" | "",
    paymentStatus: "PAID" as PaymentStatus,
    projectId: "",
    customerId: "",
    invoiceRef: "",
  });

  const [initialised, setInitialised] = useState(false);

  useEffect(() => {
    if (entryQuery.data && !initialised) {
      const e = entryQuery.data;
      setForm({
        entryType: e.entryType,
        category: e.category,
        amount: e.amount,
        description: e.description,
        entryDate: e.entryDate ? e.entryDate.slice(0, 10) : "",
        paymentMethod: e.paymentMethod ?? "",
        paymentAccountId:
          typeof e.paymentAccountId === "object" && e.paymentAccountId
            ? e.paymentAccountId._id
            : "",
        vendorId:
          typeof e.vendorId === "object" && e.vendorId ? e.vendorId._id : "",
        staffId: e.staffId?._id ?? "",
        itemType: e.itemType ?? "",
        paymentStatus: e.paymentStatus,
        projectId:
          typeof e.projectId === "object" && e.projectId
            ? e.projectId._id
            : "",
        customerId:
          typeof e.customerId === "object" && e.customerId
            ? e.customerId._id
            : "",
        invoiceRef: e.invoiceRef ?? "",
      });
      setInitialised(true);
    }
  }, [entryQuery.data, initialised]);

  const mutation = useMutation({
    mutationFn: (payload: typeof form) => {
      const isExpense = payload.entryType === "EXPENSE";
      const cleaned: UpdateLedgerPayload = {
        ...payload,
        paymentMethod: payload.paymentMethod || undefined,
        paymentAccountId: payload.paymentAccountId || null,
        staffId: payload.staffId || null,
        vendorId: isExpense ? payload.vendorId || undefined : undefined,
        itemType: isExpense ? payload.itemType || undefined : undefined,
        projectId: payload.projectId || undefined,
        customerId: payload.customerId || undefined,
        invoiceRef: payload.invoiceRef || undefined,
      };
      return updateLedgerEntry(id, cleaned);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ledgerKeys.all });
      toast.success("Entry updated");
      router.push("/ledger");
    },
    onError: () => toast.error("Failed to update entry"),
  });

  const accountType = accountTypeForMethod(form.paymentMethod);
  const visibleAccounts = accountType
    ? accounts.filter((a) => a.type === accountType)
    : accounts;
  const selectedAccount = accounts.find((a) => a._id === form.paymentAccountId);

  // Searchable-dropdown options for the long lists.
  const projectOptions = projects.map((p: ProjectPopulated) => ({
    value: p._id,
    label: p.clientName,
    hint: p.serviceType,
  }));
  const customerOptions = customers.map((c: Customer) => ({
    value: c._id,
    label: c.name,
    hint: c.place,
  }));
  const vendorOptions = vendors.map((v) => ({ value: v._id, label: v.name }));
  const staffOptions = staff.map((s) => ({ value: s._id, label: s.name, hint: s.designation }));
  const linkedStaff = entryQuery.data?.staffId;
  if (linkedStaff && !staffOptions.some((s) => s.value === linkedStaff._id)) {
    staffOptions.push({ value: linkedStaff._id, label: linkedStaff.name, hint: linkedStaff.deletedAt ? "Removed staff" : linkedStaff.designation });
  }

  // Selecting a project forces the customer to that project's customer.
  const selectedProject = projects.find((p) => p._id === form.projectId);
  const projectCustomerId = selectedProject?.customerId?._id ?? "";
  const customerLocked = Boolean(form.projectId && projectCustomerId);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.category.trim() || !form.description.trim() || !form.entryDate) {
      toast.error("Please fill in all required fields");
      return;
    }
    if (form.amount <= 0) {
      toast.error("Amount must be greater than 0");
      return;
    }
    if (!form.paymentAccountId && form.paymentMethod !== "CASH") {
      toast.error("Please choose the account it was paid through");
      return;
    }
    mutation.mutate(form);
  }

  if (entryQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-96 w-full max-w-4xl rounded-lg" />
      </div>
    );
  }

  if (entryQuery.isError) {
    return <p className="text-red-400">Failed to load entry.</p>;
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
          Edit Ledger Entry
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Update this ledger entry.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="max-w-4xl space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/60"
      >
        {/* Type toggle */}
        <Field label="Entry Type *">
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(["INCOME", "EXPENSE"] as EntryType[]).map((t) => (
              <button
                key={t}
                type="button"
                className={`flex-1 rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
                  form.entryType === t
                    ? t === "INCOME"
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "bg-red-600 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                }`}
                onClick={() =>
                  setForm((f) =>
                    f.entryType === t ? f : { ...f, entryType: t, category: "" }
                  )
                }
              >
                {t}
              </button>
            ))}
          </div>
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Category *">
            <CategorySelect
              entryType={form.entryType}
              value={form.category}
              onChange={(v) => setForm((f) => ({ ...f, category: v }))}
            />
          </Field>
          <Field label="Amount (INR) *">
            <Input
              type="number"
              min={1}
              value={form.amount || ""}
              onChange={(e) =>
                setForm((f) => ({ ...f, amount: Number(e.target.value) }))
              }
              required
            />
          </Field>
        </div>

        <Field label="Description *">
          <textarea
            className="flex w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:ring-offset-2 dark:border-slate-800 dark:bg-slate-950 dark:ring-offset-slate-950 dark:placeholder:text-slate-400 dark:focus-visible:ring-slate-300"
            rows={3}
            value={form.description}
            onChange={(e) =>
              setForm((f) => ({ ...f, description: e.target.value }))
            }
            required
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Entry Date *">
            <DatePicker
              value={form.entryDate}
              onChange={(v) => setForm((f) => ({ ...f, entryDate: v }))}
            />
          </Field>
          <Field label="Invoice / Reference">
            <Input
              value={form.invoiceRef}
              onChange={(e) =>
                setForm((f) => ({ ...f, invoiceRef: e.target.value }))
              }
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Payment Method">
            <Select
              value={form.paymentMethod || "NONE"}
              onValueChange={(v) => {
                // Radix fires onValueChange("") on mount when the controlled
                // value has no matching item yet (async lists) — ignore it so
                // the prefilled value isn't wiped.
                if (!v) return;
                const method = v === "NONE" ? "" : (v as PaymentMethod);
                setForm((f) => {
                  const t = accountTypeForMethod(method);
                  const acc = accounts.find((a) => a._id === f.paymentAccountId);
                  const keep = !f.paymentAccountId || !t || acc?.type === t;
                  return {
                    ...f,
                    paymentMethod: method,
                    paymentAccountId: keep ? f.paymentAccountId : "",
                  };
                });
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">Not specified</SelectItem>
                <SelectItem value="CASH">Cash</SelectItem>
                <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                <SelectItem value="UPI">UPI</SelectItem>
                <SelectItem value="CARD">Card</SelectItem>
                <SelectItem value="CHEQUE">Cheque</SelectItem>
                <SelectItem value="OTHER">Other</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Payment Status">
            <Select
              value={form.paymentStatus}
              onValueChange={(v) =>
                v && setForm((f) => ({ ...f, paymentStatus: v as PaymentStatus }))
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PAID">Paid</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="PARTIAL">Partial</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>

        {/* Paid through + goods/service */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={form.paymentMethod === "CASH" ? "Paid through (account, optional)" : "Paid through (account) *"}>
            <Select
              value={form.paymentAccountId || "NONE"}
              onValueChange={(v) => {
                if (!v) return;
                if (v === "NONE") {
                  setForm((f) => ({ ...f, paymentAccountId: "" }));
                  return;
                }
                const acc = accounts.find((a) => a._id === v);
                setForm((f) => ({
                  ...f,
                  paymentAccountId: v,
                  paymentMethod: acc ? methodForType(acc.type) : f.paymentMethod,
                }));
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select account" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">Not specified</SelectItem>
                {visibleAccounts.map((a) => (
                  <SelectItem key={a._id} value={a._id}>
                    {a.name} — {a.type}
                  </SelectItem>
                ))}
                {visibleAccounts.length === 0 && (
                  <div className="px-2 py-1.5 text-xs text-slate-500">
                    No matching accounts. Add one under Payment Accounts.
                  </div>
                )}
              </SelectContent>
            </Select>
            {form.paymentMethod === "CASH" && !form.paymentAccountId && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Without an account, this entry won’t change any account balance.
              </p>
            )}
            {selectedAccount && (
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {accountDetail(selectedAccount)}
              </p>
            )}
          </Field>
          {form.entryType === "EXPENSE" && (
            <Field label="Goods or Service">
              <div className="flex gap-2">
                {(["GOODS", "SERVICE"] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        itemType: f.itemType === opt ? "" : opt,
                      }))
                    }
                    className={`flex-1 rounded-md border px-3 py-2 text-sm font-medium transition ${
                      form.itemType === opt
                        ? "border-cine-primary bg-cine-primary/10 text-cine-primary"
                        : "border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    {opt === "GOODS" ? "Goods" : "Service"}
                  </button>
                ))}
              </div>
            </Field>
          )}
        </div>

        {form.entryType === "EXPENSE" && (
          <Field label="Vendor (optional)">
            <Combobox
              options={vendorOptions}
              value={form.vendorId}
              onChange={(v) => setForm((f) => ({ ...f, vendorId: v }))}
              placeholder="Select vendor (e.g. KSEB)"
              searchPlaceholder="Search vendors…"
              clearable
              clearLabel="No vendor"
            />
          </Field>
        )}

        <Field label="Staff (optional)">
          <Combobox
            options={staffOptions}
            value={form.staffId}
            onChange={(v) => setForm((f) => ({ ...f, staffId: v }))}
            placeholder={staffQuery.isLoading ? "Loading staff…" : "Select staff member"}
            searchPlaceholder="Search staff…"
            emptyText={staffQuery.isError ? "Unable to load staff. Please refresh." : "No staff found. Add staff under Staff."}
            disabled={staffQuery.isLoading || staffQuery.isError}
            clearable
            clearLabel="No staff"
          />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Link a purchase, payment, or money received involving a staff member.
          </p>
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Project (optional)">
            <Combobox
              options={projectOptions}
              value={form.projectId}
              onChange={(v) =>
                setForm((f) => {
                  if (!v) return { ...f, projectId: "" };
                  const proj = projects.find((p) => p._id === v);
                  const cust = proj?.customerId?._id ?? "";
                  return { ...f, projectId: v, customerId: cust || f.customerId };
                })
              }
              placeholder="Select project"
              searchPlaceholder="Search projects…"
              clearable
              clearLabel="No project"
            />
          </Field>
          <Field label="Customer (optional)">
            <Combobox
              options={customerOptions}
              value={form.customerId}
              onChange={(v) => setForm((f) => ({ ...f, customerId: v }))}
              placeholder="Select customer"
              searchPlaceholder="Search customers…"
              clearable
              clearLabel="No customer"
              disabled={customerLocked}
            />
            {customerLocked && (
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Set from the selected project. Clear the project to change it.
              </p>
            )}
          </Field>
        </div>

        {/* Approval re-evaluation warning */}
        {form.entryType === "EXPENSE" && form.amount >= 10000 && (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
            This expense entry will require approval (amount exceeds the
            threshold). Approval status may be re-evaluated on save.
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving..." : "Save Changes"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.back()}
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}

function methodForType(type: string): PaymentMethod {
  switch (type) {
    case "BANK":
      return "BANK_TRANSFER";
    case "CASH":
      return "CASH";
    case "UPI":
      return "UPI";
    case "CARD":
      return "CARD";
    default:
      return "OTHER";
  }
}

function accountTypeForMethod(method: string): string | null {
  switch (method) {
    case "BANK_TRANSFER":
    case "CHEQUE":
      return "BANK";
    case "CASH":
      return "CASH";
    case "UPI":
      return "UPI";
    case "CARD":
      return "CARD";
    default:
      return null;
  }
}

function accountDetail(a: {
  type: string;
  bankName?: string;
  accountNumber?: string;
  ifsc?: string;
  upiId?: string;
  upiApp?: string;
  cardNetwork?: string;
  cardLast4?: string;
  notes?: string;
}): string {
  if (a.type === "BANK")
    return (
      [
        a.bankName,
        a.accountNumber ? `A/C ${a.accountNumber}` : "",
        a.ifsc ? `IFSC ${a.ifsc}` : "",
      ]
        .filter(Boolean)
        .join(" · ") || "Bank account"
    );
  if (a.type === "UPI")
    return [a.upiApp, a.upiId].filter(Boolean).join(" · ") || "UPI";
  if (a.type === "CARD")
    return (
      [a.cardNetwork, a.cardLast4 ? `••${a.cardLast4}` : ""]
        .filter(Boolean)
        .join(" · ") || "Card"
    );
  if (a.type === "CASH") return "Cash";
  return a.notes || "Other";
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      {children}
    </div>
  );
}

function CategorySelect({
  entryType,
  value,
  onChange,
}: {
  entryType: EntryType;
  value: string;
  onChange: (v: string) => void;
}) {
  const categoriesQuery = useLedgerCategories(entryType);
  const categories = categoriesQuery.data?.data ?? [];
  const known = categories.some((c) => c.value === value);
  const isEmpty =
    !categoriesQuery.isLoading &&
    !categoriesQuery.isError &&
    categories.length === 0;

  const options = categories.map((c) => ({ value: c.value, label: c.label }));
  if (value && !known) options.unshift({ value, label: value });

  return (
    <div className="space-y-1">
      <Combobox
        options={options}
        value={value}
        onChange={(v) => onChange(v)}
        disabled={categoriesQuery.isLoading}
        searchPlaceholder="Search categories…"
        placeholder={
          categoriesQuery.isLoading
            ? "Loading categories..."
            : categoriesQuery.isError
              ? "Failed to load categories"
              : isEmpty
                ? "No categories available"
                : "Select category"
        }
      />
      {categoriesQuery.isError && (
        <p className="text-xs text-red-500">
          Could not load categories from /api/ledger/categories.
        </p>
      )}
      {isEmpty && (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          No {entryType.toLowerCase()} categories returned. Seed them on the
          backend: <code>npm run populate-ledger-categories</code>
        </p>
      )}
    </div>
  );
}
