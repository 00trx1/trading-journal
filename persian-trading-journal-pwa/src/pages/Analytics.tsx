import { useMemo, useState, type ReactNode } from "react";
import { useAccounts, useScopedTrades } from "../hooks/data";
import { useUI } from "../store/ui";
import { bySymbol, byHour, byWeekday, closedOnly, computeStats, equityCurve, groupBy, mistakeCosts, periodSeries, rHistogram, type GroupRow } from "../lib/calc";
import { fmtDuration, fmtNum, fmtPF, fmtPct, fmtR, fmtSigned, isNum, pnlColor, toFa } from "../lib/format";
import { resolveSymbol } from "../lib/symbols";
import { buildInsights } from "../lib/insights";
import { WEEKDAYS } from "../lib/jalali";
import { MARKETS, SESSIONS } from "../lib/types";
import { AccountSwitcher, RangeFilter } from "../components/Filters";
import { Card, Chip, Empty, ErrorBox, PageHeader, SectionTitle, Select, Skeleton } from "../components/ui";
import { CumRChart, DonutWL, DrawdownChart, EquityChart, GroupBars, HBars, HeatGrid, Histogram, NoData, PlannedVsActual, PnlBars } from "../components/Charts";
import { SymbolLabel } from "../components/SymbolLogo";
import { TradeCalendar } from "../components/Calendar";
import { Icon } from "../components/icons";
import { cn } from "../utils/cn";
import { faError } from "../lib/supabase";
import type { Trade } from "../lib/types";

type Tab = "overview" | "perf" | "time" | "psy" | "cal";
const TABS: [Tab, string][] = [
  ["overview", "نمای کلی"],
  ["perf", "عملکرد"],
  ["time", "زمان"],
  ["psy", "روانشناسی"],
  ["cal", "تقویم"],
];

function Kpi({ label, value, tone, sub }: { label: string; value: ReactNode; tone?: string; sub?: string }) {
  return (
    <div className="glass p-3 animate-fade-up">
      <div className="text-[11px] text-muted mb-0.5">{label}</div>
      <div className={cn("text-[16px] font-extrabold", tone)} dir="ltr" style={{ textAlign: "right" }}>
        {value}
      </div>
      {sub && <div className="text-[10px] text-muted mt-0.5" dir="ltr" style={{ textAlign: "right" }}>{sub}</div>}
    </div>
  );
}

function GroupTable({ rows, render }: { rows: GroupRow[]; render?: (r: GroupRow) => ReactNode }) {
  if (!rows.length) return <NoData />;
  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-[12px]">
        <thead>
          <tr className="text-muted text-right">
            <th className="font-medium py-2 pr-1">مورد</th>
            <th className="font-medium">تعداد</th>
            <th className="font-medium">نرخ برد</th>
            <th className="font-medium">میانگین R</th>
            <th className="font-medium text-left pl-1">سود/زیان</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-white/5">
              <td className="py-2.5 pr-1 font-semibold">{render ? render(r) : r.label}</td>
              <td className="text-center">{toFa(r.n)}</td>
              <td className="text-center">{fmtPct(r.winRate, 0)}</td>
              <td className={cn("text-center", pnlColor(r.avgR))} dir="ltr">
                {fmtR(r.avgR)}
              </td>
              <td className={cn("text-left pl-1 font-bold", pnlColor(r.net))} dir="ltr">
                {fmtSigned(r.net)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Analytics() {
  const [tab, setTab] = useState<Tab>("overview");
  const [showFilters, setShowFilters] = useState(false);
  const [loc, setLoc] = useState({ symbol: "", setup: "", direction: "", tag: "", market: "", session: "" });
  const [period, setPeriod] = useState<"day" | "week" | "month">("month");

  const extra = useMemo(() => {
    const e: Record<string, string> = {};
    Object.entries(loc).forEach(([k, v]) => v && (e[k] = v));
    return e;
  }, [loc]);
  const { trades, isLoading, error, refetch, data: allTrades } = useScopedTrades(extra);
  const { data: accounts = [] } = useAccounts();
  const { accountId } = useUI();

  const scope = accountId === "all" ? accounts : accounts.filter((a) => a.id === accountId);
  const initial = scope.reduce((s, a) => s + Number(a.initial_balance), 0);
  const currencies = [...new Set(scope.map((a) => a.currency))];
  const cur = currencies.length === 1 ? currencies[0] : "";

  const closed = useMemo(() => closedOnly(trades), [trades]);
  const st = useMemo(() => computeStats(trades, initial), [trades, initial]);
  const curve = useMemo(() => equityCurve(closed, initial), [closed, initial]);
  const insights = useMemo(() => buildInsights(trades, cur), [trades, cur]);

  const symbols = useMemo(() => bySymbol(trades), [trades]);
  const setups = useMemo(() => groupBy(trades, (t) => t.setup || "بدون ستاپ"), [trades]);
  const weekdays = useMemo(() => byWeekday(trades), [trades]);
  const hours = useMemo(() => byHour(trades), [trades]);
  const sessions = useMemo(() => groupBy(trades, (t) => t.session, (k) => SESSIONS[k] ?? k), [trades]);
  const emotions = useMemo(() => groupBy(trades, (t) => t.emotion_before), [trades]);
  const emotionsAfter = useMemo(() => groupBy(trades, (t) => t.emotion_after), [trades]);
  const confidence = useMemo(() => groupBy(trades, (t) => (t.confidence ? String(t.confidence) : null), (k) => "★".repeat(+k)).sort((a, b) => a.key.localeCompare(b.key)), [trades]);
  const plan = useMemo(() => groupBy(trades, (t) => (t.followed_plan === null ? null : t.followed_plan ? "yes" : "no"), (k) => (k === "yes" ? "پایبند به پلان" : "بدون پایبندی")), [trades]);
  const mistakes = useMemo(() => mistakeCosts(trades), [trades]);
  const periodRows = useMemo(() => periodSeries(trades, period), [trades, period]);
  const scatter = useMemo(() => closed.filter((t) => isNum(t.planned_rr) && isNum(t.r_multiple)).map((t) => ({ planned: t.planned_rr as number, actual: t.r_multiple as number })), [closed]);
  const hist = useMemo(() => rHistogram(trades), [trades]);

  const weekdayRows = useMemo(() => Array.from({ length: 7 }, (_, i) => weekdays.find((r) => +r.key === i) ?? { key: String(i), label: "", n: 0, wins: 0, net: 0, winRate: 0, avgR: null, avgNet: 0 }).map((r, i) => ({ ...r, label: WEEKDAYS[i] })), [weekdays]);
  const hourCells = useMemo(() => Array.from({ length: 24 }, (_, h) => { const r = hours.find((x) => +x.key === h); return { key: String(h), label: String(h).padStart(2, "0"), net: r?.net ?? 0, n: r?.n ?? 0 }; }), [hours]);

  const opts = useMemo(() => {
    const src = allTrades ?? [];
    return {
      symbols: [...new Set(src.map((t) => resolveSymbol(t.symbol).norm))].sort(),
      setups: [...new Set(src.map((t) => t.setup).filter((x): x is string => !!x))],
      tags: [...new Set(src.flatMap((t) => t.tags))].filter((x) => x !== "demo-data"),
    };
  }, [allTrades]);
  const activeFilters = Object.values(loc).filter(Boolean).length;
  const setL = (k: keyof typeof loc, v: string) => setLoc((p) => ({ ...p, [k]: v }));

  if (error) return <ErrorBox message={faError(error)} onRetry={() => refetch()} />;

  const symLabel = (r: GroupRow) => <SymbolLabel symbol={r.key} size={24} className="text-[12px]" />;

  return (
    <div className="space-y-4">
      <PageHeader title="آمار و تحلیل" subtitle="گزارش کامل عملکرد معاملاتی" left={<AccountSwitcher />} />
      <RangeFilter />
      <div className="flex items-center justify-between">
        <Chip active={showFilters || activeFilters > 0} onClick={() => setShowFilters((s) => !s)}>
          <Icon name="filter" size={14} /> فیلترهای بیشتر {activeFilters > 0 && `(${toFa(activeFilters)})`}
        </Chip>
        {activeFilters > 0 && (
          <button className="text-[12px] text-accent" onClick={() => setLoc({ symbol: "", setup: "", direction: "", tag: "", market: "", session: "" })}>
            پاک کردن
          </button>
        )}
      </div>
      {showFilters && (
        <div className="glass p-3 grid grid-cols-2 gap-3">
          <Select value={loc.symbol} onChange={(e) => setL("symbol", e.target.value)}>
            <option value="">همه نمادها</option>
            {opts.symbols.map((s) => <option key={s}>{s}</option>)}
          </Select>
          <Select value={loc.setup} onChange={(e) => setL("setup", e.target.value)}>
            <option value="">همه ستاپ‌ها</option>
            {opts.setups.map((s) => <option key={s}>{s}</option>)}
          </Select>
          <Select value={loc.direction} onChange={(e) => setL("direction", e.target.value)}>
            <option value="">خرید و فروش</option>
            <option value="long">خرید</option>
            <option value="short">فروش</option>
          </Select>
          <Select value={loc.tag} onChange={(e) => setL("tag", e.target.value)}>
            <option value="">همه برچسب‌ها</option>
            {opts.tags.map((s) => <option key={s}>{s}</option>)}
          </Select>
          <Select value={loc.market} onChange={(e) => setL("market", e.target.value)}>
            <option value="">همه بازارها</option>
            {Object.entries(MARKETS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Select value={loc.session} onChange={(e) => setL("session", e.target.value)}>
            <option value="">همه سشن‌ها</option>
            {Object.entries(SESSIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sticky top-0 z-20 py-2 bg-[#04130c]/80 backdrop-blur-md">
        {TABS.map(([k, l]) => (
          <Chip key={k} active={tab === k} onClick={() => setTab(k)} className="!min-h-[42px] px-4">
            {l}
          </Chip>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-60" />
        </div>
      ) : closed.length === 0 && tab !== "cal" ? (
        <Empty icon="chart" title="هنوز داده‌ای برای تحلیل وجود ندارد" text="پس از ثبت معاملات بسته شده، نمودارها و تحلیل‌ها اینجا نمایش داده می‌شوند." />
      ) : (
        <>
          {tab === "overview" && (
            <div className="space-y-4">
              <Card strong>
                <SectionTitle>
                  <span className="inline-flex items-center gap-2">
                    <Icon name="bulb" size={18} className="text-amber-300" /> خلاصه هوشمند
                  </span>
                </SectionTitle>
                {insights.length === 0 ? (
                  <div className="text-[13px] text-muted">برای تولید تحلیل هوشمند حداقل ۳ معامله بسته لازم است.</div>
                ) : (
                  <ul className="space-y-2.5">
                    {insights.map((i, idx) => (
                      <li key={idx} className="flex gap-2.5 text-[13px] leading-7">
                        <span className={cn("mt-2 w-2 h-2 rounded-full shrink-0", i.tone === "good" ? "bg-emerald-400" : i.tone === "bad" ? "bg-rose-400" : "bg-cyan-300")} />
                        <span>{i.text}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <div className="grid grid-cols-2 gap-2.5">
                <Kpi label="سود/زیان خالص" value={`${fmtSigned(st.netPnl)} ${cur}`} tone={pnlColor(st.netPnl)} />
                <Kpi label="نرخ برد" value={fmtPct(st.winRate, 1)} />
                <Kpi label="پروفیت فاکتور" value={fmtPF(st.profitFactor)} tone={(st.profitFactor ?? 0) >= 1 ? "text-emerald-400" : "text-rose-400"} />
                <Kpi label="امید ریاضی" value={fmtSigned(st.expectancy)} tone={pnlColor(st.expectancy)} />
                <Kpi label="میانگین R" value={fmtR(st.avgR)} tone={pnlColor(st.avgR)} />
                <Kpi label="مجموع R" value={fmtR(st.totalR)} tone={pnlColor(st.totalR)} />
                <Kpi label="میانگین سود" value={fmtSigned(st.avgWin)} tone="text-emerald-400" />
                <Kpi label="میانگین ضرر" value={fmtSigned(st.avgLoss)} tone="text-rose-400" />
                <Kpi label="نسبت سود به ضرر (Payoff)" value={fmtNum(st.payoff, 2)} />
                <Kpi label="حداکثر افت سرمایه" value={fmtNum(st.maxDD)} tone="text-rose-400" sub={fmtPct(st.maxDDPct, 1)} />
                <Kpi label="فاکتور بازیابی" value={fmtNum(st.recovery, 2)} />
                <Kpi label="بیشترین برد / باخت متوالی" value={`${st.maxWinStreak} / ${st.maxLossStreak}`} />
                <Kpi label="میانگین زمان نگهداری" value={<span dir="rtl">{fmtDuration(st.avgHoldMin)}</span>} />
                <Kpi label="تعداد معاملات" value={`${st.closed} (+${st.open} باز)`} />
                <Kpi label="کمیسیون / سواپ" value={`${fmtNum(st.commission)} / ${fmtNum(st.swap)}`} />
                <Kpi label="شارپ / سورتینو" value={`${fmtNum(st.sharpe, 2)} / ${fmtNum(st.sortino, 2)}`} />
                <Kpi label="بهترین معامله" value={fmtSigned(st.best?.net_pnl)} tone="text-emerald-400" sub={st.best?.symbol} />
                <Kpi label="بدترین معامله" value={fmtSigned(st.worst?.net_pnl)} tone="text-rose-400" sub={st.worst?.symbol} />
              </div>

              <Card>
                <SectionTitle>منحنی سرمایه</SectionTitle>
                <EquityChart points={curve} showAxes height={220} />
              </Card>
              <Card>
                <SectionTitle>افت سرمایه (Underwater)</SectionTitle>
                <DrawdownChart points={curve} />
              </Card>
              <Card>
                <SectionTitle>منحنی R تجمعی</SectionTitle>
                <CumRChart points={curve} />
              </Card>
              <Card>
                <SectionTitle>سود / ضرر / سر به سر</SectionTitle>
                <DonutWL wins={st.wins} losses={st.losses} be={st.be} />
              </Card>
            </div>
          )}

          {tab === "perf" && (
            <div className="space-y-4">
              <Card>
                <SectionTitle
                  action={
                    <div className="flex gap-1.5">
                      {([["day", "روزانه"], ["week", "هفتگی"], ["month", "ماهانه"]] as const).map(([k, l]) => (
                        <button key={k} onClick={() => setPeriod(k)} className={cn("px-3 min-h-[34px] rounded-full text-[12px] border", period === k ? "bg-emerald-400/20 border-emerald-400 text-emerald-200" : "border-white/10 text-muted")}>
                          {l}
                        </button>
                      ))}
                    </div>
                  }
                >
                  سود و زیان دوره‌ای
                </SectionTitle>
                <PnlBars rows={period === "day" ? periodRows.slice(-30) : periodRows.slice(-26)} height={200} />
              </Card>

              <Card>
                <SectionTitle>سود/زیان بر اساس نماد</SectionTitle>
                <HBars rows={symbols.map((r) => ({ key: r.key, label: symLabel(r), value: r.net, sub: `${toFa(r.n)} معامله • نرخ برد ${fmtPct(r.winRate, 0)}` }))} />
              </Card>
              <Card>
                <SectionTitle>جدول نمادها</SectionTitle>
                <GroupTable rows={symbols} render={symLabel} />
              </Card>

              <Card>
                <SectionTitle>سود/زیان بر اساس ستاپ</SectionTitle>
                <GroupBars rows={setups} height={190} />
                <div className="mt-3">
                  <GroupTable rows={setups} />
                </div>
              </Card>

              <Card>
                <SectionTitle>خرید در برابر فروش</SectionTitle>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { l: "▲ خرید", c: st.longCount, w: st.longWinRate, n: st.longNet, tone: "text-emerald-400" },
                    { l: "▼ فروش", c: st.shortCount, w: st.shortWinRate, n: st.shortNet, tone: "text-rose-400" },
                  ].map((x) => (
                    <div key={x.l} className="rounded-2xl bg-black/25 p-3 text-center">
                      <div className={cn("font-bold", x.tone)}>{x.l}</div>
                      <div className={cn("text-xl font-extrabold mt-1", pnlColor(x.n))} dir="ltr">{fmtSigned(x.n)}</div>
                      <div className="text-[12px] text-muted mt-1">{toFa(x.c)} معامله • برد {fmtPct(x.w, 0)}</div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card>
                <SectionTitle>توزیع R معاملات</SectionTitle>
                <Histogram bins={hist} />
              </Card>
              <Card>
                <SectionTitle>R:R برنامه در برابر R واقعی</SectionTitle>
                <PlannedVsActual data={scatter} />
                <div className="text-[11px] text-muted mt-2 text-center">میانگین R:R برنامه: {st.avgPlannedRR === null ? "—" : `1:${fmtNum(st.avgPlannedRR, 2)}`} • میانگین R واقعی: {fmtR(st.avgR)}</div>
              </Card>
            </div>
          )}

          {tab === "time" && (
            <div className="space-y-4">
              <Card>
                <SectionTitle>سود/زیان بر اساس روز هفته</SectionTitle>
                <GroupBars rows={weekdayRows} height={190} />
              </Card>
              <Card>
                <SectionTitle>سود/زیان بر اساس ساعت ورود</SectionTitle>
                <HeatGrid cells={hourCells} cols={6} />
                <div className="text-[11px] text-muted mt-2 text-center">ساعت‌ها به وقت محلی دستگاه شما هستند.</div>
              </Card>
              <Card>
                <SectionTitle>سشن‌های معاملاتی</SectionTitle>
                <GroupBars rows={sessions} height={170} />
                <div className="mt-3">
                  <GroupTable rows={sessions} />
                </div>
              </Card>
            </div>
          )}

          {tab === "psy" && (
            <div className="space-y-4">
              <Card>
                <SectionTitle>احساس قبل از ورود</SectionTitle>
                <GroupBars rows={emotions} height={190} />
                <div className="mt-3"><GroupTable rows={emotions} /></div>
              </Card>
              {emotionsAfter.length > 0 && (
                <Card>
                  <SectionTitle>احساس بعد از خروج</SectionTitle>
                  <GroupTable rows={emotionsAfter} />
                </Card>
              )}
              <Card>
                <SectionTitle>سطح اطمینان</SectionTitle>
                <GroupBars rows={confidence} height={170} />
                <div className="mt-3"><GroupTable rows={confidence} /></div>
              </Card>
              <Card>
                <SectionTitle>پایبندی به پلان</SectionTitle>
                <GroupTable rows={plan} />
                {plan.length === 2 && (() => {
                  const no = plan.find((p) => p.key === "no")!;
                  return no.net < 0 ? <div className="mt-3 rounded-2xl bg-rose-500/10 border border-rose-400/25 text-rose-200 text-[13px] p-3 leading-7">نقض پلان تا امروز <b dir="ltr">{fmtNum(Math.abs(no.net))} {cur}</b> برایتان هزینه داشته است.</div> : null;
                })()}
                <div className="text-[12px] text-muted mt-3">پایبندی کلی: {fmtPct(st.planAdherence, 0)} ({toFa(st.planAnswered)} معامله پاسخ داده‌شده)</div>
              </Card>
              <Card>
                <SectionTitle>تحلیل اشتباهات</SectionTitle>
                {mistakes.length === 0 ? (
                  <NoData text="هنوز اشتباهی ثبت نشده است" />
                ) : (
                  <HBars
                    rows={mistakes.map((m) => ({ key: m.tag, label: <span className="text-[13px] font-semibold">{m.tag}</span>, value: m.net, sub: `${toFa(m.count)} بار تکرار` }))}
                  />
                )}
              </Card>
            </div>
          )}

          {tab === "cal" && <TradeCalendar trades={trades as Trade[]} />}
        </>
      )}
    </div>
  );
}
