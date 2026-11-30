// ----- Chart components (Recharts) – all wrapped in dir="ltr" so axes behave correctly in RTL pages -----
import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { fmtNum, fmtSigned, toFa } from "../lib/format";
import type { EquityPoint, GroupRow, PeriodRow } from "../lib/calc";
import { ProgressBar } from "./ui";
import { cn } from "../utils/cn";

const GREEN = "#34d399";
const RED = "#f4546c";
const MUTED = "#8fb5a3";

const tooltipStyle = {
  contentStyle: {
    background: "rgba(4,19,12,0.96)",
    border: "1px solid rgba(52,211,153,0.3)",
    borderRadius: 12,
    direction: "rtl" as const,
    fontSize: 12,
    color: "#e8fff3",
  },
  itemStyle: { color: "#e8fff3" },
  labelStyle: { color: MUTED, marginBottom: 2 },
};

function Box({ height = 200, children }: { height?: number; children: ReactNode }) {
  return (
    <div dir="ltr" style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        {children as React.ReactElement}
      </ResponsiveContainer>
    </div>
  );
}

export function NoData({ text = "داده‌ای برای نمایش وجود ندارد" }: { text?: string }) {
  return <div className="h-32 grid place-items-center text-[13px] text-muted">{text}</div>;
}

// ------------------------------------------------------------- equity
export function EquityChart({ points, height = 190, showAxes = false }: { points: EquityPoint[]; height?: number; showAxes?: boolean }) {
  if (points.length < 2) return <NoData text="پس از ثبت معاملات بسته، منحنی سرمایه اینجا نمایش داده می‌شود" />;
  const vals = points.map((p) => p.equity);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  return (
    <div>
      <Box height={height}>
        <AreaChart data={points} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
          <defs>
            <linearGradient id="eqGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={GREEN} stopOpacity={0.55} />
              <stop offset="100%" stopColor={GREEN} stopOpacity={0} />
            </linearGradient>
          </defs>
          {showAxes && <CartesianGrid stroke="rgba(52,211,153,0.08)" vertical={false} />}
          <XAxis dataKey="idx" hide />
          <YAxis hide={!showAxes} domain={[min - (max - min) * 0.1, max + (max - min) * 0.1]} tick={{ fill: MUTED, fontSize: 10 }} width={46} tickFormatter={(v) => fmtNum(v, 0)} axisLine={false} tickLine={false} />
          <Tooltip {...tooltipStyle} formatter={(v) => [fmtNum(Number(v)), "سرمایه"]} labelFormatter={(_l, p) => (p && p[0] ? p[0].payload.label : "")} />
          <Area type="monotone" dataKey="equity" stroke={GREEN} strokeWidth={2.4} fill="url(#eqGrad)" dot={false} activeDot={{ r: 4, fill: GREEN }} />
        </AreaChart>
      </Box>
      <div className="flex justify-between text-[11px] text-muted mt-1 px-1" dir="ltr">
        <span>min: {fmtNum(min, 0)}</span>
        <span>max: {fmtNum(max, 0)}</span>
      </div>
    </div>
  );
}

export function DrawdownChart({ points, height = 150 }: { points: EquityPoint[]; height?: number }) {
  if (points.length < 2) return <NoData />;
  const data = points.map((p) => ({ ...p, under: -p.dd }));
  return (
    <Box height={height}>
      <AreaChart data={data} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
        <defs>
          <linearGradient id="ddGrad" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor={RED} stopOpacity={0.55} />
            <stop offset="100%" stopColor={RED} stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis dataKey="idx" hide />
        <YAxis tick={{ fill: MUTED, fontSize: 10 }} width={46} tickFormatter={(v) => fmtNum(v, 0)} axisLine={false} tickLine={false} />
        <Tooltip {...tooltipStyle} formatter={(v) => [fmtNum(Number(v)), "افت از سقف"]} labelFormatter={(_l, p) => (p && p[0] ? p[0].payload.label : "")} />
        <Area type="monotone" dataKey="under" stroke={RED} strokeWidth={2} fill="url(#ddGrad)" dot={false} />
      </AreaChart>
    </Box>
  );
}

export function CumRChart({ points, height = 150 }: { points: EquityPoint[]; height?: number }) {
  if (points.length < 2) return <NoData />;
  return (
    <Box height={height}>
      <LineChart data={points} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
        <CartesianGrid stroke="rgba(52,211,153,0.08)" vertical={false} />
        <XAxis dataKey="idx" hide />
        <YAxis tick={{ fill: MUTED, fontSize: 10 }} width={36} axisLine={false} tickLine={false} />
        <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" />
        <Tooltip {...tooltipStyle} formatter={(v) => [fmtNum(Number(v)) + "R", "R تجمعی"]} labelFormatter={(_l, p) => (p && p[0] ? p[0].payload.label : "")} />
        <Line type="monotone" dataKey="cumR" stroke="#22d3ee" strokeWidth={2.4} dot={false} />
      </LineChart>
    </Box>
  );
}

// ------------------------------------------------------------- bars
export function PnlBars({ rows, height = 170, compact }: { rows: PeriodRow[]; height?: number; compact?: boolean }) {
  if (!rows.length) return <NoData />;
  return (
    <Box height={height}>
      <BarChart data={rows} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
        {!compact && <CartesianGrid stroke="rgba(52,211,153,0.08)" vertical={false} />}
        <XAxis dataKey="label" tick={{ fill: MUTED, fontSize: 9 }} axisLine={false} tickLine={false} hide={compact} interval="preserveStartEnd" />
        <YAxis hide={compact} tick={{ fill: MUTED, fontSize: 10 }} width={44} tickFormatter={(v) => fmtNum(v, 0)} axisLine={false} tickLine={false} />
        <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" />
        <Tooltip {...tooltipStyle} cursor={{ fill: "rgba(255,255,255,0.05)" }} formatter={(v) => [fmtSigned(Number(v)), "سود/زیان"]} />
        <Bar dataKey="net" radius={[4, 4, 0, 0]}>
          {rows.map((r) => (
            <Cell key={r.key} fill={r.net >= 0 ? GREEN : RED} />
          ))}
        </Bar>
      </BarChart>
    </Box>
  );
}

export function GroupBars({ rows, height = 170, valueKey = "net", unit = "" }: { rows: GroupRow[]; height?: number; valueKey?: "net" | "winRate" | "avgNet"; unit?: string }) {
  if (!rows.length) return <NoData />;
  return (
    <Box height={height}>
      <BarChart data={rows} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
        <CartesianGrid stroke="rgba(52,211,153,0.08)" vertical={false} />
        <XAxis dataKey="label" tick={{ fill: MUTED, fontSize: 10 }} axisLine={false} tickLine={false} interval={0} />
        <YAxis tick={{ fill: MUTED, fontSize: 10 }} width={44} tickFormatter={(v) => fmtNum(v, 0)} axisLine={false} tickLine={false} />
        <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" />
        <Tooltip {...tooltipStyle} cursor={{ fill: "rgba(255,255,255,0.05)" }} formatter={(v) => [fmtNum(Number(v)) + unit, valueKey === "winRate" ? "نرخ برد" : "سود/زیان"]} />
        <Bar dataKey={valueKey} radius={[4, 4, 0, 0]}>
          {rows.map((r) => (
            <Cell key={r.key} fill={valueKey === "winRate" ? (r.winRate >= 50 ? GREEN : "#f59e0b") : r[valueKey] >= 0 ? GREEN : RED} />
          ))}
        </Bar>
      </BarChart>
    </Box>
  );
}

export function Histogram({ bins, height = 170 }: { bins: { label: string; n: number; from: number }[]; height?: number }) {
  if (!bins.some((b) => b.n)) return <NoData />;
  return (
    <Box height={height}>
      <BarChart data={bins} margin={{ top: 6, right: 4, left: 0, bottom: 0 }}>
        <XAxis dataKey="label" tick={{ fill: MUTED, fontSize: 9 }} axisLine={false} tickLine={false} interval={1} />
        <YAxis allowDecimals={false} tick={{ fill: MUTED, fontSize: 10 }} width={26} axisLine={false} tickLine={false} />
        <Tooltip {...tooltipStyle} cursor={{ fill: "rgba(255,255,255,0.05)" }} formatter={(v) => [toFa(Number(v)), "تعداد معامله"]} labelFormatter={(l) => `R از ${l}`} />
        <Bar dataKey="n" radius={[4, 4, 0, 0]}>
          {bins.map((b) => (
            <Cell key={b.from} fill={b.from < 0 ? RED : b.from === 0 ? "#94a3b8" : GREEN} />
          ))}
        </Bar>
      </BarChart>
    </Box>
  );
}

// ------------------------------------------------------------- donut
export function DonutWL({ wins, losses, be, size = 170 }: { wins: number; losses: number; be: number; size?: number }) {
  const total = wins + losses + be;
  if (!total) return <NoData />;
  const data = [
    { name: "سود", value: wins, color: GREEN },
    { name: "ضرر", value: losses, color: RED },
    { name: "سر به سر", value: be, color: "#94a3b8" },
  ].filter((d) => d.value > 0);
  return (
    <div className="flex items-center justify-around gap-2">
      <div dir="ltr" style={{ width: size, height: size }} className="relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" innerRadius="64%" outerRadius="94%" paddingAngle={data.length > 1 ? 3 : 0} stroke="none">
              {data.map((d) => (
                <Cell key={d.name} fill={d.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 grid place-items-center pointer-events-none">
          <div className="text-center">
            <div className="text-xl font-extrabold">{fmtNum((wins / total) * 100, 0)}%</div>
            <div className="text-[10px] text-muted">نرخ برد</div>
          </div>
        </div>
      </div>
      <div className="space-y-2 text-[13px]">
        {[
          ["سود", wins, GREEN],
          ["ضرر", losses, RED],
          ["سر به سر", be, "#94a3b8"],
        ].map(([l, v, c]) => (
          <div key={l as string} className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full" style={{ background: c as string }} />
            <span className="text-muted w-16">{l}</span>
            <b>{v}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------- scatter
export function PlannedVsActual({ data, height = 190 }: { data: { planned: number; actual: number }[]; height?: number }) {
  if (data.length < 2) return <NoData text="برای این نمودار، R:R برنامه‌ریزی‌شده و R واقعی لازم است" />;
  return (
    <Box height={height}>
      <ScatterChart margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
        <CartesianGrid stroke="rgba(52,211,153,0.08)" />
        <XAxis type="number" dataKey="planned" name="R:R برنامه" tick={{ fill: MUTED, fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => fmtNum(v, 1)} />
        <YAxis type="number" dataKey="actual" name="R واقعی" tick={{ fill: MUTED, fontSize: 10 }} width={30} axisLine={false} tickLine={false} />
        <ZAxis range={[40, 40]} />
        <ReferenceLine y={0} stroke="rgba(255,255,255,0.25)" />
        <Tooltip {...tooltipStyle} cursor={{ strokeDasharray: "3 3" }} formatter={(v) => fmtNum(Number(v), 2)} />
        <Scatter data={data}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.actual >= 0 ? GREEN : RED} fillOpacity={0.8} />
          ))}
        </Scatter>
      </ScatterChart>
    </Box>
  );
}

// ------------------------------------------------------------- HTML bars with custom label (symbol logos)
export function HBars({ rows, unit = "", valueFmt }: { rows: { key: string; label: ReactNode; value: number; sub?: string }[]; unit?: string; valueFmt?: (n: number) => string }) {
  if (!rows.length) return <NoData />;
  const max = Math.max(...rows.map((r) => Math.abs(r.value)), 1);
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={r.key}>
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="min-w-0 flex-1 flex items-center">{r.label}</div>
            <div className={cn("text-[13px] font-bold shrink-0", r.value >= 0 ? "text-emerald-400" : "text-rose-400")} dir="ltr">
              {valueFmt ? valueFmt(r.value) : fmtSigned(r.value)}
              {unit}
            </div>
          </div>
          <ProgressBar value={(Math.abs(r.value) / max) * 100} tone={r.value >= 0 ? "green" : "red"} className="!h-2" />
          {r.sub && <div className="text-[11px] text-muted mt-1">{r.sub}</div>}
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------- heat strip (hour of day)
export function HeatGrid({ cells, cols = 6 }: { cells: { key: string; label: string; net: number; n: number }[]; cols?: number }) {
  const max = Math.max(...cells.map((c) => Math.abs(c.net)), 1);
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }} dir="ltr">
      {cells.map((c) => {
        const a = c.n ? 0.15 + (Math.abs(c.net) / max) * 0.7 : 0.04;
        const bg = c.n ? (c.net >= 0 ? `rgba(52,211,153,${a})` : `rgba(244,84,108,${a})`) : "rgba(255,255,255,0.04)";
        return (
          <div key={c.key} className="rounded-lg py-1.5 text-center" style={{ background: bg }} title={`${c.label}: ${fmtSigned(c.net)} (${c.n})`}>
            <div className="text-[10px] text-mint/80">{c.label}</div>
            <div className="text-[10px] font-bold">{c.n ? fmtNum(c.net, 0) : "·"}</div>
          </div>
        );
      })}
    </div>
  );
}
