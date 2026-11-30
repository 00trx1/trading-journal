import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAccounts, useDeleteTrades, useFirstImageMap, useTrades } from "../hooks/data";
import { useUI, toast } from "../store/ui";
import { faError } from "../lib/supabase";
import { filterTrades, type TradeFilter } from "../lib/calc";
import { resolveSymbol } from "../lib/symbols";
import { GRADES } from "../lib/types";
import { AccountSwitcher } from "../components/Filters";
import { Button, Chip, ConfirmDialog, Empty, ErrorBox, Input, PageHeader, Segmented, Select, Skeleton } from "../components/ui";
import { TradeCard } from "../components/TradeCard";
import { TradeCalendar } from "../components/Calendar";
import { DailyJournalTab } from "../components/DailyJournal";
import { Icon } from "../components/icons";
import { toFa } from "../lib/format";
import { cn } from "../utils/cn";

type Tab = "list" | "calendar" | "journal";
const PAGE = 20;

type Sort = "new" | "old" | "best" | "worst";

export default function Trades() {
  const [tab, setTab] = useState<Tab>("list");
  const { data: all = [], isLoading, error, refetch } = useTrades();
  const { accountId } = useUI();
  const scoped = useMemo(() => all.filter((t) => accountId === "all" || t.account_id === accountId), [all, accountId]);

  return (
    <div className="space-y-4">
      <PageHeader title="معاملات" subtitle={`${toFa(scoped.length)} معامله`} left={<AccountSwitcher />} />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "list", label: "لیست" },
          { value: "calendar", label: "تقویم" },
          { value: "journal", label: "ژورنال روزانه" },
        ]}
      />
      {error ? <ErrorBox message={faError(error)} onRetry={() => refetch()} /> : null}
      {tab === "list" && <ListTab trades={scoped} loading={isLoading} />}
      {tab === "calendar" && <TradeCalendar trades={scoped} />}
      {tab === "journal" && <DailyJournalTab />}
    </div>
  );
}

function ListTab({ trades, loading }: { trades: ReturnType<typeof useTrades>["data"] & object; loading: boolean }) {
  const { data: accounts = [] } = useAccounts();
  const images = useFirstImageMap();
  const del = useDeleteTrades();
  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [flt, setFlt] = useState<TradeFilter & { fromS?: string; toS?: string }>({});
  const [sort, setSort] = useState<Sort>("new");
  const [shown, setShown] = useState(PAGE);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const symbols = useMemo(() => [...new Set(trades.map((t) => resolveSymbol(t.symbol).norm))].sort(), [trades]);
  const setups = useMemo(() => [...new Set(trades.map((t) => t.setup).filter((x): x is string => !!x))], [trades]);
  const tags = useMemo(() => [...new Set(trades.flatMap((t) => t.tags))].filter((x) => x !== "demo-data"), [trades]);

  const filtered = useMemo(() => {
    const f: TradeFilter = {
      ...flt,
      search,
      from: flt.fromS ? new Date(flt.fromS + "T00:00:00") : null,
      to: flt.toS ? new Date(flt.toS + "T23:59:59.999") : null,
    };
    const list = filterTrades(trades, f);
    const sorted = [...list];
    if (sort === "new") sorted.sort((a, b) => +new Date(b.entry_time) - +new Date(a.entry_time));
    if (sort === "old") sorted.sort((a, b) => +new Date(a.entry_time) - +new Date(b.entry_time));
    if (sort === "best") sorted.sort((a, b) => (b.net_pnl ?? -Infinity) - (a.net_pnl ?? -Infinity));
    if (sort === "worst") sorted.sort((a, b) => (a.net_pnl ?? Infinity) - (b.net_pnl ?? Infinity));
    return sorted;
  }, [trades, flt, search, sort]);

  useEffect(() => setShown(PAGE), [flt, search, sort, trades.length]);

  // infinite scroll
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && setShown((n) => n + PAGE), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [filtered.length]);

  const activeCount = Object.entries(flt).filter(([, v]) => v).length;
  const setF = (k: string, v: string) => setFlt((p) => ({ ...p, [k]: v || undefined }));
  const toggle = (id: string) =>
    setSelected((p) => {
      const n = new Set(p);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const bulkDelete = async () => {
    try {
      await del.mutateAsync([...selected]);
      toast.success(`${toFa(selected.size)} معامله حذف شد`);
      setSelected(new Set());
      setSelectMode(false);
      setConfirm(false);
    } catch (e) {
      toast.error(faError(e));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Icon name="search" size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجو در نماد، ستاپ، یادداشت…" className="!pr-11" />
        </div>
        <button onClick={() => setShowFilters((s) => !s)} className={cn("w-[50px] h-[50px] rounded-2xl border grid place-items-center relative shrink-0", showFilters || activeCount ? "bg-emerald-400/20 border-emerald-400 text-accent" : "border-emerald-400/20 text-muted bg-black/20")} aria-label="فیلتر">
          <Icon name="filter" size={20} />
          {activeCount > 0 && <span className="absolute -top-1 -left-1 w-5 h-5 rounded-full bg-emerald-400 text-black text-[11px] font-bold grid place-items-center">{toFa(activeCount)}</span>}
        </button>
      </div>

      {showFilters && (
        <div className="glass p-3 grid grid-cols-2 gap-3 animate-fade-up">
          <Select value={flt.symbol ?? ""} onChange={(e) => setF("symbol", e.target.value)}>
            <option value="">همه نمادها</option>
            {symbols.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Select value={flt.direction ?? ""} onChange={(e) => setF("direction", e.target.value)}>
            <option value="">خرید و فروش</option>
            <option value="long">خرید</option>
            <option value="short">فروش</option>
          </Select>
          <Select value={flt.result ?? ""} onChange={(e) => setF("result", e.target.value)}>
            <option value="">همه نتایج</option>
            <option value="win">سود</option>
            <option value="loss">ضرر</option>
            <option value="be">سر به سر</option>
            <option value="open">باز</option>
          </Select>
          <Select value={flt.grade ?? ""} onChange={(e) => setF("grade", e.target.value)}>
            <option value="">همه درجه‌ها</option>
            {GRADES.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </Select>
          <Select value={flt.setup ?? ""} onChange={(e) => setF("setup", e.target.value)}>
            <option value="">همه ستاپ‌ها</option>
            {setups.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Select value={flt.tag ?? ""} onChange={(e) => setF("tag", e.target.value)}>
            <option value="">همه برچسب‌ها</option>
            {tags.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <label className="text-[12px] text-muted">
            از تاریخ
            <Input type="date" value={flt.fromS ?? ""} onChange={(e) => setF("fromS", e.target.value)} className="mt-1 !min-h-[44px]" />
          </label>
          <label className="text-[12px] text-muted">
            تا تاریخ
            <Input type="date" value={flt.toS ?? ""} onChange={(e) => setF("toS", e.target.value)} className="mt-1 !min-h-[44px]" />
          </label>
          <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="col-span-2">
            <option value="new">جدیدترین</option>
            <option value="old">قدیمی‌ترین</option>
            <option value="best">بیشترین سود</option>
            <option value="worst">بیشترین ضرر</option>
          </Select>
          {activeCount > 0 && (
            <Button variant="soft" className="col-span-2" onClick={() => setFlt({})}>
              پاک کردن فیلترها
            </Button>
          )}
        </div>
      )}

      <div className="flex items-center justify-between">
        <div className="text-[12px] text-muted">{toFa(filtered.length)} نتیجه</div>
        <Chip
          active={selectMode}
          onClick={() => {
            setSelectMode((s) => !s);
            setSelected(new Set());
          }}
        >
          <Icon name="check" size={14} /> انتخاب گروهی
        </Chip>
      </div>

      {selectMode && (
        <div className="glass p-3 flex items-center justify-between gap-2 sticky top-2 z-20">
          <span className="text-[13px]">{toFa(selected.size)} انتخاب شده</span>
          <div className="flex gap-2">
            <Button variant="soft" className="!min-h-[40px] !px-3 text-[13px]" onClick={() => setSelected(new Set(filtered.map((t) => t.id)))}>
              همه
            </Button>
            <Button variant="danger" className="!min-h-[40px] !px-3 text-[13px]" disabled={!selected.size} icon="trash" onClick={() => setConfirm(true)}>
              حذف
            </Button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Empty
          icon="list"
          title="هنوز معامله‌ای ثبت نشده است"
          text={trades.length ? "هیچ معامله‌ای با این فیلترها پیدا نشد." : "با دکمه + پایین صفحه اولین معامله خود را ثبت کنید."}
          action={
            !trades.length ? (
              <Link to="/trades/new">
                <Button icon="plus">ثبت معامله</Button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.slice(0, shown).map((t) => (
            <TradeCard key={t.id} trade={t} image={images[t.id]} currency={accounts.find((a) => a.id === t.account_id)?.currency} selectMode={selectMode} selected={selected.has(t.id)} onToggle={toggle} />
          ))}
          <div ref={sentinel} className="h-6" />
          {shown < filtered.length && <Skeleton className="h-16" />}
        </div>
      )}

      <ConfirmDialog open={confirm} danger title="حذف معاملات انتخاب‌شده" message={`${toFa(selected.size)} معامله همراه با تصاویرشان برای همیشه حذف می‌شود.`} confirmText="حذف" loading={del.isPending} onConfirm={bulkDelete} onClose={() => setConfirm(false)} />
    </div>
  );
}
