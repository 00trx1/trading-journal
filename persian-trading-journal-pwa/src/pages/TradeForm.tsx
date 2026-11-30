// ----- Add / edit trade: complete professional journal form -----
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAccounts, useCash, useInvalidateImages, useSaveTrade, useSettings, useTradeImages, useTrades } from "../hooks/data";
import { useAuth } from "../auth";
import { useUI, toast } from "../store/ui";
import { supabase, faError } from "../lib/supabase";
import { removeFiles, uploadTradeImage } from "../lib/images";
import { accountBalance, calcNet, calcPlannedRR, calcR, estimateGross, estimatePips } from "../lib/calc";
import { fmtNum, fmtR, fmtSigned, parseNum, pnlColor, uid } from "../lib/format";
import { fmtJDateTime, fromLocalInput, toLocalInput } from "../lib/jalali";
import { resolveSymbol, normalizeSymbol } from "../lib/symbols";
import { QUICK_SYMBOLS, SUGGESTIONS } from "../lib/symbolMap";
import { BIAS, CONDITIONS, GRADES, MARKETS, ORDER_TYPES, SESSIONS, TIMEFRAMES, type Trade } from "../lib/types";
import { Button, Card, Chip, Empty, Field, Input, PageHeader, ProgressBar, Segmented, Select, Skeleton, Textarea } from "../components/ui";
import { SymbolLogo } from "../components/SymbolLogo";
import { ImagePicker, existingToItem, type ImageItem } from "../components/ImagePicker";
import { cn } from "../utils/cn";

const DRAFT_KEY = "tj-draft-v1";

interface FormState {
  account_id: string;
  symbol: string;
  market: string;
  direction: "long" | "short";
  status: "open" | "closed";
  order_type: string;
  timeframe: string;
  session: string;
  market_condition: string;
  htf_bias: string;
  entry_time: string;
  exit_time: string;
  setup: string;
  grade: string;
  entry_price: string;
  exit_price: string;
  stop_loss: string;
  take_profit: string;
  volume: string;
  risk_percent: string;
  risk_amount: string;
  commission: string;
  swap: string;
  gross_pnl: string;
  pips: string;
  mae: string;
  mfe: string;
  confidence: number;
  emotion_before: string;
  emotion_after: string;
  followed_plan: boolean | null;
  checklist: Record<string, boolean>;
  mistake_tags: string[];
  tags: string;
  reason: string;
  mistakes: string;
  lessons: string;
  notes: string;
  riskManual: boolean;
}

const s = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

function toForm(t: Trade): FormState {
  return {
    account_id: t.account_id,
    symbol: t.symbol,
    market: t.market ?? "forex",
    direction: t.direction,
    status: t.status,
    order_type: t.order_type ?? "",
    timeframe: t.timeframe ?? "",
    session: t.session ?? "",
    market_condition: t.market_condition ?? "",
    htf_bias: t.htf_bias ?? "",
    entry_time: toLocalInput(t.entry_time),
    exit_time: toLocalInput(t.exit_time),
    setup: t.setup ?? "",
    grade: t.grade ?? "",
    entry_price: s(t.entry_price),
    exit_price: s(t.exit_price),
    stop_loss: s(t.stop_loss),
    take_profit: s(t.take_profit),
    volume: s(t.volume),
    risk_percent: s(t.risk_percent),
    risk_amount: s(t.risk_amount),
    commission: t.commission ? String(t.commission) : "",
    swap: t.swap ? String(t.swap) : "",
    gross_pnl: s(t.gross_pnl),
    pips: s(t.pips),
    mae: s(t.mae),
    mfe: s(t.mfe),
    confidence: t.confidence ?? 0,
    emotion_before: t.emotion_before ?? "",
    emotion_after: t.emotion_after ?? "",
    followed_plan: t.followed_plan,
    checklist: t.checklist ?? {},
    mistake_tags: t.mistake_tags ?? [],
    tags: (t.tags ?? []).filter((x) => x !== "demo-data").join(", "),
    reason: t.reason ?? "",
    mistakes: t.mistakes ?? "",
    lessons: t.lessons ?? "",
    notes: t.notes ?? "",
    riskManual: true,
  };
}

function Section({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <Card className="space-y-4">
      <h2 className="text-[16px] font-extrabold text-accent">
        {n}) {title}
      </h2>
      {children}
    </Card>
  );
}

function Num({ label, value, onChange, placeholder, error, hint }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; error?: string; hint?: string }) {
  return (
    <Field label={label} error={error} hint={hint}>
      <Input dir="ltr" inputMode="decimal" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

function ChipPick({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <Chip key={o} active={value === o} onClick={() => onChange(value === o ? "" : o)}>
          {o}
        </Chip>
      ))}
    </div>
  );
}

export default function TradeForm() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const trades = useTrades();
  const fromId = sp.get("from");
  if (trades.isLoading)
    return (
      <div className="space-y-3">
        <Skeleton className="h-12" />
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    );
  const existing = id ? trades.data?.find((t) => t.id === id) : undefined;
  if (id && !existing) return <Empty icon="warning" title="معامله پیدا نشد" text="ممکن است حذف شده باشد." />;
  const template = fromId ? trades.data?.find((t) => t.id === fromId) : undefined;
  return <TradeFormInner key={id ?? fromId ?? "new"} existing={existing} template={template} />;
}

function TradeFormInner({ existing, template }: { existing?: Trade; template?: Trade }) {
  const nav = useNavigate();
  const { user } = useAuth();
  const userId = user!.id;
  const { data: accounts = [] } = useAccounts();
  const { data: cash = [] } = useCash();
  const allTrades = useTrades();
  const { settings, save: saveSettings } = useSettings();
  const { accountId: uiAccount } = useUI();
  const saveTrade = useSaveTrade();
  const invalidateImages = useInvalidateImages();
  const isEdit = !!existing;
  const tradeId = useRef(existing?.id ?? uid()).current;
  const { images: existingImages } = useTradeImages(isEdit ? tradeId : undefined);

  const defaultAccount = uiAccount !== "all" && accounts.some((a) => a.id === uiAccount) ? uiAccount : accounts[0]?.id ?? "";
  const balanceOf = (accId: string) => {
    const a = accounts.find((x) => x.id === accId);
    return a ? accountBalance(a, allTrades.data ?? [], cash) : 0;
  };

  const [restored, setRestored] = useState(false);
  const [f, setF] = useState<FormState>(() => {
    if (existing) return toForm(existing);
    if (template) {
      const t = toForm(template);
      return { ...t, entry_time: toLocalInput(new Date()), exit_time: "", status: "open", gross_pnl: "", exit_price: "", pips: "", notes: "", lessons: "", mistakes: "", mistake_tags: [] };
    }
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw) as FormState;
        if (accounts.some((a) => a.id === d.account_id)) return d;
      }
    } catch {
      /* ignore */
    }
    const bal = balanceOf(defaultAccount);
    return {
      account_id: defaultAccount,
      symbol: "",
      market: "forex",
      direction: "long",
      status: "closed",
      order_type: "market",
      timeframe: "",
      session: "",
      market_condition: "",
      htf_bias: "",
      entry_time: toLocalInput(new Date()),
      exit_time: toLocalInput(new Date()),
      setup: "",
      grade: "",
      entry_price: "",
      exit_price: "",
      stop_loss: "",
      take_profit: "",
      volume: "",
      risk_percent: String(settings.defaultRisk),
      risk_amount: bal > 0 ? String(Math.round(((bal * settings.defaultRisk) / 100) * 100) / 100) : "",
      commission: "",
      swap: "",
      gross_pnl: "",
      pips: "",
      mae: "",
      mfe: "",
      confidence: 0,
      emotion_before: "",
      emotion_after: "",
      followed_plan: null,
      checklist: {},
      mistake_tags: [],
      tags: "",
      reason: "",
      mistakes: "",
      lessons: "",
      notes: "",
      riskManual: false,
    };
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [items, setItems] = useState<ImageItem[]>([]);
  const [compress, setCompress] = useState(settings.compressImages);
  const [marketTouched, setMarketTouched] = useState(isEdit);
  const [symbolFocus, setSymbolFocus] = useState(false);
  const itemsInit = useRef(false);

  // existing images (edit mode) → items (once)
  useEffect(() => {
    if (isEdit && !itemsInit.current && existingImages.length) {
      itemsInit.current = true;
      setItems(existingImages.map(existingToItem));
    }
  }, [isEdit, existingImages]);

  // detect a restored draft once
  useEffect(() => {
    if (!isEdit && !template && localStorage.getItem(DRAFT_KEY) && f.symbol) setRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // autosave draft (new trades only)
  useEffect(() => {
    if (isEdit) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(f));
      } catch {
        /* storage full */
      }
    }, 600);
    return () => clearTimeout(t);
  }, [f, isEdit]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setF((p) => ({ ...p, [k]: v }));
    if (errors[k as string]) setErrors((e) => ({ ...e, [k]: "" }));
  };

  const resolved = useMemo(() => resolveSymbol(f.symbol), [f.symbol]);

  const pastSymbols = useMemo(() => {
    const count = new Map<string, number>();
    (allTrades.data ?? []).forEach((t) => count.set(t.symbol, (count.get(t.symbol) ?? 0) + 1));
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  }, [allTrades.data]);
  const pastSetups = useMemo(() => [...new Set([...settings.setups, ...(allTrades.data ?? []).map((t) => t.setup).filter((x): x is string => !!x)])], [allTrades.data, settings.setups]);

  const suggestions = useMemo(() => {
    const q = normalizeSymbol(f.symbol);
    const pool = [...new Set([...pastSymbols, ...SUGGESTIONS])];
    const list = q ? pool.filter((x) => x.includes(q) && x !== f.symbol.toUpperCase()) : pastSymbols;
    return list.slice(0, 6);
  }, [f.symbol, pastSymbols]);

  const pickSymbol = (sym: string) => {
    setF((p) => ({ ...p, symbol: sym, market: marketTouched ? p.market : resolveSymbol(sym).market }));
    setSymbolFocus(false);
    setErrors((e) => ({ ...e, symbol: "" }));
  };

  // ---------- live numbers
  const entry = parseNum(f.entry_price);
  const sl = parseNum(f.stop_loss);
  const tp = parseNum(f.take_profit);
  const gross = parseNum(f.gross_pnl);
  const net = calcNet(gross, parseNum(f.commission) ?? 0, parseNum(f.swap) ?? 0);
  const riskAmt = parseNum(f.risk_amount);
  const plannedRR = calcPlannedRR(entry, sl, tp);
  const actualR = calcR(net, riskAmt);
  const currency = accounts.find((a) => a.id === f.account_id)?.currency ?? "";

  const onRiskPct = (v: string) => {
    setF((p) => {
      const pct = parseNum(v);
      const bal = balanceOf(p.account_id);
      return { ...p, risk_percent: v, risk_amount: !p.riskManual && pct !== null && bal > 0 ? String(Math.round(((bal * pct) / 100) * 100) / 100) : p.risk_amount };
    });
  };
  const onAccount = (accId: string) => {
    setF((p) => {
      const pct = parseNum(p.risk_percent);
      const bal = balanceOf(accId);
      return { ...p, account_id: accId, risk_amount: !p.riskManual && pct !== null && bal > 0 ? String(Math.round(((bal * pct) / 100) * 100) / 100) : p.risk_amount };
    });
  };

  const autoEstimate = () => {
    const ex = parseNum(f.exit_price);
    const vol = parseNum(f.volume);
    if (entry === null || ex === null) return toast.error("برای محاسبه، قیمت ورود و خروج را وارد کنید.");
    const pips = estimatePips(f.symbol, entry, ex, f.direction);
    setF((p) => {
      const upd: FormState = { ...p, pips: String(Math.round(pips * 10) / 10) };
      if (vol !== null && vol > 0) upd.gross_pnl = String(Math.round(estimateGross(f.symbol, entry, ex, f.direction, vol) * 100) / 100);
      return upd;
    });
    toast.info(vol ? "پیپ و سود/زیان به‌صورت تخمینی محاسبه شد؛ در صورت نیاز اصلاح کنید." : "پیپ محاسبه شد. برای تخمین سود/زیان، حجم را هم وارد کنید.");
  };

  // ---------- validation + save
  const validate = () => {
    const e: Record<string, string> = {};
    if (!f.account_id) e.account_id = "حساب معاملاتی را انتخاب کنید.";
    if (!f.symbol.trim()) e.symbol = "نماد را وارد کنید.";
    if (!f.entry_time) e.entry_time = "زمان ورود را وارد کنید.";
    if (f.status === "closed") {
      if (gross === null) e.gross_pnl = "سود/زیان ناخالص را وارد کنید (برای زیان، عدد منفی).";
      if (f.exit_time && f.entry_time && new Date(f.exit_time) < new Date(f.entry_time)) e.exit_time = "زمان خروج نمی‌تواند قبل از ورود باشد.";
    }
    for (const k of ["entry_price", "exit_price", "stop_loss", "take_profit", "volume", "risk_percent", "risk_amount", "commission", "swap", "gross_pnl", "pips", "mae", "mfe"] as const) {
      if (f[k].trim() !== "" && parseNum(f[k]) === null) e[k] = "عدد معتبر وارد کنید.";
    }
    return e;
  };

  const submit = async () => {
    const e = validate();
    setErrors(e);
    const first = Object.values(e).find(Boolean);
    if (first) {
      toast.error(first);
      return;
    }
    if (items.some((i) => i.status === "processing")) return toast.info("لطفاً چند لحظه صبر کنید تا تصاویر آماده شوند.");
    if (items.some((i) => i.status === "error")) return toast.error("پردازش یکی از تصاویر ناموفق بود؛ آن را حذف کنید.");

    setSaving(true);
    try {
      const closed = f.status === "closed";
      const entryIso = fromLocalInput(f.entry_time)!;
      const row: Partial<Trade> & { id: string; account_id: string; symbol: string } = {
        id: tradeId,
        account_id: f.account_id,
        symbol: f.symbol.trim().toUpperCase().replace(/\s+/g, ""),
        market: f.market || null,
        direction: f.direction,
        status: f.status,
        order_type: f.order_type || null,
        timeframe: f.timeframe || null,
        session: f.session || null,
        market_condition: f.market_condition || null,
        htf_bias: f.htf_bias || null,
        setup: f.setup.trim() || null,
        grade: f.grade || null,
        entry_time: entryIso,
        exit_time: closed ? fromLocalInput(f.exit_time) ?? entryIso : null,
        entry_price: parseNum(f.entry_price),
        exit_price: parseNum(f.exit_price),
        stop_loss: parseNum(f.stop_loss),
        take_profit: parseNum(f.take_profit),
        volume: parseNum(f.volume),
        risk_percent: parseNum(f.risk_percent),
        risk_amount: parseNum(f.risk_amount),
        commission: parseNum(f.commission) ?? 0,
        swap: parseNum(f.swap) ?? 0,
        gross_pnl: closed ? gross : null,
        pips: parseNum(f.pips),
        mae: parseNum(f.mae),
        mfe: parseNum(f.mfe),
        confidence: f.confidence || null,
        emotion_before: f.emotion_before || null,
        emotion_after: f.emotion_after || null,
        followed_plan: f.followed_plan,
        checklist: f.checklist,
        mistake_tags: f.mistake_tags,
        tags: [...new Set([...f.tags.split(/[,،]/).map((x) => x.trim()).filter(Boolean), ...(existing?.tags.includes("demo-data") ? ["demo-data"] : [])])],
        reason: f.reason.trim() || null,
        mistakes: f.mistakes.trim() || null,
        lessons: f.lessons.trim() || null,
        notes: f.notes.trim() || null,
      };
      if (!closed) {
        row.net_pnl = null;
        row.r_multiple = null;
      }
      await saveTrade.mutateAsync(row);

      // ---- images
      const keep = new Set(items.filter((i) => i.existing).map((i) => i.existing!.id));
      const removed = existingImages.filter((i) => !keep.has(i.id));
      if (removed.length) {
        await removeFiles(removed.flatMap((i) => [i.path, i.thumb_path]));
        await supabase.from("trade_images").delete().in("id", removed.map((i) => i.id));
      }
      let failed = 0;
      setProgress({ done: 0, total: items.length });
      for (let idx = 0; idx < items.length; idx++) {
        const it = items[idx];
        try {
          if (it.existing) {
            await supabase.from("trade_images").update({ sort_order: idx, caption: it.caption || null, kind: it.kind }).eq("id", it.existing.id);
          } else if (it.blob) {
            const up = await uploadTradeImage(userId, tradeId, it.blob, it.ext ?? "webp", it.thumb);
            const { error } = await supabase.from("trade_images").insert({ user_id: userId, trade_id: tradeId, ...up, caption: it.caption || null, kind: it.kind, sort_order: idx });
            if (error) throw error;
          }
        } catch {
          failed++;
        }
        setProgress({ done: idx + 1, total: items.length });
      }
      invalidateImages();
      if (!isEdit) localStorage.removeItem(DRAFT_KEY);
      items.forEach((i) => i.previewUrl && URL.revokeObjectURL(i.previewUrl));
      if (failed) {
        toast.error(`معامله ذخیره شد اما ${failed} تصویر آپلود نشد. دوباره از صفحه ویرایش اضافه کنید.`);
        nav(`/trades/${tradeId}`, { replace: true });
      } else {
        toast.success(isEdit ? "تغییرات ذخیره شد" : "معامله با موفقیت ثبت شد");
        nav(isEdit ? `/trades/${tradeId}` : "/", { replace: true });
      }
    } catch (err) {
      toast.error(faError(err));
    } finally {
      setSaving(false);
      setProgress(null);
    }
  };

  const clearDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
    window.location.reload();
  };

  const long = f.direction === "long";

  return (
    <div className="space-y-4">
      <PageHeader
        title={isEdit ? "ویرایش معامله" : "ثبت معامله جدید"}
        left={
          <button onClick={() => nav(-1)} className="min-h-[44px] px-3 text-muted font-semibold text-[14px]">
            انصراف
          </button>
        }
      />
      {restored && (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-cyan-400/10 border border-cyan-400/30 text-cyan-200 text-[13px] px-4 py-3">
          <span>پیش‌نویس ذخیره‌شده بازیابی شد.</span>
          <button onClick={clearDraft} className="underline font-semibold">
            پاک کردن
          </button>
        </div>
      )}

      {/* ---------------------------------------------------- 1 */}
      <Section n="۱" title="اطلاعات اصلی">
        {accounts.length > 1 && (
          <Field label="حساب معاملاتی" error={errors.account_id}>
            <Select value={f.account_id} onChange={(e) => onAccount(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.currency})
                </option>
              ))}
            </Select>
          </Field>
        )}

        <div className="relative">
          <Field label="نماد *" error={errors.symbol}>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                <SymbolLogo symbol={f.symbol || "?"} size={30} />
              </span>
              <Input
                dir="ltr"
                value={f.symbol}
                autoCapitalize="characters"
                autoComplete="off"
                placeholder="EURUSD"
                onFocus={() => setSymbolFocus(true)}
                onBlur={() => setTimeout(() => setSymbolFocus(false), 150)}
                onChange={(e) => {
                  const v = e.target.value.toUpperCase();
                  setF((p) => ({ ...p, symbol: v, market: marketTouched ? p.market : resolveSymbol(v).market }));
                  setErrors((er) => ({ ...er, symbol: "" }));
                }}
                style={{ paddingLeft: resolved.kind === "forex" ? 78 : 56 }}
                className="font-bold tracking-wide"
              />
            </div>
          </Field>
          {symbolFocus && suggestions.length > 0 && (
            <div className="absolute z-30 inset-x-0 top-[78px] glass !rounded-2xl p-1.5 bg-[rgba(6,26,18,0.98)] max-h-64 overflow-y-auto">
              {suggestions.map((sg) => (
                <button type="button" key={sg} onMouseDown={(e) => e.preventDefault()} onClick={() => pickSymbol(sg)} className="w-full min-h-[48px] px-2 rounded-xl flex items-center gap-3 active:bg-emerald-400/10 text-left" dir="ltr">
                  <SymbolLogo symbol={sg} size={28} />
                  <b>{sg}</b>
                  <span className="text-[11px] text-muted ml-auto">{resolveSymbol(sg).title ?? ""}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
          {QUICK_SYMBOLS.map((q) => (
            <Chip key={q} active={f.symbol === q} onClick={() => pickSymbol(q)}>
              <SymbolLogo symbol={q} size={20} />
              <span dir="ltr">{q}</span>
            </Chip>
          ))}
        </div>

        <Field label="بازار">
          <Select
            value={f.market}
            onChange={(e) => {
              setMarketTouched(true);
              set("market", e.target.value);
            }}
          >
            {Object.entries(MARKETS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="جهت معامله">
          <Segmented
            value={f.direction}
            onChange={(v) => set("direction", v)}
            options={[
              { value: "long", label: "▲ خرید (Long)", tone: "green" },
              { value: "short", label: "▼ فروش (Short)", tone: "red" },
            ]}
          />
        </Field>

        <Field label="وضعیت معامله">
          <Segmented
            value={f.status}
            onChange={(v) => set("status", v)}
            options={[
              { value: "closed", label: "بسته شده", tone: "cyan" },
              { value: "open", label: "باز (در جریان)", tone: "neutral" },
            ]}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="نوع سفارش">
            <Select value={f.order_type} onChange={(e) => set("order_type", e.target.value)}>
              <option value="">—</option>
              {Object.entries(ORDER_TYPES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="تایم‌فریم">
            <Select value={f.timeframe} onChange={(e) => set("timeframe", e.target.value)}>
              <option value="">—</option>
              {TIMEFRAMES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="سشن معاملاتی">
            <Select value={f.session} onChange={(e) => set("session", e.target.value)}>
              <option value="">—</option>
              {Object.entries(SESSIONS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="شرایط بازار">
            <Select value={f.market_condition} onChange={(e) => set("market_condition", e.target.value)}>
              <option value="">—</option>
              {Object.entries(CONDITIONS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="بایاس تایم‌فریم بالاتر">
          <Select value={f.htf_bias} onChange={(e) => set("htf_bias", e.target.value)}>
            <option value="">—</option>
            {Object.entries(BIAS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="زمان ورود" error={errors.entry_time} hint={f.entry_time ? fmtJDateTime(fromLocalInput(f.entry_time)) : undefined}>
            <Input type="datetime-local" value={f.entry_time} onChange={(e) => set("entry_time", e.target.value)} />
          </Field>
          {f.status === "closed" && (
            <Field label="زمان خروج" error={errors.exit_time} hint={f.exit_time ? fmtJDateTime(fromLocalInput(f.exit_time)) : undefined}>
              <Input type="datetime-local" value={f.exit_time} onChange={(e) => set("exit_time", e.target.value)} />
            </Field>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="ستاپ / استراتژی">
            <Input list="setup-list" value={f.setup} onChange={(e) => set("setup", e.target.value)} placeholder="مثلاً: پولبک" />
            <datalist id="setup-list">
              {pastSetups.map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
          </Field>
          <Field label="درجه معامله">
            <Select value={f.grade} onChange={(e) => set("grade", e.target.value)}>
              <option value="">—</option>
              {GRADES.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </Select>
          </Field>
        </div>
      </Section>

      {/* ---------------------------------------------------- 2 */}
      <Section n="۲" title="قیمت‌ها و مدیریت ریسک">
        <div className="grid grid-cols-2 gap-3">
          <Num label="قیمت ورود" value={f.entry_price} onChange={(v) => set("entry_price", v)} error={errors.entry_price} />
          {f.status === "closed" ? <Num label="قیمت خروج" value={f.exit_price} onChange={(v) => set("exit_price", v)} error={errors.exit_price} /> : <div />}
          <Num label="حد ضرر (SL)" value={f.stop_loss} onChange={(v) => set("stop_loss", v)} error={errors.stop_loss} />
          <Num label="حد سود (TP)" value={f.take_profit} onChange={(v) => set("take_profit", v)} error={errors.take_profit} />
          <Num label="حجم (لات)" value={f.volume} onChange={(v) => set("volume", v)} error={errors.volume} />
          <Num label="ریسک (٪)" value={f.risk_percent} onChange={onRiskPct} error={errors.risk_percent} />
          <Num
            label={`مبلغ ریسک ${currency}`}
            value={f.risk_amount}
            onChange={(v) => setF((p) => ({ ...p, risk_amount: v, riskManual: true }))}
            error={errors.risk_amount}
            hint="خودکار = درصد ریسک × موجودی (قابل ویرایش)"
          />
          <Num label="کمیسیون" value={f.commission} onChange={(v) => set("commission", v)} error={errors.commission} />
          <Num label="سواپ" value={f.swap} onChange={(v) => set("swap", v)} error={errors.swap} />
          {f.status === "closed" && <Num label={`سود/زیان ناخالص ${currency}`} value={f.gross_pnl} onChange={(v) => set("gross_pnl", v)} error={errors.gross_pnl} hint="برای زیان، عدد منفی وارد کنید" />}
          <Num label="پیپ / پوینت (اختیاری)" value={f.pips} onChange={(v) => set("pips", v)} error={errors.pips} />
          <Num label="MAE (اختیاری)" value={f.mae} onChange={(v) => set("mae", v)} />
          <Num label="MFE (اختیاری)" value={f.mfe} onChange={(v) => set("mfe", v)} />
        </div>
        {f.status === "closed" && (
          <Button type="button" variant="outline" className="w-full" icon="zap" onClick={autoEstimate}>
            محاسبه خودکار پیپ و سود/زیان (تخمینی)
          </Button>
        )}
        {/* live summary strip */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-black/30 border border-emerald-400/15 p-3 text-center">
          <div>
            <div className="text-[11px] text-muted">R:R برنامه</div>
            <div className="font-extrabold text-[15px]" dir="ltr">
              {plannedRR === null ? "—" : `1:${fmtNum(plannedRR, 2)}`}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-muted">R واقعی</div>
            <div className={cn("font-extrabold text-[15px]", pnlColor(actualR))} dir="ltr">
              {fmtR(actualR)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-muted">سود/زیان خالص</div>
            <div className={cn("font-extrabold text-[15px]", pnlColor(net))} dir="ltr">
              {f.status === "open" ? "—" : fmtSigned(net)}
            </div>
          </div>
        </div>
      </Section>

      {/* ---------------------------------------------------- 3 */}
      <Section n="۳" title="روانشناسی و پایبندی به پلان">
        <Field label="میزان اطمینان">
          <div className="flex gap-1.5" dir="ltr">
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} onClick={() => set("confidence", f.confidence === n ? 0 : n)} className={cn("w-12 h-12 grid place-items-center rounded-xl transition-colors", n <= f.confidence ? "text-amber-300" : "text-slate-600")} aria-label={`${n} ستاره`}>
                <svg width="30" height="30" viewBox="0 0 24 24" fill={n <= f.confidence ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" />
                </svg>
              </button>
            ))}
          </div>
        </Field>
        <Field label="احساس قبل از ورود">
          <ChipPick options={settings.emotions} value={f.emotion_before} onChange={(v) => set("emotion_before", v)} />
        </Field>
        {f.status === "closed" && (
          <Field label="احساس بعد از خروج">
            <ChipPick options={settings.emotions} value={f.emotion_after} onChange={(v) => set("emotion_after", v)} />
          </Field>
        )}
        <Field label="آیا به پلان معاملاتی پایبند بودید؟">
          <Segmented
            value={f.followed_plan === null ? null : f.followed_plan ? "yes" : "no"}
            onChange={(v) => set("followed_plan", (f.followed_plan === true && v === "yes") || (f.followed_plan === false && v === "no") ? null : v === "yes")}
            options={[
              { value: "yes", label: "✓ بله", tone: "green" },
              { value: "no", label: "✗ خیر", tone: "red" },
            ]}
          />
        </Field>
        {settings.checklist.length > 0 && (
          <Field label="چک‌لیست قبل از ورود">
            <div className="space-y-2">
              {settings.checklist.map((c) => (
                <label key={c} className="flex items-center gap-3 min-h-[44px] rounded-xl bg-black/20 border border-emerald-400/10 px-3 cursor-pointer">
                  <input type="checkbox" className="w-5 h-5 accent-emerald-500" checked={!!f.checklist[c]} onChange={(e) => set("checklist", { ...f.checklist, [c]: e.target.checked })} />
                  <span className="text-[13px]">{c}</span>
                </label>
              ))}
            </div>
          </Field>
        )}
      </Section>

      {/* ---------------------------------------------------- 4 */}
      <Section n="۴" title="یادداشت‌ها و تحلیل">
        <Field label="دلیل ورود / تحلیل">
          <Textarea value={f.reason} onChange={(e) => set("reason", e.target.value)} placeholder="چرا وارد این معامله شدید؟" />
        </Field>
        <Field label="اشتباهات">
          <div className="flex flex-wrap gap-2 mb-2">
            {settings.mistakeTags.map((m) => {
              const on = f.mistake_tags.includes(m);
              return (
                <Chip key={m} active={on} onClick={() => set("mistake_tags", on ? f.mistake_tags.filter((x) => x !== m) : [...f.mistake_tags, m])} className={on ? "!bg-rose-500/20 !border-rose-400 !text-rose-200" : ""}>
                  {m}
                </Chip>
              );
            })}
          </div>
          <Textarea value={f.mistakes} onChange={(e) => set("mistakes", e.target.value)} placeholder="توضیح اشتباهات (اختیاری)" />
        </Field>
        <Field label="درس‌های آموخته">
          <Textarea value={f.lessons} onChange={(e) => set("lessons", e.target.value)} />
        </Field>
        <Field label="سایر یادداشت‌ها">
          <Textarea value={f.notes} onChange={(e) => set("notes", e.target.value)} />
        </Field>
        <Field label="برچسب‌ها (با ویرگول جدا کنید)">
          <Input value={f.tags} onChange={(e) => set("tags", e.target.value)} placeholder="خبر, نیویورک, ..." />
        </Field>
      </Section>

      {/* ---------------------------------------------------- 5 */}
      <Section n="۵" title="تصاویر معامله (اسکرین‌شات چارت)">
        <ImagePicker
          items={items}
          setItems={setItems}
          compress={compress}
          onCompressChange={(v) => {
            setCompress(v);
            saveSettings({ compressImages: v }).catch(() => {});
          }}
          quality={settings.imageQuality}
          maxDim={settings.maxDimension}
        />
      </Section>

      {/* sticky save bar */}
      <div className="fixed bottom-0 inset-x-0 z-40 p-3 pt-6 bg-gradient-to-t from-[#04130c] via-[#04130cf0] to-transparent safe-bottom">
        <div className="max-w-lg md:max-w-4xl mx-auto">
          <Button className={cn("w-full !min-h-[56px] text-[16px]", !long && "")} onClick={submit} loading={saving}>
            {isEdit ? "ذخیره تغییرات" : "ثبت معامله"}
          </Button>
        </div>
      </div>

      {progress && (
        <div className="fixed inset-0 z-[95] bg-black/70 backdrop-blur-sm grid place-items-center p-6">
          <div className="glass p-5 w-full max-w-sm text-center space-y-3">
            <div className="font-bold">در حال آپلود تصاویر…</div>
            <ProgressBar value={progress.total ? (progress.done / progress.total) * 100 : 100} />
            <div className="text-[13px] text-muted" dir="ltr">
              {progress.done} / {progress.total}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
