// ----- Monthly P/L calendar (Jalali / Gregorian toggle) with day drill-down -----
import { useMemo, useState } from "react";
import type { Trade } from "../lib/types";
import { dayMap } from "../lib/calc";
import { currentCalendarMonth, fmtJWeekdayLong, monthGrid, monthTitle, shiftMonth, WEEKDAYS_SHORT } from "../lib/jalali";
import { fmtNum, fmtSigned, toFa } from "../lib/format";
import { useUI } from "../store/ui";
import { useAccounts, useFirstImageMap } from "../hooks/data";
import { TradeCard } from "./TradeCard";
import { Icon } from "./icons";
import { Segmented } from "./ui";
import { cn } from "../utils/cn";

function compact(n: number): string {
  const a = Math.abs(n);
  const s = a >= 1e6 ? (a / 1e6).toFixed(1) + "M" : a >= 1e4 ? (a / 1e3).toFixed(0) + "k" : a >= 1e3 ? (a / 1e3).toFixed(1) + "k" : fmtNum(a, 0);
  return (n < 0 ? "-" : "+") + s;
}

export function TradeCalendar({ trades }: { trades: Trade[] }) {
  const { calendarMode, setCalendarMode } = useUI();
  const [ym, setYm] = useState(() => currentCalendarMonth(calendarMode));
  const [sel, setSel] = useState<string | null>(null);
  const { data: accounts = [] } = useAccounts();
  const images = useFirstImageMap();
  const map = useMemo(() => dayMap(trades), [trades]);
  const grid = useMemo(() => monthGrid(calendarMode, ym.year, ym.month), [calendarMode, ym]);
  const maxAbs = useMemo(() => {
    let m = 1;
    grid.flat().forEach((c) => {
      if (c.key && map[c.key]) m = Math.max(m, Math.abs(map[c.key].net));
    });
    return m;
  }, [grid, map]);

  const monthNet = grid.flat().reduce((s, c) => s + (c.key && map[c.key] ? map[c.key].net : 0), 0);
  const monthN = grid.flat().reduce((s, c) => s + (c.key && map[c.key] ? map[c.key].n : 0), 0);
  const dayTrades = sel ? trades.filter((t) => new Date(t.entry_time).toDateString() === new Date(sel + "T12:00:00").toDateString()) : [];
  const dayNet = dayTrades.reduce((s, t) => s + (t.status === "closed" ? t.net_pnl ?? 0 : 0), 0);
  const label = (d: number) => (calendarMode === "jalali" ? toFa(d) : String(d));

  return (
    <div className="space-y-3">
      <div className="glass p-3">
        <div className="flex items-center justify-between mb-3 gap-2">
          <button onClick={() => setYm(shiftMonth(ym.year, ym.month, 1))} className="w-11 h-11 grid place-items-center rounded-full bg-white/5" aria-label="ماه بعد">
            <Icon name="chevRight" />
          </button>
          <div className="text-center">
            <div className="font-bold">{monthTitle(calendarMode, ym.year, ym.month)}</div>
            <div className="text-[12px]" dir="ltr">
              <span className={monthNet >= 0 ? "text-emerald-400" : "text-rose-400"}>{fmtSigned(monthNet)}</span>
              <span className="text-muted"> • {monthN} trades</span>
            </div>
          </div>
          <button onClick={() => setYm(shiftMonth(ym.year, ym.month, -1))} className="w-11 h-11 grid place-items-center rounded-full bg-white/5" aria-label="ماه قبل">
            <Icon name="chevLeft" />
          </button>
        </div>
        <Segmented
          className="mb-3"
          value={calendarMode}
          onChange={(m) => {
            setCalendarMode(m);
            setYm(currentCalendarMonth(m));
            setSel(null);
          }}
          options={[
            { value: "jalali", label: "شمسی" },
            { value: "gregorian", label: "میلادی" },
          ]}
        />
        <div className="grid grid-cols-7 gap-1 mb-1">
          {WEEKDAYS_SHORT.map((w) => (
            <div key={w} className="text-center text-[11px] text-muted py-1">
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {grid.flat().map((c, i) => {
            if (!c.inMonth) return <div key={i} />;
            const d = map[c.key];
            const a = d ? 0.18 + (Math.abs(d.net) / maxAbs) * 0.6 : 0;
            const bg = d && d.n ? (d.open && d.net === 0 ? "rgba(34,211,238,0.2)" : d.net >= 0 ? `rgba(52,211,153,${a})` : `rgba(244,84,108,${a})`) : "rgba(255,255,255,0.03)";
            return (
              <button
                key={i}
                onClick={() => setSel(c.key === sel ? null : c.key)}
                className={cn("aspect-square rounded-xl flex flex-col items-center justify-center leading-tight transition-all", sel === c.key && "ring-2 ring-emerald-300")}
                style={{ background: bg }}
              >
                <span className="text-[12px] font-semibold">{label(c.label)}</span>
                {d && d.n > 0 && (
                  <span className="text-[9px] font-bold" dir="ltr">
                    {d.open && d.net === 0 ? "باز" : compact(d.net)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {sel && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <div className="font-bold text-[14px]">{fmtJWeekdayLong(sel + "T12:00:00")}</div>
            <div className={cn("text-[13px] font-bold", dayNet >= 0 ? "text-emerald-400" : "text-rose-400")} dir="ltr">
              {fmtSigned(dayNet)}
            </div>
          </div>
          {dayTrades.length === 0 ? (
            <div className="glass p-4 text-center text-[13px] text-muted">معامله‌ای در این روز ثبت نشده است.</div>
          ) : (
            dayTrades.map((t) => <TradeCard key={t.id} trade={t} image={images[t.id]} currency={accounts.find((a) => a.id === t.account_id)?.currency} />)
          )}
        </div>
      )}
    </div>
  );
}
