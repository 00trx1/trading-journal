// ----- Number / text formatting helpers -----

const FA = "۰۱۲۳۴۵۶۷۸۹";
const AR = "٠١٢٣٤٥٦٧٨٩";

/** Latin digits → Persian digits (for dates / labels only) */
export function toFa(input: string | number): string {
  return String(input).replace(/\d/g, (d) => FA[Number(d)]);
}

/** Persian / Arabic digits and separators → Latin */
export function toEn(input: string): string {
  return String(input)
    .replace(/[۰-۹]/g, (d) => String(FA.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)))
    .replace(/٫/g, ".")
    .replace(/٬/g, ",");
}

export function isNum(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

/** 1234567.891 → "1,234,567.89" (Latin digits) */
export function fmtNum(n: number | null | undefined, digits = 2): string {
  if (!isNum(n)) return "—";
  const v = Math.abs(n) < 0.005 && digits <= 2 ? 0 : n;
  return v.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function fmtSigned(n: number | null | undefined, digits = 2): string {
  if (!isNum(n)) return "—";
  const s = fmtNum(Math.abs(n), digits);
  if (n > 0.0000001 && s !== "0") return "+" + s;
  if (n < -0.0000001 && s !== "0") return "-" + s;
  return s;
}

export function fmtMoney(n: number | null | undefined, currency = "", signed = true): string {
  if (!isNum(n)) return "—";
  return `${signed ? fmtSigned(n) : fmtNum(n)}${currency ? " " + currency : ""}`;
}

export function fmtPct(n: number | null | undefined, digits = 1, signed = false): string {
  if (!isNum(n)) return "—";
  return `${signed ? fmtSigned(n, digits) : fmtNum(n, digits)}%`;
}

export function fmtR(n: number | null | undefined): string {
  if (!isNum(n)) return "—";
  return `${fmtSigned(n, 2)}R`;
}

export function fmtPF(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  if (!Number.isFinite(n)) return "∞";
  return fmtNum(n, 2);
}

/** minutes → "۲ ساعت و ۱۵ دقیقه" */
export function fmtDuration(min: number | null | undefined): string {
  if (!isNum(min) || min < 0) return "—";
  if (min < 1) return "کمتر از ۱ دقیقه";
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = Math.round(min % 60);
  const parts: string[] = [];
  if (d) parts.push(`${toFa(d)} روز`);
  if (h) parts.push(`${toFa(h)} ساعت`);
  if (m && !d) parts.push(`${toFa(m)} دقیقه`);
  return parts.join(" و ") || "—";
}

export function fmtBytes(b: number | null | undefined): string {
  if (!isNum(b)) return "—";
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1)} MB`;
  return `${(b / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

/** Tailwind text color class for a P/L value */
export function pnlColor(n: number | null | undefined): string {
  if (!isNum(n) || Math.abs(n) < 0.005) return "text-slate-300";
  return n > 0 ? "text-emerald-400" : "text-rose-400";
}

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Parse numeric text that may contain Persian digits and separators. Returns null if empty/invalid. */
export function parseNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = toEn(String(v)).trim();
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[\s\u00a0'’$€£٪%]/g, "").replace(/[A-Za-z]+$/g, "");
  // "1,234.56" or "1.234,56" or "1234,56"
  if (s.includes(",") && s.includes(".")) {
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (s.includes(",")) {
    const parts = s.split(",");
    if (parts.length === 2 && parts[1].length !== 3) s = parts[0] + "." + parts[1];
    else s = s.replace(/,/g, "");
  }
  s = s.replace(/−|–/g, "-");
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return neg ? -n : n;
}
