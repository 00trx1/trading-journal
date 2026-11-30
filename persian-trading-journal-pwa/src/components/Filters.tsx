// ----- Global filters: account switcher + date range chips -----
import { useAccounts } from "../hooks/data";
import { useUI } from "../store/ui";
import { RANGE_LABEL, type RangePreset } from "../lib/calc";
import { Chip, Input, Select } from "./ui";

export function AccountSwitcher({ className }: { className?: string }) {
  const { data: accounts = [] } = useAccounts();
  const { accountId, setAccount } = useUI();
  if (accounts.length < 2) return null;
  const value = accountId === "all" || accounts.some((a) => a.id === accountId) ? accountId : "all";
  return (
    <Select value={value} onChange={(e) => setAccount(e.target.value)} className={className ?? "!min-h-[42px] !text-[13px] !rounded-xl !w-auto max-w-[170px]"} aria-label="انتخاب حساب">
      <option value="all">همه حساب‌ها</option>
      {accounts.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name}
        </option>
      ))}
    </Select>
  );
}

const PRESETS: RangePreset[] = ["today", "7d", "30d", "month", "year", "all", "custom"];

export function RangeFilter() {
  const { range, from, to, setRange } = useUI();
  return (
    <div className="space-y-2">
      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
        {PRESETS.map((p) => (
          <Chip key={p} active={range === p} onClick={() => setRange(p)}>
            {RANGE_LABEL[p]}
          </Chip>
        ))}
      </div>
      {range === "custom" && (
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[12px] text-muted">
            از تاریخ
            <Input type="date" value={from} onChange={(e) => setRange("custom", e.target.value, to)} className="!min-h-[44px] mt-1" />
          </label>
          <label className="text-[12px] text-muted">
            تا تاریخ
            <Input type="date" value={to} onChange={(e) => setRange("custom", from, e.target.value)} className="!min-h-[44px] mt-1" />
          </label>
        </div>
      )}
    </div>
  );
}
