"use client";

import { useQuery } from "@tanstack/react-query";
import { useAccess } from './useAccess';
import {
  fetchLedgerCategories,
  fetchLedgerEntries,
  fetchLedgerEntry,
  fetchLedgerSummary,
  type EntryType,
  type LedgerCategoriesResponse,
  type LedgerListQuery,
  type LedgerListResponse,
  type LedgerEntryPopulated,
  type LedgerSummaryResponse,
} from "@/lib/api/ledger";

export const ledgerKeys = {
  all: ["ledger"] as const,
  list: (params?: LedgerListQuery) => [...ledgerKeys.all, params] as const,
  detail: (id: string) => [...ledgerKeys.all, id] as const,
  summary: (params?: LedgerListQuery) =>
    [...ledgerKeys.all, "summary", params] as const,
  categories: (entryType?: EntryType) =>
    [...ledgerKeys.all, "categories", entryType ?? "all"] as const,
};

export function useLedger(params?: LedgerListQuery) {
  const { can } = useAccess();
  return useQuery<LedgerListResponse>({
    queryKey: ledgerKeys.list(params),
    queryFn: () => fetchLedgerEntries(params),
    enabled: can('ledger'),
    staleTime: 60_000,
    // Keep the current page's rows visible while the next page loads.
    placeholderData: (previous) => previous,
  });
}

export function useLedgerEntry(id: string) {
  const { can } = useAccess();
  return useQuery<LedgerEntryPopulated>({
    queryKey: ledgerKeys.detail(id),
    queryFn: () => fetchLedgerEntry(id),
    enabled: !!id && can('ledger'),
    staleTime: 60_000,
  });
}

export function useLedgerSummary(params?: LedgerListQuery) {
  const { can } = useAccess();
  return useQuery<LedgerSummaryResponse>({
    queryKey: ledgerKeys.summary(params),
    queryFn: () => fetchLedgerSummary(params),
    enabled: can('ledger'),
    staleTime: 60_000,
  });
}

export function useLedgerCategories(entryType?: EntryType) {
  const { can } = useAccess();
  return useQuery<LedgerCategoriesResponse>({
    queryKey: ledgerKeys.categories(entryType),
    queryFn: () => fetchLedgerCategories(entryType),
    enabled: can('ledger'),
    staleTime: 5 * 60_000,
  });
}
