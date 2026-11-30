// ----- Data-access layer: all Supabase reads/writes live here (UI never talks to Supabase directly) -----
import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase, BUCKET } from "../lib/supabase";
import { useAuth } from "../auth";
import { removeFiles } from "../lib/images";
import { computeDerived, filterTrades, resolveRange, closedOnly, type TradeFilter } from "../lib/calc";
import { useUI } from "../store/ui";
import {
  DEFAULT_SETTINGS,
  type Account,
  type CashTx,
  type DailyJournal,
  type Profile,
  type Settings,
  type Trade,
  type TradeImage,
} from "../lib/types";

export function useUserId(): string {
  const { user } = useAuth();
  return user?.id ?? "anon";
}

const NUM_FIELDS = [
  "entry_price", "exit_price", "stop_loss", "take_profit", "volume", "risk_percent", "risk_amount",
  "commission", "swap", "gross_pnl", "net_pnl", "r_multiple", "planned_rr", "pips", "mae", "mfe",
] as const;

function normTrade(r: Record<string, unknown>): Trade {
  const t = { ...r } as Record<string, unknown>;
  NUM_FIELDS.forEach((k) => {
    const v = t[k];
    t[k] = v === null || v === undefined ? (k === "commission" || k === "swap" ? 0 : null) : Number(v);
  });
  t.tags = (t.tags as string[]) ?? [];
  t.mistake_tags = (t.mistake_tags as string[]) ?? [];
  t.checklist = (t.checklist as Record<string, boolean>) ?? {};
  return t as unknown as Trade;
}

async function fetchPaged<T>(table: string, order: { col: string; asc: boolean }, extra?: (q: any) => any): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    let q: any = supabase.from(table).select("*").order(order.col, { ascending: order.asc }).order("id", { ascending: true }).range(from, from + 999);
    if (extra) q = extra(q);
    const { data, error } = await q;
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

// ----------------------------------------------------------------- profile + settings
export function useProfile() {
  const uid = useUserId();
  return useQuery({
    queryKey: ["profile", uid],
    queryFn: async (): Promise<Profile> => {
      const { data, error } = await supabase.from("profiles").select("*").eq("user_id", uid).maybeSingle();
      if (error) throw error;
      if (data) return { user_id: uid, display_name: data.display_name, settings: data.settings ?? {} };
      const ins = await supabase.from("profiles").insert({ user_id: uid }).select().single();
      if (ins.error) throw ins.error;
      return { user_id: uid, display_name: null, settings: {} };
    },
    staleTime: 60_000,
  });
}

export function useSettings(): { settings: Settings; loading: boolean; save: (patch: Partial<Settings>) => Promise<void> } {
  const { data, isLoading } = useProfile();
  const update = useUpdateProfile();
  const settings = useMemo(() => ({ ...DEFAULT_SETTINGS, ...(data?.settings ?? {}) }) as Settings, [data]);
  return {
    settings,
    loading: isLoading,
    save: async (patch) => {
      await update.mutateAsync({ settings: { ...(data?.settings ?? {}), ...patch } });
    },
  };
}

export function useUpdateProfile() {
  const uid = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: { display_name?: string | null; settings?: Partial<Settings> }) => {
      const { error } = await supabase.from("profiles").upsert({ user_id: uid, ...patch });
      if (error) throw error;
    },
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: ["profile", uid] });
      const prev = qc.getQueryData<Profile>(["profile", uid]);
      if (prev) qc.setQueryData<Profile>(["profile", uid], { ...prev, ...patch } as Profile);
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["profile", uid], ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["profile", uid] }),
  });
}

// ----------------------------------------------------------------- accounts
export function useAccounts() {
  const uid = useUserId();
  return useQuery({
    queryKey: ["accounts", uid],
    queryFn: async (): Promise<Account[]> => {
      const { data, error } = await supabase.from("accounts").select("*").order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((a) => ({ ...a, initial_balance: Number(a.initial_balance) })) as Account[];
    },
  });
}

export function useSaveAccount() {
  const uid = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (a: Partial<Account> & { name: string }) => {
      const row = { ...a, user_id: uid };
      const q = a.id ? supabase.from("accounts").update(row).eq("id", a.id) : supabase.from("accounts").insert(row);
      const { data, error } = await q.select().single();
      if (error) throw error;
      return data as Account;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["accounts", uid] }),
  });
}

export function useDeleteAccount() {
  const uid = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      // delete image files of the account's trades first
      const { data: tr } = await supabase.from("trades").select("id").eq("account_id", id);
      const ids = (tr ?? []).map((t) => t.id);
      if (ids.length) await deleteImagesOfTrades(ids);
      const { error } = await supabase.from("accounts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["accounts", uid] });
      qc.invalidateQueries({ queryKey: ["trades", uid] });
      qc.invalidateQueries({ queryKey: ["images", uid] });
      qc.invalidateQueries({ queryKey: ["cash", uid] });
    },
  });
}

// ----------------------------------------------------------------- trades
export function useTrades() {
  const uid = useUserId();
  return useQuery({
    queryKey: ["trades", uid],
    queryFn: async () => (await fetchPaged<Record<string, unknown>>("trades", { col: "entry_time", asc: false })).map(normTrade),
  });
}

export function useSaveTrade() {
  const uid = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (t: Partial<Trade> & { id: string; account_id: string; symbol: string }) => {
      const derived = computeDerived(t);
      const row = { ...t, ...derived, user_id: uid };
      delete (row as Record<string, unknown>).created_at;
      delete (row as Record<string, unknown>).updated_at;
      const { data, error } = await supabase.from("trades").upsert(row).select().single();
      if (error) throw error;
      return normTrade(data);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["trades", uid] }),
  });
}

/** Insert many trades at once (import / demo) */
export async function insertTradesBatch(rows: Record<string, unknown>[], onProgress?: (done: number, total: number) => void, chunk = 200) {
  let done = 0;
  for (let i = 0; i < rows.length; i += chunk) {
    const part = rows.slice(i, i + chunk);
    const { error } = await supabase.from("trades").insert(part);
    if (error) throw error;
    done += part.length;
    onProgress?.(done, rows.length);
  }
}

async function deleteImagesOfTrades(tradeIds: string[]) {
  const paths: string[] = [];
  for (let i = 0; i < tradeIds.length; i += 100) {
    const { data } = await supabase.from("trade_images").select("path,thumb_path").in("trade_id", tradeIds.slice(i, i + 100));
    (data ?? []).forEach((r) => paths.push(r.path, r.thumb_path));
  }
  await removeFiles(paths);
}

export function useDeleteTrades() {
  const uid = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await deleteImagesOfTrades(ids); // also removes files from storage
      for (let i = 0; i < ids.length; i += 100) {
        const { error } = await supabase.from("trades").delete().in("id", ids.slice(i, i + 100));
        if (error) throw error;
      }
    },
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: ["trades", uid] });
      const prev = qc.getQueryData<Trade[]>(["trades", uid]);
      if (prev) qc.setQueryData<Trade[]>(["trades", uid], prev.filter((t) => !ids.includes(t.id)));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["trades", uid], ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["trades", uid] });
      qc.invalidateQueries({ queryKey: ["images", uid] });
    },
  });
}

/** Trades after the global account + date-range filter (Dashboard) */
export function useScopedTrades(extra?: TradeFilter) {
  const q = useTrades();
  const { accountId, range, from, to } = useUI();
  const data = useMemo(() => {
    const r = resolveRange(range, from, to);
    return filterTrades(q.data ?? [], { accountId, from: r.from, to: r.to, ...extra });
  }, [q.data, accountId, range, from, to, extra]);
  return { ...q, trades: data };
}

// ----------------------------------------------------------------- images
export function useAllImages() {
  const uid = useUserId();
  return useQuery({
    queryKey: ["images", uid],
    queryFn: async () => (await fetchPaged<TradeImage>("trade_images", { col: "sort_order", asc: true })).map((i) => ({ ...i, size_bytes: Number(i.size_bytes) })),
  });
}

/** first image of each trade (for card thumbnails) */
export function useFirstImageMap(): Record<string, TradeImage> {
  const { data } = useAllImages();
  return useMemo(() => {
    const m: Record<string, TradeImage> = {};
    (data ?? []).forEach((i) => {
      if (!m[i.trade_id]) m[i.trade_id] = i;
    });
    return m;
  }, [data]);
}

export function useTradeImages(tradeId: string | undefined) {
  const { data, ...rest } = useAllImages();
  const images = useMemo(() => (data ?? []).filter((i) => i.trade_id === tradeId).sort((a, b) => a.sort_order - b.sort_order), [data, tradeId]);
  return { images, ...rest };
}

export function useInvalidateImages() {
  const uid = useUserId();
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["images", uid] });
}

// ----------------------------------------------------------------- cash
export function useCash() {
  const uid = useUserId();
  return useQuery({
    queryKey: ["cash", uid],
    queryFn: async () => (await fetchPaged<CashTx>("cash_transactions", { col: "occurred_at", asc: false })).map((c) => ({ ...c, amount: Number(c.amount) })),
  });
}

export function useSaveCash() {
  const uid = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (c: Partial<CashTx> & { account_id: string; type: "deposit" | "withdrawal"; amount: number }) => {
      const { error } = await supabase.from("cash_transactions").insert({ ...c, user_id: uid });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cash", uid] }),
  });
}

export function useDeleteCash() {
  const uid = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("cash_transactions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cash", uid] }),
  });
}

// ----------------------------------------------------------------- daily journals
export function useJournals() {
  const uid = useUserId();
  return useQuery({
    queryKey: ["journals", uid],
    queryFn: () => fetchPaged<DailyJournal>("daily_journals", { col: "day", asc: false }),
  });
}

export function useSaveJournal() {
  const uid = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (j: Partial<DailyJournal> & { day: string }) => {
      const { error } = await supabase.from("daily_journals").upsert({ ...j, user_id: uid }, { onConflict: "user_id,day" });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["journals", uid] }),
  });
}

export function useDeleteJournal() {
  const uid = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("daily_journals").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["journals", uid] }),
  });
}

// ----------------------------------------------------------------- misc helpers
/** Remove every file this user stored (used before deleting the account) */
export async function removeAllUserFiles(userId: string) {
  const { data: tradeDirs } = await supabase.storage.from(BUCKET).list(userId, { limit: 1000 });
  for (const dir of tradeDirs ?? []) {
    const { data: files } = await supabase.storage.from(BUCKET).list(`${userId}/${dir.name}`, { limit: 1000 });
    const paths = (files ?? []).map((f) => `${userId}/${dir.name}/${f.name}`);
    if (paths.length) await removeFiles(paths);
  }
}

/** all closed trades in scope – handy for charts */
export function useClosed(trades: Trade[]) {
  return useMemo(() => closedOnly(trades), [trades]);
}
