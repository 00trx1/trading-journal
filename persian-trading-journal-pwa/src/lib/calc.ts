// ----- Trading maths: derived fields, statistics, grouping, filtering -----
import type { Trade, ResultKind, CashTx, Account } from "./types";
import { isNum } from "./format";
import { dayKey, toDate, jMonthKey, weekStart, fmtJShort, jalaliMonthStart, jalaliYearStart, weekdayIndex } from "./jalali";
import { resolveSymbol, symbolSpec } from "./symbols";

export const BE_EPS = 0.005;

// ---------------------------------------------------------------- derived fields
/** Net P/L = gross − (commission + swap) */
export function calcNet(gross: number | null | undefined, commission = 0, swap = 0): number | null {
  if (!isNum(gross)) return null;
  return gross - ((commission || 0) + (swap || 0));
}
/** Actual R = net P/L / risk amount */
export function calcR(net: number | null | undefined, risk: number | null | undefined): number | null {
  if (!isNum(net) || !isNum(risk) || risk <= 0) return null;
  return net / risk;
}
/** Planned R:R = |TP − entry| / |entry − SL| */
export function calcPlannedRR(entry?: number | null, sl?: number | null, tp?: number | null): number | null {
  if (!isNum(entry) || !isNum(sl) || !isNum(tp)) return null;
  const risk = Math.abs(entry - sl);
  if (risk === 0) return null;
  return Math.abs(tp - entry) / risk;
}

export function computeDerived(t: {
  gross_pnl?: number | null;
  commission?: number | null;
  swap?: number | null;
  risk_amount?: number | null;
  entry_price?: number | null;
  stop_loss?: number | null;
  take_profit?: number | null;
}) {
  const net_pnl = calcNet(t.gross_pnl, t.commission ?? 0, t.swap ?? 0);
  return {
    net_pnl,
    r_multiple: calcR(net_pnl, t.risk_amount),
    planned_rr: calcPlannedRR(t.entry_price, t.stop_loss, t.take_profit),
  };
}

export function resultOf(t: Pick<Trade, "status" | "net_pnl">): ResultKind {
  if (t.status === "open") return "open";
  const n = t.net_pnl ?? 0;
  if (Math.abs(n) < BE_EPS) return "be";
  return n > 0 ? "win" : "loss";
}
export const RESULT_LABEL: Record<ResultKind, string> = { win: "سود", loss: "ضرر", be: "سر به سر", open: "باز" };

/** Estimated pips from prices (instrument-aware) */
export function estimatePips(symbol: string, entry: number, exit: number, dir: "long" | "short"): number {
  const { pip } = symbolSpec(resolveSymbol(symbol));
  const diff = dir === "long" ? exit - entry : entry - exit;
  return diff / pip;
}
/** Rough gross P/L estimate (assumes the account currency is USD). Always editable by the user. */
export function estimateGross(symbol: string, entry: number, exit: number, dir: "long" | "short", volume: number): number {
  const s = resolveSymbol(symbol);
  const { contract } = symbolSpec(s);
  const diff = dir === "long" ? exit - entry : entry - exit;
  let pnl = diff * volume * contract;
  if (s.kind === "forex" && s.base === "USD" && exit) pnl = pnl / exit;
  return pnl;
}

export function holdingMinutes(t: Pick<Trade, "entry_time" | "exit_time">): number | null {
  const a = toDate(t.entry_time);
  const b = toDate(t.exit_time);
  if (!a || !b) return null;
  return Math.max(0, (b.getTime() - a.getTime()) / 60000);
}

// ---------------------------------------------------------------- date ranges
export type RangePreset = "today" | "7d" | "30d" | "month" | "year" | "all" | "custom";
export const RANGE_LABEL: Record<RangePreset, string> = {
  today: "امروز",
  "7d": "۷ روز",
  "30d": "۳۰ روز",
  month: "این ماه",
  year: "امسال",
  all: "همه",
  custom: "سفارشی",
};

export function resolveRange(preset: RangePreset, from?: string, to?: string): { from: Date | null; to: Date | null } {
  const now = new Date();
  const sod = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (preset) {
    case "today":
      return { from: sod, to: null };
    case "7d":
      return { from: new Date(sod.getTime() - 6 * 86400000), to: null };
    case "30d":
      return { from: new Date(sod.getTime() - 29 * 86400000), to: null };
    case "month":
      return { from: jalaliMonthStart(now), to: null };
    case "year":
      return { from: jalaliYearStart(now), to: null };
    case "custom": {
      const f = from ? new Date(from + "T00:00:00") : null;
      const t = to ? new Date(to + "T23:59:59.999") : null;
      return { from: f, to: t };
    }
    default:
      return { from: null, to: null };
  }
}

// ---------------------------------------------------------------- filtering
export interface TradeFilter {
  accountId?: string; // "all" or id
  from?: Date | null;
  to?: Date | null;
  symbol?: string;
  setup?: string;
  direction?: string;
  tag?: string;
  market?: string;
  session?: string;
  result?: string;
  grade?: string;
  search?: string;
}

export function filterTrades(trades: Trade[], f: TradeFilter): Trade[] {
  const q = f.search?.trim().toLowerCase();
  return trades.filter((t) => {
    if (f.accountId && f.accountId !== "all" && t.account_id !== f.accountId) return false;
    const et = new Date(t.entry_time).getTime();
    if (f.from && et < f.from.getTime()) return false;
    if (f.to && et > f.to.getTime()) return false;
    if (f.symbol && resolveSymbol(t.symbol).norm !== f.symbol) return false;
    if (f.setup && t.setup !== f.setup) return false;
    if (f.direction && t.direction !== f.direction) return false;
    if (f.tag && !t.tags.includes(f.tag)) return false;
    if (f.market && t.market !== f.market) return false;
    if (f.session && t.session !== f.session) return false;
    if (f.grade && t.grade !== f.grade) return false;
    if (f.result && resultOf(t) !== f.result) return false;
    if (q) {
      const hay = [t.symbol, t.setup, t.notes, t.reason, t.lessons, t.mistakes, t.tags.join(" ")].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export const closedOnly = (trades: Trade[]) => trades.filter((t) => t.status === "closed" && isNum(t.net_pnl));

const sortTime = (t: Trade) => new Date(t.exit_time ?? t.entry_time).getTime();

// ---------------------------------------------------------------- equity curve
export interface EquityPoint {
  idx: number;
  time: number;
  label: string;
  equity: number;
  pnl: number;
  dd: number;
  ddPct: number;
  cumR: number;
}

export function equityCurve(closed: Trade[], initial: number): EquityPoint[] {
  const sorted = [...closed].sort((a, b) => sortTime(a) - sortTime(b));
  const pts: EquityPoint[] = [];
  let eq = initial;
  let peak = initial;
  let cumR = 0;
  pts.push({ idx: 0, time: sorted.length ? sortTime(sorted[0]) - 1 : Date.now(), label: "شروع", equity: eq, pnl: 0, dd: 0, ddPct: 0, cumR: 0 });
  sorted.forEach((t, i) => {
    eq += t.net_pnl ?? 0;
    cumR += t.r_multiple ?? 0;
    if (eq > peak) peak = eq;
    const dd = peak - eq;
    pts.push({
      idx: i + 1,
      time: sortTime(t),
      label: fmtJShort(new Date(sortTime(t))),
      equity: eq,
      pnl: t.net_pnl ?? 0,
      dd,
      ddPct: peak > 0 ? (dd / peak) * 100 : 0,
      cumR,
    });
  });
  return pts;
}

// ---------------------------------------------------------------- statistics
export interface Stats {
  total: number;
  closed: number;
  open: number;
  wins: number;
  losses: number;
  be: number;
  winRate: number | null;
  netPnl: number;
  grossProfit: number;
  grossLoss: number;
  profitFactor: number | null;
  expectancy: number | null;
  avgR: number | null;
  totalR: number;
  avgWin: number | null;
  avgLoss: number | null;
  payoff: number | null;
  maxDD: number;
  maxDDPct: number;
  recovery: number | null;
  maxWinStreak: number;
  maxLossStreak: number;
  avgHoldMin: number | null;
  commission: number;
  swap: number;
  best: Trade | null;
  worst: Trade | null;
  sharpe: number | null;
  sortino: number | null;
  longCount: number;
  shortCount: number;
  longWinRate: number | null;
  shortWinRate: number | null;
  longNet: number;
  shortNet: number;
  planAdherence: number | null;
  planAnswered: number;
  avgPlannedRR: number | null;
}

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

export function computeStats(trades: Trade[], initial = 0): Stats {
  const closed = closedOnly(trades);
  const sorted = [...closed].sort((a, b) => sortTime(a) - sortTime(b));
  const wins = sorted.filter((t) => resultOf(t) === "win");
  const losses = sorted.filter((t) => resultOf(t) === "loss");
  const be = sorted.filter((t) => resultOf(t) === "be");
  const grossProfit = wins.reduce((s, t) => s + (t.net_pnl ?? 0), 0);
  const grossLoss = losses.reduce((s, t) => s + (t.net_pnl ?? 0), 0);
  const netPnl = sorted.reduce((s, t) => s + (t.net_pnl ?? 0), 0);
  const curve = equityCurve(sorted, initial);
  let maxDD = 0;
  let maxDDPct = 0;
  curve.forEach((p) => {
    if (p.dd > maxDD) maxDD = p.dd;
    if (p.ddPct > maxDDPct) maxDDPct = p.ddPct;
  });

  let ws = 0, ls = 0, maxWs = 0, maxLs = 0;
  sorted.forEach((t) => {
    const r = resultOf(t);
    if (r === "win") { ws++; ls = 0; } else if (r === "loss") { ls++; ws = 0; } else { ws = 0; ls = 0; }
    maxWs = Math.max(maxWs, ws);
    maxLs = Math.max(maxLs, ls);
  });

  const nets = sorted.map((t) => t.net_pnl ?? 0);
  const mean = avg(nets);
  let sharpe: number | null = null;
  let sortino: number | null = null;
  if (mean !== null && nets.length > 2) {
    const sd = Math.sqrt(nets.reduce((s, x) => s + (x - mean) ** 2, 0) / (nets.length - 1));
    sharpe = sd > 0 ? mean / sd : null;
    const neg = nets.filter((x) => x < 0);
    const dsd = neg.length ? Math.sqrt(neg.reduce((s, x) => s + x * x, 0) / nets.length) : 0;
    sortino = dsd > 0 ? mean / dsd : null;
  }

  const rs = sorted.map((t) => t.r_multiple).filter(isNum);
  const holds = sorted.map(holdingMinutes).filter(isNum);
  const longs = sorted.filter((t) => t.direction === "long");
  const shorts = sorted.filter((t) => t.direction === "short");
  const wr = (arr: Trade[]) => (arr.length ? (arr.filter((t) => resultOf(t) === "win").length / arr.length) * 100 : null);
  const answered = sorted.filter((t) => t.followed_plan !== null && t.followed_plan !== undefined);
  const planned = sorted.map((t) => t.planned_rr).filter(isNum);

  const avgWin = avg(wins.map((t) => t.net_pnl ?? 0));
  const avgLoss = avg(losses.map((t) => t.net_pnl ?? 0));

  return {
    total: trades.length,
    closed: sorted.length,
    open: trades.filter((t) => t.status === "open").length,
    wins: wins.length,
    losses: losses.length,
    be: be.length,
    winRate: sorted.length ? (wins.length / sorted.length) * 100 : null,
    netPnl,
    grossProfit,
    grossLoss,
    profitFactor: sorted.length === 0 ? null : grossLoss === 0 ? (grossProfit > 0 ? Infinity : null) : grossProfit / Math.abs(grossLoss),
    expectancy: mean,
    avgR: avg(rs),
    totalR: rs.reduce((s, x) => s + x, 0),
    avgWin,
    avgLoss,
    payoff: avgWin !== null && avgLoss !== null && avgLoss !== 0 ? avgWin / Math.abs(avgLoss) : null,
    maxDD,
    maxDDPct,
    recovery: maxDD > 0 ? netPnl / maxDD : null,
    maxWinStreak: maxWs,
    maxLossStreak: maxLs,
    avgHoldMin: avg(holds),
    commission: sorted.reduce((s, t) => s + (t.commission || 0), 0),
    swap: sorted.reduce((s, t) => s + (t.swap || 0), 0),
    best: sorted.length ? sorted.reduce((a, b) => ((b.net_pnl ?? 0) > (a.net_pnl ?? 0) ? b : a)) : null,
    worst: sorted.length ? sorted.reduce((a, b) => ((b.net_pnl ?? 0) < (a.net_pnl ?? 0) ? b : a)) : null,
    sharpe,
    sortino,
    longCount: longs.length,
    shortCount: shorts.length,
    longWinRate: wr(longs),
    shortWinRate: wr(shorts),
    longNet: longs.reduce((s, t) => s + (t.net_pnl ?? 0), 0),
    shortNet: shorts.reduce((s, t) => s + (t.net_pnl ?? 0), 0),
    planAdherence: answered.length ? (answered.filter((t) => t.followed_plan).length / answered.length) * 100 : null,
    planAnswered: answered.length,
    avgPlannedRR: avg(planned),
  };
}

// ---------------------------------------------------------------- grouping
export interface GroupRow {
  key: string;
  label: string;
  n: number;
  wins: number;
  net: number;
  winRate: number;
  avgR: number | null;
  avgNet: number;
}

export function groupBy(trades: Trade[], keyFn: (t: Trade) => string | null | undefined, labelFn?: (k: string) => string): GroupRow[] {
  const map = new Map<string, Trade[]>();
  closedOnly(trades).forEach((t) => {
    const k = keyFn(t);
    if (k === null || k === undefined || k === "") return;
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(t);
  });
  const rows: GroupRow[] = [];
  map.forEach((arr, key) => {
    const wins = arr.filter((t) => resultOf(t) === "win").length;
    const net = arr.reduce((s, t) => s + (t.net_pnl ?? 0), 0);
    rows.push({
      key,
      label: labelFn ? labelFn(key) : key,
      n: arr.length,
      wins,
      net,
      winRate: (wins / arr.length) * 100,
      avgR: avg(arr.map((t) => t.r_multiple).filter(isNum)),
      avgNet: net / arr.length,
    });
  });
  return rows.sort((a, b) => b.net - a.net);
}

export const bySymbol = (trades: Trade[]) => groupBy(trades, (t) => resolveSymbol(t.symbol).norm || t.symbol);

export function byWeekday(trades: Trade[]): GroupRow[] {
  return groupBy(trades, (t) => String(weekdayIndex(new Date(t.entry_time))));
}
export function byHour(trades: Trade[]): GroupRow[] {
  return groupBy(trades, (t) => String(new Date(t.entry_time).getHours()));
}

export interface PeriodRow {
  key: string;
  label: string;
  net: number;
  n: number;
}
export function periodSeries(trades: Trade[], kind: "day" | "week" | "month"): PeriodRow[] {
  const map = new Map<string, PeriodRow & { t: number }>();
  closedOnly(trades).forEach((t) => {
    const d = new Date(t.exit_time ?? t.entry_time);
    let key: string, label: string;
    if (kind === "day") {
      key = dayKey(d);
      label = fmtJShort(d);
    } else if (kind === "week") {
      const ws = weekStart(d);
      key = dayKey(ws);
      label = fmtJShort(ws);
    } else {
      const m = jMonthKey(d);
      key = m.key;
      label = m.label;
    }
    const cur = map.get(key) ?? { key, label, net: 0, n: 0, t: d.getTime() };
    cur.net += t.net_pnl ?? 0;
    cur.n++;
    cur.t = Math.min(cur.t, d.getTime());
    map.set(key, cur);
  });
  return [...map.values()].sort((a, b) => a.t - b.t);
}

export function dayMap(trades: Trade[]): Record<string, { net: number; n: number; open: number }> {
  const out: Record<string, { net: number; n: number; open: number }> = {};
  trades.forEach((t) => {
    const k = dayKey(t.entry_time);
    const c = out[k] ?? { net: 0, n: 0, open: 0 };
    c.n++;
    if (t.status === "open") c.open++;
    else c.net += t.net_pnl ?? 0;
    out[k] = c;
  });
  return out;
}

export function rHistogram(trades: Trade[]): { label: string; n: number; from: number }[] {
  const rs = closedOnly(trades).map((t) => t.r_multiple).filter(isNum);
  const step = 0.5, min = -3, max = 5;
  const bins: { label: string; n: number; from: number }[] = [];
  for (let v = min; v < max; v += step) bins.push({ from: v, n: 0, label: `${v}` });
  rs.forEach((r) => {
    const c = Math.min(max - step, Math.max(min, r));
    const i = Math.min(bins.length - 1, Math.floor((c - min) / step));
    bins[i].n++;
  });
  return bins;
}

export function mistakeCosts(trades: Trade[]): { tag: string; count: number; net: number }[] {
  const map = new Map<string, { tag: string; count: number; net: number }>();
  closedOnly(trades).forEach((t) => {
    t.mistake_tags.forEach((tag) => {
      const c = map.get(tag) ?? { tag, count: 0, net: 0 };
      c.count++;
      c.net += t.net_pnl ?? 0;
      map.set(tag, c);
    });
  });
  return [...map.values()].sort((a, b) => b.count - a.count);
}

// ---------------------------------------------------------------- balance
export function accountBalance(account: Account, trades: Trade[], cash: CashTx[]): number {
  const net = trades
    .filter((t) => t.account_id === account.id && t.status === "closed")
    .reduce((s, t) => s + (t.net_pnl ?? 0), 0);
  const c = cash
    .filter((x) => x.account_id === account.id)
    .reduce((s, x) => s + (x.type === "deposit" ? x.amount : -x.amount), 0);
  return Number(account.initial_balance) + c + net;
}
