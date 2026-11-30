import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAccounts, useCash, useFirstImageMap, useScopedTrades, useSettings, useTrades } from "../hooks/data";
import { useUI } from "../store/ui";
import { accountBalance, bySymbol, closedOnly, computeStats, equityCurve, filterTrades, periodSeries, resolveRange } from "../lib/calc";
import { fmtMoney, fmtNum, fmtPF, fmtPct, fmtR, fmtSigned, pnlColor, toFa } from "../lib/format";
import { dayKey } from "../lib/jalali";
import { AccountSwitcher, RangeFilter } from "../components/Filters";
import { Card, Empty, ErrorBox, PageHeader, SectionTitle, Skeleton } from "../components/ui";
import { EquityChart, PnlBars } from "../components/Charts";
import { SymbolLogo } from "../components/SymbolLogo";
import { TradeCard } from "../components/TradeCard";
import { Icon } from "../components/icons";
import { cn } from "../utils/cn";
import { faError } from "../lib/supabase";

function Stat({ label, value, tone, sub }: { label: string; value: React.ReactNode; tone?: string; sub?: string }) {
  return (
    <div className="glass p-3.5 min-h-[78px] animate-fade-up">
      <div className="text-[12px] text-muted mb-1">{label}</div>
      <div className={cn("text-[18px] font-extrabold leading-tight", tone)} dir="ltr" style={{ textAlign: "right" }}>
        {value}
      </div>
      {sub && <div className="text-[11px] text-muted mt-0.5">{sub}</div>}
    </div>
  );
}

export default function Dashboard() {
  const nav = useNavigate();
  const { data: accounts = [] } = useAccounts();
  const { data: cash = [] } = useCash();
  const all = useTrades();
  const { trades, isLoading, error } = useScopedTrades();
  const images = useFirstImageMap();
  const { settings } = useSettings();
  const { accountId, range, from, to } = useUI();

  const scope = useMemo(() => (accountId === "all" ? accounts : accounts.filter((a) => a.id === accountId)), [accounts, accountId]);
  const currencies = [...new Set(scope.map((a) => a.currency))];
  const currency = currencies.length === 1 ? currencies[0] : "";
  const initialTotal = scope.reduce((s, a) => s + Number(a.initial_balance), 0);

  const balance = useMemo(() => scope.reduce((s, a) => s + accountBalance(a, all.data ?? [], cash), 0), [scope, all.data, cash]);

  const stats = useMemo(() => computeStats(trades, initialTotal), [trades, initialTotal]);
  const pct = initialTotal > 0 ? (stats.netPnl / initialTotal) * 100 : null;

  const curve = useMemo(() => {
    const r = resolveRange(range, from, to);
    let start = initialTotal;
    if (r.from) {
      const prior = filterTrades(all.data ?? [], { accountId, to: new Date(r.from.getTime() - 1) });
      start += closedOnly(prior).reduce((s, t) => s + (t.net_pnl ?? 0), 0);
    }
    return equityCurve(closedOnly(trades), start);
  }, [trades, initialTotal, range, from, to, accountId, all.data]);

  const symbols = useMemo(() => bySymbol(trades).slice(0, 5), [trades]);
  const monthly = useMemo(() => periodSeries(trades, "month").slice(-8), [trades]);
  const latest = trades.slice(0, 5);

  // risk-rule warnings (today, account scope only)
  const warnings = useMemo(() => {
    const today = dayKey(new Date());
    const td = filterTrades(all.data ?? [], { accountId }).filter((t) => dayKey(t.entry_time) === today);
    const loss = td.filter((t) => t.status === "closed").reduce((s, t) => s + (t.net_pnl ?? 0), 0);
    const w: string[] = [];
    if (settings.maxDailyLoss > 0 && loss <= -settings.maxDailyLoss) w.push(`حداکثر ضرر روزانه (${fmtNum(settings.maxDailyLoss)}) رد شده است. امروز دیگر معامله نکنید!`);
    if (settings.maxTradesPerDay > 0 && td.length >= settings.maxTradesPerDay) w.push(`سقف تعداد معاملات روزانه (${toFa(settings.maxTradesPerDay)}) پر شده است.`);
    return w;
  }, [all.data, accountId, settings]);

  if (error) return <ErrorBox message={faError(error)} onRetry={() => all.refetch()} />;

  return (
    <div className="space-y-4">
      <PageHeader title="ژورنال معاملاتی" subtitle="خلاصه عملکرد شما" left={<AccountSwitcher />} />
      <RangeFilter />

      {warnings.map((w) => (
        <div key={w} className="flex items-start gap-3 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-200 p-3.5 text-[13px] leading-6">
          <Icon name="warning" size={20} className="shrink-0 mt-0.5" />
          {w}
        </div>
      ))}

      {/* A) balance card */}
      <Card strong className="!p-5">
        {isLoading ? (
          <Skeleton className="h-24" />
        ) : (
          <>
            <div className="text-[13px] text-emerald-100/80">موجودی فعلی حساب</div>
            <div className="flex items-baseline gap-2 mt-1" dir="ltr" style={{ justifyContent: "flex-end" }}>
              <span className="text-[34px] font-black tracking-tight">{fmtNum(balance)}</span>
              <span className="text-sm text-emerald-200/80">{currency || "مختلط"}</span>
            </div>
            <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between">
              <span className="text-[13px] text-emerald-100/80">سود/زیان خالص</span>
              <span className={cn("font-extrabold text-[17px]", pnlColor(stats.netPnl))} dir="ltr">
                {fmtSigned(stats.netPnl)}
                {pct !== null && <span className="text-[13px] font-bold"> ({fmtPct(pct, 1, true)})</span>}
              </span>
            </div>
          </>
        )}
      </Card>

      {!isLoading && all.data && all.data.length === 0 ? (
        <Empty
          icon="book"
          title="هنوز معامله‌ای ثبت نشده است"
          text="اولین معامله خود را ثبت کنید تا آمار و نمودارها ساخته شوند. برای مشاهده نمونه می‌توانید در تنظیمات «داده‌های نمونه» را بارگذاری کنید."
          action={
            <Link to="/trades/new" className="inline-flex items-center gap-2 bg-gradient-to-l from-brand-2 to-brand text-[#032014] font-bold rounded-2xl px-6 min-h-[48px]">
              <Icon name="plus" size={18} /> ثبت معامله
            </Link>
          }
        />
      ) : (
        <>
          {/* B) equity curve */}
          <Card>
            <SectionTitle>منحنی سرمایه</SectionTitle>
            {isLoading ? <Skeleton className="h-44" /> : <EquityChart points={curve} />}
          </Card>

          {/* C) stats grid */}
          <div className="grid grid-cols-2 gap-3">
            <Stat label="نرخ برد" value={fmtPct(stats.winRate, 1)} tone={(stats.winRate ?? 0) >= 50 ? "text-emerald-400" : "text-amber-300"} />
            <Stat label="پروفیت فاکتور" value={fmtPF(stats.profitFactor)} tone={(stats.profitFactor ?? 0) >= 1 ? "text-emerald-400" : "text-rose-400"} />
            <Stat label="میانگین R" value={fmtR(stats.avgR)} tone={pnlColor(stats.avgR)} />
            <Stat label="امید ریاضی / معامله" value={fmtSigned(stats.expectancy)} tone={pnlColor(stats.expectancy)} />
            <Stat label="برد / باخت / BE" value={`${stats.wins} / ${stats.losses} / ${stats.be}`} />
            <Stat label="معاملات (بسته / باز)" value={`${stats.closed} / ${stats.open}`} />
            <Stat label="میانگین سود" value={fmtSigned(stats.avgWin)} tone="text-emerald-400" />
            <Stat label="میانگین ضرر" value={fmtSigned(stats.avgLoss)} tone="text-rose-400" />
            <Stat label="خرید (نرخ برد)" value={`${stats.longCount} (${fmtPct(stats.longWinRate, 0)})`} />
            <Stat label="فروش (نرخ برد)" value={`${stats.shortCount} (${fmtPct(stats.shortWinRate, 0)})`} />
            <Stat label="میانگین R:R برنامه" value={stats.avgPlannedRR === null ? "—" : `1:${fmtNum(stats.avgPlannedRR, 2)}`} />
            <Stat label="پایبندی به پلان" value={fmtPct(stats.planAdherence, 0)} tone={(stats.planAdherence ?? 100) >= 80 ? "text-emerald-400" : "text-amber-300"} />
            <Stat label="حداکثر افت سرمایه" value={fmtNum(stats.maxDD)} tone="text-rose-400" sub={`${fmtPct(stats.maxDDPct, 1)} از سقف`} />
            <Stat label="بیشترین برد / باخت متوالی" value={`${stats.maxWinStreak} / ${stats.maxLossStreak}`} />
            <Stat label="بهترین معامله" value={fmtSigned(stats.best?.net_pnl)} tone="text-emerald-400" sub={stats.best?.symbol} />
            <Stat label="بدترین معامله" value={fmtSigned(stats.worst?.net_pnl)} tone="text-rose-400" sub={stats.worst?.symbol} />
          </div>

          {/* D) by symbol */}
          <Card>
            <SectionTitle>عملکرد بر اساس نماد</SectionTitle>
            {symbols.length === 0 ? (
              <div className="text-[13px] text-muted text-center py-4">داده‌ای وجود ندارد</div>
            ) : (
              <div className="divide-y divide-white/5">
                {symbols.map((s) => (
                  <div key={s.key} className="flex items-center gap-3 py-2.5">
                    <SymbolLogo symbol={s.key} size={34} />
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-[14px]" dir="ltr" style={{ textAlign: "right" }}>
                        {s.key}
                      </div>
                      <div className="text-[11px] text-muted">
                        {toFa(s.n)} معامله • نرخ برد {fmtPct(s.winRate, 0)}
                      </div>
                    </div>
                    <div className={cn("font-extrabold text-[15px]", pnlColor(s.net))} dir="ltr">
                      {fmtMoney(s.net, currency)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* E) overall mini graph */}
          <Card>
            <SectionTitle
              action={
                <Link to="/analytics" className="text-[12px] text-accent font-semibold">
                  مشاهده آمار کامل ‹
                </Link>
              }
            >
              عملکرد کلی
            </SectionTitle>
            <PnlBars rows={monthly} height={110} compact />
          </Card>

          {/* F) latest trades */}
          <div>
            <SectionTitle
              action={
                <Link to="/trades" className="text-[12px] text-accent font-semibold">
                  مشاهده همه ‹
                </Link>
              }
            >
              آخرین معاملات
            </SectionTitle>
            <div className="space-y-2.5">
              {isLoading && <Skeleton className="h-24" />}
              {latest.map((t) => (
                <TradeCard key={t.id} trade={t} image={images[t.id]} currency={accounts.find((a) => a.id === t.account_id)?.currency} />
              ))}
              {!isLoading && latest.length === 0 && (
                <Card className="text-center text-[13px] text-muted" onClick={() => nav("/trades/new")}>
                  در این بازه معامله‌ای وجود ندارد.
                </Card>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
