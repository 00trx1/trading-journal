// ----- Symbol normalisation + classification (data lives in symbolMap.ts) -----
import {
  CURRENCY_FLAG,
  SYMBOL_ALIASES,
  INDEX_MAP,
  METALS,
  ENERGY,
  CRYPTO_TICKERS,
  CRYPTO_QUOTES,
  CONTRACT_SIZE,
  type IndexInfo,
} from "./symbolMap";
import { COIN_SVG } from "./cryptoData";

export type SymbolKind = "forex" | "metal" | "energy" | "index" | "crypto" | "stock";

export interface ResolvedSymbol {
  raw: string;
  norm: string; // normalised canonical name, e.g. EURUSD
  kind: SymbolKind;
  base?: string;
  quote?: string;
  flags: string[]; // flag codes (forex: [base, quote])
  coin?: string; // lowercase ticker when an icon exists
  metal?: "gold" | "silver" | "platinum" | "palladium";
  energy?: "oil" | "gas";
  index?: IndexInfo;
  badge?: "usd" | "usdt" | null;
  initials: string;
  /** suggested value for the "market" select */
  market: string;
  title?: string;
}

const KNOWN_BASES = new Set<string>([
  ...Object.keys(CURRENCY_FLAG),
  ...Object.keys(METALS),
  ...CRYPTO_TICKERS,
]);

/** EUR/USD, eurusd, EURUSDm, EURUSD.pro, XAUUSD#, EURUSD_i, EURUSD-ECN → EURUSD */
export function normalizeSymbol(raw: string): string {
  let s = (raw || "").trim().replace(/[\s/\\]/g, "");
  const lowerSuffix = s.match(/^([A-Z0-9]{5,})([a-z]{1,4})$/); // EURUSDm / EURUSDpro
  if (lowerSuffix) s = lowerSuffix[1];
  s = s.toUpperCase().replace(/[#!?*+$]+$/g, "");
  const pair = s.match(/^([A-Z0-9]{2,6})[-_.]([A-Z]{3,4})$/);
  if (pair && KNOWN_BASES.has(pair[1])) s = pair[1] + pair[2];
  else s = s.replace(/[._-].*$/, "");
  return SYMBOL_ALIASES[s] ?? s;
}

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const PALETTE = ["#0ea5e9", "#8b5cf6", "#ec4899", "#f59e0b", "#14b8a6", "#6366f1", "#ef4444", "#22c55e", "#f97316", "#06b6d4"];
export function hashColor(s: string): string {
  return PALETTE[hashStr(s) % PALETTE.length];
}

const cache = new Map<string, ResolvedSymbol>();

export function resolveSymbol(raw: string): ResolvedSymbol {
  const key = raw || "";
  const hit = cache.get(key);
  if (hit) return hit;
  const r = resolveUncached(key);
  if (cache.size > 500) cache.clear();
  cache.set(key, r);
  return r;
}

function resolveUncached(raw: string): ResolvedSymbol {
  const s = normalizeSymbol(raw);
  const base: ResolvedSymbol = {
    raw,
    norm: s,
    kind: "stock",
    flags: [],
    initials: (s.replace(/[^A-Z0-9]/g, "").slice(0, 2) || "?").toUpperCase(),
    market: "stocks",
  };
  if (!s) return { ...base, initials: "?" };

  // indices
  if (INDEX_MAP[s]) {
    const idx = INDEX_MAP[s];
    return { ...base, kind: "index", index: idx, flags: [idx.flag], market: "indices", title: idx.name };
  }
  // metals  (XAUUSD, XAUEUR …)
  const m = s.match(/^(XAU|XAG|XPT|XPD)([A-Z]{3})?([A-Z]{0,4})$/);
  if (m && (!m[2] || CURRENCY_FLAG[m[2]])) {
    const info = METALS[m[1]];
    const quote = m[2] || "USD";
    return {
      ...base,
      kind: "metal",
      metal: info.kind,
      base: m[1],
      quote,
      flags: [CURRENCY_FLAG[quote] ?? "us"],
      market: "commodities",
      title: info.name,
    };
  }
  // energy
  for (const e of Object.keys(ENERGY)) {
    if (s === e || s.startsWith(e)) {
      return { ...base, kind: "energy", energy: ENERGY[e].kind, market: "commodities", title: ENERGY[e].name };
    }
  }
  // forex
  const f = s.match(/^([A-Z]{3})([A-Z]{3})([A-Z]{0,4})$/);
  if (f && CURRENCY_FLAG[f[1]] && CURRENCY_FLAG[f[2]]) {
    return {
      ...base,
      kind: "forex",
      base: f[1],
      quote: f[2],
      flags: [CURRENCY_FLAG[f[1]], CURRENCY_FLAG[f[2]]],
      market: "forex",
      norm: f[1] + f[2],
    };
  }
  // crypto
  for (const t of CRYPTO_TICKERS) {
    if (s.startsWith(t)) {
      const rest = s.slice(t.length);
      if (CRYPTO_QUOTES.includes(rest)) {
        const coin = t.toLowerCase();
        const badge = rest === "USD" ? "usd" : rest.startsWith("USD") ? "usdt" : null;
        return {
          ...base,
          kind: "crypto",
          base: t,
          quote: rest || undefined,
          coin: COIN_SVG[coin] ? coin : undefined,
          badge,
          market: "crypto",
          initials: t.slice(0, 2),
        };
      }
    }
  }
  return base;
}

/** Contract size & pip size used by the (optional) P/L estimate helper */
export function symbolSpec(sym: ResolvedSymbol): { contract: number; pip: number } {
  switch (sym.kind) {
    case "forex":
      return { contract: CONTRACT_SIZE.forex, pip: sym.quote === "JPY" ? 0.01 : 0.0001 };
    case "metal":
      return {
        contract: CONTRACT_SIZE[sym.metal ?? "gold"],
        pip: sym.metal === "gold" ? 0.1 : sym.metal === "silver" ? 0.01 : 0.1,
      };
    case "energy":
      return { contract: sym.energy === "gas" ? CONTRACT_SIZE.gas : CONTRACT_SIZE.oil, pip: 0.01 };
    case "index":
      return { contract: CONTRACT_SIZE.index, pip: 1 };
    case "crypto":
      return { contract: CONTRACT_SIZE.crypto, pip: 1 };
    default:
      return { contract: CONTRACT_SIZE.stock, pip: 0.01 };
  }
}
