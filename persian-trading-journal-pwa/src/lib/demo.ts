// ----- Demo data generator (marked with the tag "demo-data" so it can be cleared in one click) -----
import { computeDerived } from "./calc";
import { uid } from "./format";
import { DEFAULT_EMOTIONS, DEFAULT_MISTAKES, DEFAULT_SETUPS } from "./types";

export const DEMO_TAG = "demo-data";

const SYMS: { s: string; market: string; base: number; atr: number; dec: number; vol: number }[] = [
  { s: "EURUSD", market: "forex", base: 1.085, atr: 0.0035, dec: 5, vol: 0.5 },
  { s: "GBPUSD", market: "forex", base: 1.27, atr: 0.0045, dec: 5, vol: 0.4 },
  { s: "USDJPY", market: "forex", base: 150.2, atr: 0.45, dec: 3, vol: 0.3 },
  { s: "XAUUSD", market: "commodities", base: 2350, atr: 12, dec: 2, vol: 0.1 },
  { s: "US30", market: "indices", base: 39000, atr: 140, dec: 1, vol: 0.2 },
  { s: "NAS100", market: "indices", base: 18200, atr: 110, dec: 1, vol: 0.2 },
  { s: "BTCUSD", market: "crypto", base: 67000, atr: 900, dec: 1, vol: 0.05 },
  { s: "USDCAD", market: "forex", base: 1.36, atr: 0.004, dec: 5, vol: 0.4 },
];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function generateDemoTrades(userId: string, accountId: string, balance = 10000, count = 60): Record<string, unknown>[] {
  const rows: Record<string, unknown>[] = [];
  const risk = Math.max(10, Math.round(balance * 0.01));
  for (let i = 0; i < count; i++) {
    const sym = pick(SYMS);
    const long = Math.random() > 0.45;
    const dayOffset = Math.floor(rnd(0, 90));
    const d = new Date();
    d.setDate(d.getDate() - dayOffset);
    if (d.getDay() === 6 || d.getDay() === 0) d.setDate(d.getDate() - 2);
    d.setHours(Math.floor(rnd(7, 21)), Math.floor(rnd(0, 59)), 0, 0);
    const holdMin = Math.floor(rnd(15, 480));
    const exitD = new Date(d.getTime() + holdMin * 60000);
    const open = dayOffset === 0 && i % 9 === 0;

    const roll = Math.random();
    const followed = Math.random() > 0.25;
    const winProb = followed ? 0.6 : 0.35;
    let R: number;
    if (roll < 0.07) R = 0;
    else if (Math.random() < winProb) R = Math.round(rnd(0.8, 3.2) * 10) / 10;
    else R = -1;

    const entry = sym.base * (1 + rnd(-0.01, 0.01));
    const dir = long ? 1 : -1;
    const slDist = sym.atr;
    const sl = entry - dir * slDist;
    const tp = entry + dir * slDist * 2;
    const exit = entry + dir * slDist * R;
    const commission = Math.round(rnd(1, 6) * 10) / 10;
    const gross = Math.round(R * risk * 100) / 100;
    const base = {
      id: uid(),
      user_id: userId,
      account_id: accountId,
      symbol: sym.s,
      market: sym.market,
      direction: long ? "long" : "short",
      status: open ? "open" : "closed",
      order_type: pick(["market", "limit", "stop"]),
      timeframe: pick(["M5", "M15", "H1", "H4"]),
      session: pick(["asia", "london", "newyork", "overlap"]),
      market_condition: pick(["trend", "range", "breakout", "news"]),
      htf_bias: pick(["bullish", "bearish", "neutral"]),
      setup: pick(DEFAULT_SETUPS),
      grade: pick(["A+", "A", "B", "C"]),
      entry_time: d.toISOString(),
      exit_time: open ? null : exitD.toISOString(),
      entry_price: +entry.toFixed(sym.dec),
      exit_price: open ? null : +exit.toFixed(sym.dec),
      stop_loss: +sl.toFixed(sym.dec),
      take_profit: +tp.toFixed(sym.dec),
      volume: sym.vol,
      risk_percent: 1,
      risk_amount: risk,
      commission,
      swap: 0,
      gross_pnl: open ? null : gross,
      confidence: Math.ceil(rnd(0, 5)) || 3,
      emotion_before: pick(DEFAULT_EMOTIONS),
      emotion_after: open ? null : pick(DEFAULT_EMOTIONS),
      followed_plan: followed,
      checklist: {},
      mistake_tags: !followed || R < 0 ? (Math.random() > 0.5 ? [pick(DEFAULT_MISTAKES)] : []) : [],
      tags: [DEMO_TAG],
      reason: "نمونه: ورود بر اساس شکست سطح و تأیید کندل.",
      notes: "این معامله نمونه است.",
    };
    const derived = computeDerived(base as never);
    rows.push({ ...base, net_pnl: open ? null : derived.net_pnl, r_multiple: open ? null : derived.r_multiple, planned_rr: derived.planned_rr });
  }
  return rows;
}
