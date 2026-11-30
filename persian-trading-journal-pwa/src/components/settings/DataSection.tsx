// ----- Settings → Excel export, JSON backup, demo data -----
import { useState } from "react";
import { useAccounts, useAllImages, useCash, useJournals, useProfile, useSettings, useTrades, insertTradesBatch, useUserId } from "../../hooks/data";
import { useQueryClient } from "@tanstack/react-query";
import { exportExcel, exportJSON } from "../../lib/excel";
import { filterTrades } from "../../lib/calc";
import { generateDemoTrades, DEMO_TAG } from "../../lib/demo";
import { supabase, faError } from "../../lib/supabase";
import { toast } from "../../store/ui";
import { useAuth } from "../../auth";
import { Button, ConfirmDialog, Field, Input, ProgressBar, Select } from "../ui";
import { accountBalance } from "../../lib/calc";
import { toFa } from "../../lib/format";

export function ExportSection() {
  const { data: accounts = [] } = useAccounts();
  const { data: trades = [] } = useTrades();
  const { data: images = [] } = useAllImages();
  const { data: cash = [] } = useCash();
  const { data: journals = [] } = useJournals();
  const { data: profile } = useProfile();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [acc, setAcc] = useState("all");
  const [busy, setBusy] = useState<null | "plain" | "img">(null);
  const [prog, setProg] = useState<{ p: number; label: string } | null>(null);

  const selected = () =>
    filterTrades(trades, {
      accountId: acc,
      from: from ? new Date(from + "T00:00:00") : null,
      to: to ? new Date(to + "T23:59:59.999") : null,
    });

  const run = async (withImages: boolean) => {
    const list = selected();
    if (!list.length) return toast.error("معامله‌ای در این بازه وجود ندارد.");
    setBusy(withImages ? "img" : "plain");
    setProg({ p: 0, label: "آماده‌سازی…" });
    try {
      const ids = new Set(list.map((t) => t.id));
      await exportExcel({ trades: list, accounts, images: images.filter((i) => ids.has(i.trade_id)), withImages, onProgress: (p, label) => setProg({ p, label }) });
      toast.success("فایل اکسل آماده شد");
    } catch (e) {
      toast.error(faError(e));
    } finally {
      setBusy(null);
      setProg(null);
    }
  };

  const backup = () => {
    exportJSON({
      app: "trading-journal",
      version: 1,
      exported_at: new Date().toISOString(),
      profile,
      accounts,
      trades,
      trade_images: images,
      cash_transactions: cash,
      daily_journals: journals,
    });
    toast.success("پشتیبان کامل دانلود شد");
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="از تاریخ (اختیاری)">
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="تا تاریخ (اختیاری)">
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
      {accounts.length > 1 && (
        <Field label="حساب">
          <Select value={acc} onChange={(e) => setAcc(e.target.value)}>
            <option value="all">همه حساب‌ها</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </Select>
        </Field>
      )}
      <div className="text-[12px] text-muted">{toFa(selected().length)} معامله برای خروجی انتخاب شده است.</div>
      {prog && (
        <div className="space-y-1.5">
          <ProgressBar value={prog.p} />
          <div className="text-[12px] text-muted text-center">{prog.label}</div>
        </div>
      )}
      <Button className="w-full" icon="download" loading={busy === "plain"} disabled={!!busy} onClick={() => run(false)}>
        دانلود اکسل ⬇
      </Button>
      <Button className="w-full" variant="outline" icon="image" loading={busy === "img"} disabled={!!busy} onClick={() => run(true)}>
        دانلود اکسل همراه با تصاویر ⬇
      </Button>
      <Button className="w-full" variant="soft" icon="download" onClick={backup}>
        پشتیبان کامل (JSON)
      </Button>
      <p className="text-[11px] text-muted leading-6">فایل اکسل شامل شیت معاملات (با تاریخ شمسی و میلادی)، خلاصه آمار و گزارش بر اساس نماد، ستاپ و ماه است. در حالت «همراه با تصاویر» نسخه کوچک تصاویر در ردیف‌ها قرار می‌گیرد و ساخت فایل کمی زمان می‌برد.</p>
    </div>
  );
}

export function DemoSection() {
  const { user } = useAuth();
  const { data: accounts = [] } = useAccounts();
  const { data: trades = [] } = useTrades();
  const { data: cash = [] } = useCash();
  const { settings } = useSettings();
  const qc = useQueryClient();
  const uid = useUserId();
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const demoCount = trades.filter((t) => t.tags.includes(DEMO_TAG)).length;

  const load = async () => {
    const a = accounts[0];
    if (!a || !user) return;
    setBusy(true);
    try {
      const bal = accountBalance(a, trades, cash) || 10000;
      await insertTradesBatch(generateDemoTrades(user.id, a.id, bal > 0 ? bal : 10000, 60));
      qc.invalidateQueries({ queryKey: ["trades", uid] });
      toast.success("۶۰ معامله نمونه اضافه شد");
    } catch (e) {
      toast.error(faError(e));
    } finally {
      setBusy(false);
    }
  };
  const clear = async () => {
    setBusy(true);
    try {
      const { error } = await supabase.from("trades").delete().contains("tags", [DEMO_TAG]);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["trades", uid] });
      toast.success("داده‌های نمونه پاک شد");
      setConfirmClear(false);
    } catch (e) {
      toast.error(faError(e));
    } finally {
      setBusy(false);
    }
  };
  void settings;
  return (
    <div className="space-y-3">
      <p className="text-[13px] text-muted leading-7">برای دیدن نمودارها و آمار می‌توانید چند معامله نمونه اضافه کنید و بعداً با یک کلیک پاک کنید. معاملات نمونه با برچسب «demo-data» مشخص می‌شوند و در اولین حساب شما ثبت می‌شوند.</p>
      <Button className="w-full" variant="outline" loading={busy} onClick={load}>
        بارگذاری داده‌های نمونه
      </Button>
      <Button className="w-full" variant="soft" disabled={!demoCount || busy} onClick={() => setConfirmClear(true)}>
        پاک کردن داده‌های نمونه {demoCount ? `(${toFa(demoCount)})` : ""}
      </Button>
      <ConfirmDialog open={confirmClear} danger title="پاک کردن داده‌های نمونه" message="فقط معاملات نمونه حذف می‌شوند؛ معاملات واقعی شما دست‌نخورده می‌مانند." confirmText="پاک شود" loading={busy} onConfirm={clear} onClose={() => setConfirmClear(false)} />
    </div>
  );
}
