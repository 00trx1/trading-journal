// ----- Jalali (Persian) calendar helpers built on jalaali-js -----
import * as jalaali from "jalaali-js";
import { toFa, toEn } from "./format";

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];
export const GREGORIAN_MONTHS = [
  "ژانویه",
  "فوریه",
  "مارس",
  "آوریل",
  "مه",
  "ژوئن",
  "ژوئیه",
  "اوت",
  "سپتامبر",
  "اکتبر",
  "نوامبر",
  "دسامبر",
];
/** Saturday-first week (Persian calendar) */
export const WEEKDAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
export const WEEKDAYS_SHORT = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

const p2 = (n: number) => String(n).padStart(2, "0");

export function toDate(v: string | Date | null | undefined): Date | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

/** Index in a Saturday-first week (Sat=0 … Fri=6) */
export function weekdayIndex(d: Date): number {
  return (d.getDay() + 1) % 7;
}

export function toJ(d: Date) {
  return jalaali.toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/** ۱۴۰۵/۰۸/۱۲ */
export function fmtJDate(v: string | Date | null | undefined): string {
  const d = toDate(v);
  if (!d) return "—";
  const j = toJ(d);
  return toFa(`${j.jy}/${p2(j.jm)}/${p2(j.jd)}`);
}

/** ۱۴۰۵/۰۸/۱۲ ۱۴:۳۰ */
export function fmtJDateTime(v: string | Date | null | undefined): string {
  const d = toDate(v);
  if (!d) return "—";
  return `${fmtJDate(d)} ${toFa(`${p2(d.getHours())}:${p2(d.getMinutes())}`)}`;
}

/** ۱۲ آبان ۱۴۰۵ */
export function fmtJLong(v: string | Date | null | undefined): string {
  const d = toDate(v);
  if (!d) return "—";
  const j = toJ(d);
  return `${toFa(j.jd)} ${JALALI_MONTHS[j.jm - 1]} ${toFa(j.jy)}`;
}

/** شنبه ۱۲ آبان */
export function fmtJWeekdayLong(v: string | Date | null | undefined): string {
  const d = toDate(v);
  if (!d) return "—";
  const j = toJ(d);
  return `${WEEKDAYS[weekdayIndex(d)]} ${toFa(j.jd)} ${JALALI_MONTHS[j.jm - 1]}`;
}

/** 2025-01-31 14:30 (Gregorian, Latin digits) */
export function fmtG(v: string | Date | null | undefined, withTime = true): string {
  const d = toDate(v);
  if (!d) return "";
  const day = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  return withTime ? `${day} ${p2(d.getHours())}:${p2(d.getMinutes())}` : day;
}

/** Local day key YYYY-MM-DD */
export function dayKey(v: string | Date): string {
  const d = toDate(v)!;
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}

/** Value for <input type="datetime-local"> */
export function toLocalInput(v: string | Date | null | undefined): string {
  const d = toDate(v);
  if (!d) return "";
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
}
export function fromLocalInput(s: string): string | null {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

export function jalaliToDate(jy: number, jm: number, jd: number, h = 0, mi = 0, s = 0): Date {
  const g = jalaali.toGregorian(jy, jm, jd);
  return new Date(g.gy, g.gm - 1, g.gd, h, mi, s);
}

export function jalaliMonthStart(d = new Date()): Date {
  const j = toJ(d);
  return jalaliToDate(j.jy, j.jm, 1);
}
export function jalaliYearStart(d = new Date()): Date {
  const j = toJ(d);
  return jalaliToDate(j.jy, 1, 1);
}

/** Short label for charts, e.g. "۱۲ آبان" */
export function fmtJShort(v: string | Date): string {
  const d = toDate(v)!;
  const j = toJ(d);
  return `${toFa(j.jd)} ${JALALI_MONTHS[j.jm - 1]}`;
}

/**
 * Parse a date string that can be Jalali or Gregorian (any digits).
 * Year < 1700 → treated as Jalali. Returns null if not parseable.
 */
export function parseAnyDate(input: unknown): Date | null {
  if (input instanceof Date) return isNaN(input.getTime()) ? null : input;
  if (typeof input === "number") {
    // Excel serial date
    if (input > 20000 && input < 80000) return new Date(Math.round((input - 25569) * 86400 * 1000) + new Date().getTimezoneOffset() * 60000);
    return null;
  }
  if (typeof input !== "string") return null;
  const s = toEn(input).trim().replace(/\s+/g, " ");
  if (!s) return null;
  // Y-M-D [H:M[:S]]
  let m = s.match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM|am|pm)?)?/);
  if (m) {
    const y = +m[1], mo = +m[2], da = +m[3];
    let h = m[4] ? +m[4] : 0;
    const mi = m[5] ? +m[5] : 0;
    const se = m[6] ? +m[6] : 0;
    if (m[7]) {
      if (/pm/i.test(m[7]) && h < 12) h += 12;
      if (/am/i.test(m[7]) && h === 12) h = 0;
    }
    if (mo < 1 || mo > 12 || da < 1 || da > 31) return null;
    if (y < 1700) {
      if (!jalaali.isValidJalaaliDate(y, mo, da)) return null;
      return jalaliToDate(y, mo, da, h, mi, se);
    }
    return new Date(y, mo - 1, da, h, mi, se);
  }
  // D/M/Y [H:M]
  m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const a = +m[1], b = +m[2], y = +m[3];
    const day = a > 12 ? a : b > 12 ? b : a; // dd/mm/yyyy preferred
    const mon = a > 12 ? b : b > 12 ? a : b;
    return new Date(y, mon - 1, day, m[4] ? +m[4] : 0, m[5] ? +m[5] : 0, m[6] ? +m[6] : 0);
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

export type CalendarMode = "jalali" | "gregorian";

export interface CalCell {
  key: string; // YYYY-MM-DD (Gregorian local)
  label: number; // day number in the displayed calendar
  inMonth: boolean;
}

/** Build month grid (Saturday-first). month is 1-12 in the chosen calendar. */
export function monthGrid(mode: CalendarMode, year: number, month: number): CalCell[][] {
  let first: Date;
  let length: number;
  if (mode === "jalali") {
    first = jalaliToDate(year, month, 1);
    length = jalaali.jalaaliMonthLength(year, month);
  } else {
    first = new Date(year, month - 1, 1);
    length = new Date(year, month, 0).getDate();
  }
  const offset = weekdayIndex(first);
  const cells: CalCell[] = [];
  for (let i = 0; i < offset; i++) cells.push({ key: "", label: 0, inMonth: false });
  for (let d = 0; d < length; d++) {
    const dt = new Date(first.getFullYear(), first.getMonth(), first.getDate() + d);
    cells.push({ key: dayKey(dt), label: d + 1, inMonth: true });
  }
  while (cells.length % 7) cells.push({ key: "", label: 0, inMonth: false });
  const rows: CalCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

export function currentCalendarMonth(mode: CalendarMode, d = new Date()) {
  if (mode === "jalali") {
    const j = toJ(d);
    return { year: j.jy, month: j.jm };
  }
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

export function monthTitle(mode: CalendarMode, year: number, month: number): string {
  return mode === "jalali"
    ? `${JALALI_MONTHS[month - 1]} ${toFa(year)}`
    : `${GREGORIAN_MONTHS[month - 1]} ${year}`;
}

export function shiftMonth(year: number, month: number, delta: number) {
  const idx = year * 12 + (month - 1) + delta;
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

/** Jalali "YYYY/MM" key for month grouping and its label */
export function jMonthKey(d: Date): { key: string; label: string } {
  const j = toJ(d);
  return { key: `${j.jy}-${p2(j.jm)}`, label: `${JALALI_MONTHS[j.jm - 1]} ${toFa(j.jy)}` };
}

/** Start (Saturday) of the Persian week containing d */
export function weekStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - weekdayIndex(d));
}
