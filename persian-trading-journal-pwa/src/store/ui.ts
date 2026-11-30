import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { RangePreset } from "../lib/calc";
import type { CalendarMode } from "../lib/jalali";

/** Persisted UI preferences: account switcher, global date range, calendar type */
interface UIState {
  accountId: string; // "all" or an account id
  range: RangePreset;
  from: string; // YYYY-MM-DD for custom range
  to: string;
  calendarMode: CalendarMode;
  setAccount: (id: string) => void;
  setRange: (r: RangePreset, from?: string, to?: string) => void;
  setCalendarMode: (m: CalendarMode) => void;
}

export const useUI = create<UIState>()(
  persist(
    (set) => ({
      accountId: "all",
      range: "all",
      from: "",
      to: "",
      calendarMode: "jalali",
      setAccount: (accountId) => set({ accountId }),
      setRange: (range, from, to) => set((s) => ({ range, from: from ?? s.from, to: to ?? s.to })),
      setCalendarMode: (calendarMode) => set({ calendarMode }),
    }),
    { name: "tj-ui" }
  )
);

// ---------------- toasts ----------------
export interface ToastItem {
  id: number;
  type: "success" | "error" | "info";
  message: string;
}
interface ToastState {
  items: ToastItem[];
  push: (type: ToastItem["type"], message: string) => void;
  remove: (id: number) => void;
}
let tid = 1;
export const useToasts = create<ToastState>((set) => ({
  items: [],
  push: (type, message) => {
    const id = tid++;
    set((s) => ({ items: [...s.items.slice(-2), { id, type, message }] }));
    setTimeout(() => set((s) => ({ items: s.items.filter((i) => i.id !== id) })), 4000);
  },
  remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
}));

export const toast = {
  success: (m: string) => useToasts.getState().push("success", m),
  error: (m: string) => useToasts.getState().push("error", m),
  info: (m: string) => useToasts.getState().push("info", m),
};
