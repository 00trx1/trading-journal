// ----- Settings → Import from Excel/CSV: map columns → preview → batch insert → report / undo -----
import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccounts, useTrades, insertTradesBatch, useUserId } from "../../hooks/data";
import { useAuth } from "../../auth";
import { FIELDS, autoMap, downloadFailedRows, downloadTemplate, dupKey, parseRows, readSpreadsheet, type Mapping, type ParsedRow, type Sheet } from "../../lib/excel";
import { supabase, faError } from "../../lib/supabase";
import { uid, fmtMoney, toFa } from "../../lib/format";
import { fmtJDate } from "../../lib/jalali";
import { toast } from "../../store/ui";
import { Button, ConfirmDialog, Field, ProgressBar, Segmented, Select, Pill } from "../ui";
import { SymbolLogo } from "../SymbolLogo";
import { cn } from "../../utils/cn";

type Step = "pick" | "map" | "preview" | "done";

export function ImportWizard() {
  const { user } = useAuth();
  const uidStr = useUserId();
  const qc = useQueryClient();
  const { data: accounts = [] } = useAccounts();
  const { data: existing = [] } = useTrades();
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("pick");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [fileName, setFileName] = useState("");
  const [map, setMap] = useState<Mapping>({});
  const [accountId, setAccountId] = useState("");
  const [dupMode, setDupMode] = useState<"skip" | "import">("skip");
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState(0);
  const [report, setReport] = useState<{ ok: number; skippedDup: number; invalid: number; failed: ParsedRow[] } | null>(null);
  const [undoOpen, setUndoOpen] = useState(false);
  const batchId = useRef(uid());

  const acc = accountId || accounts[0]?.id || "";

  const last = useQuery({
    queryKey: ["last-batch", uidStr],
    queryFn: async () => {
      const { data } = await supabase.from("trades").select("import_batch_id,created_at").not("import_batch_id", "is", null).order("created_at", { ascending: false }).limit(1);
      const id = data?.[0]?.import_batch_id as string | undefined;
      if (!id) return null;
      const { count } = await supabase.from("trades").select("id", { count: "exact", head: true }).eq("import_batch_id", id);
      return { id, count: count ?? 0 };
    },
  });

  const parsed = useMemo(() => {
    if (!sheet || step === "pick" || step === "map") return [];
    const rows = parseRows(sheet, map, { accountId: acc, userId: user?.id ?? "", batchId: batchId.current });
    const seen = new Set(existing.filter((t) => t.account_id === acc).map((t) => dupKey(t.symbol, t.entry_time, t.entry_price)));
    rows.forEach((r) => {
      if (!r.trade) return;
      const k = dupKey(r.trade.symbol as string, r.trade.entry_time as string, r.trade.entry_price as number | null);
      if (seen.has(k)) r.duplicate = true;
      else seen.add(k);
    });
    return rows;
  }, [sheet, map, step, acc, existing, user]);

  const valid = parsed.filter((r) => r.trade);
  const invalid = parsed.filter((r) => !r.trade);
  const dups = valid.filter((r) => r.duplicate);
  const toImport = dupMode === "skip" ? valid.filter((r) => !r.duplicate) : valid;

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) return toast.error("حجم فایل بیش از ۱۵ مگابایت است.");
    if (!/\.(xlsx|xls|csv)$/i.test(f.name)) return toast.error("فقط فایل‌های xlsx، xls و csv پشتیبانی می‌شوند.");
    setBusy(true);
    try {
      const s = await readSpreadsheet(f);
      if (!s.rows.length) throw new Error("فایل ردیفی ندارد");
      setSheet(s);
      setFileName(f.name);
      setMap(autoMap(s.headers));
      batchId.current = uid();
      setStep("map");
    } catch (e) {
      toast.error("خواندن فایل ناموفق بود: " + ((e as Error).message || ""));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const reset = () => {
    setStep("pick");
    setSheet(null);
    setReport(null);
    setProg(0);
  };

  const run = async () => {
    setBusy(true);
    setProg(0);
    try {
      const rows = toImport.map((r) => r.trade!);
      await insertTradesBatch(rows, (d, t) => setProg(Math.round((d / t) * 100)), 200);
      setReport({ ok: rows.length, skippedDup: dupMode === "skip" ? dups.length : 0, invalid: invalid.length, failed: invalid });
      qc.invalidateQueries({ queryKey: ["trades", uidStr] });
      last.refetch();
      setStep("done");
    } catch (e) {
      toast.error(faError(e));
      qc.invalidateQueries({ queryKey: ["trades", uidStr] });
    } finally {
      setBusy(false);
    }
  };

  const undo = async () => {
    if (!last.data) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("trades").delete().eq("import_batch_id", last.data.id);
      if (error) throw error;
      toast.success(`${toFa(last.data.count)} معامله وارد‌شده حذف شد`);
      qc.invalidateQueries({ queryKey: ["trades", uidStr] });
      last.refetch();
      setUndoOpen(false);
    } catch (e) {
      toast.error(faError(e));
    } finally {
      setBusy(false);
    }
  };

  const headers = sheet?.headers ?? [];

  return (
    <div className="space-y-4">
      <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv,text/csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />

      {step === "pick" && (
        <>
          <p className="text-[13px] text-muted leading-7">فایل اکسل خروجی همین برنامه یا فایل دیگر ژورنال‌ها/بروکرها را وارد کنید. ستون‌ها به‌صورت هوشمند (فارسی و انگلیسی) تطبیق داده می‌شوند و می‌توانید اصلاح کنید.</p>
          <Button variant="soft" className="w-full" icon="download" onClick={() => downloadTemplate()}>
            دانلود فایل نمونه (Template)
          </Button>
          <Button className="w-full" icon="upload" loading={busy} onClick={() => fileRef.current?.click()}>
            انتخاب فایل (xlsx / xls / csv)
          </Button>
          {last.data && (
            <Button variant="danger" className="w-full" onClick={() => setUndoOpen(true)}>
              برگرداندن آخرین ورود ({toFa(last.data.count)} معامله)
            </Button>
          )}
        </>
      )}

      {step === "map" && sheet && (
        <div className="space-y-4">
          <div className="text-[13px]">
            فایل: <b dir="ltr">{fileName}</b> • {toFa(sheet.rows.length)} ردیف
          </div>
          <Field label="حساب مقصد">
            <Select value={acc} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>
              ))}
            </Select>
          </Field>
          <div className="text-[12px] text-muted">تطبیق ستون‌ها (در صورت نیاز اصلاح کنید). فیلدهای ستاره‌دار الزامی هستند.</div>
          <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
            {FIELDS.map((f) => (
              <div key={f.key} className="flex items-center gap-3">
                <div className="w-32 shrink-0 text-[12px]">
                  {f.fa} {f.required && <span className="text-rose-400">*</span>}
                  <div className="text-[10px] text-muted" dir="ltr">{f.en}</div>
                </div>
                <Select value={map[f.key] ?? -1} onChange={(e) => setMap({ ...map, [f.key]: Number(e.target.value) })} className={cn("!min-h-[42px] !text-[12px]", map[f.key] >= 0 ? "!border-emerald-400/50" : "")}>
                  <option value={-1}>— نادیده گرفتن —</option>
                  {headers.map((h, i) => (
                    <option key={i} value={i}>{h || `ستون ${i + 1}`}</option>
                  ))}
                </Select>
              </div>
            ))}
          </div>
          <div className="flex gap-3">
            <Button
              className="flex-1"
              onClick={() => {
                const miss = FIELDS.filter((f) => f.required && (map[f.key] ?? -1) < 0).map((f) => f.fa);
                if (miss.length) return toast.error(`ستون‌های الزامی تطبیق داده نشده: ${miss.join("، ")}`);
                setStep("preview");
              }}
            >
              بررسی و پیش‌نمایش
            </Button>
            <Button variant="soft" onClick={reset}>
              انصراف
            </Button>
          </div>
        </div>
      )}

      {step === "preview" && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-emerald-400/10 p-3"><div className="text-xl font-extrabold text-emerald-300">{toFa(valid.length)}</div><div className="text-[11px] text-muted">معتبر</div></div>
            <div className="rounded-2xl bg-rose-500/10 p-3"><div className="text-xl font-extrabold text-rose-300">{toFa(invalid.length)}</div><div className="text-[11px] text-muted">نامعتبر</div></div>
            <div className="rounded-2xl bg-amber-400/10 p-3"><div className="text-xl font-extrabold text-amber-300">{toFa(dups.length)}</div><div className="text-[11px] text-muted">تکراری</div></div>
          </div>

          {dups.length > 0 && (
            <Field label="معاملات تکراری (نماد + زمان ورود + قیمت ورود یکسان)">
              <Segmented value={dupMode} onChange={setDupMode} options={[{ value: "skip", label: "رد شوند" }, { value: "import", label: "وارد شوند" }]} />
            </Field>
          )}

          <div>
            <div className="text-[12px] text-muted mb-2">پیش‌نمایش {toFa(Math.min(8, valid.length))} ردیف اول:</div>
            <div className="space-y-2">
              {valid.slice(0, 8).map((r) => (
                <div key={r.index} className="flex items-center gap-2.5 rounded-2xl bg-black/25 px-3 py-2">
                  <SymbolLogo symbol={r.trade!.symbol as string} size={26} />
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-bold flex items-center gap-2" dir="ltr">
                      {r.trade!.symbol as string}
                      <Pill tone={r.trade!.direction === "long" ? "green" : "red"}>{r.trade!.direction === "long" ? "Buy" : "Sell"}</Pill>
                      {r.duplicate && <Pill tone="amber">تکراری</Pill>}
                    </div>
                    <div className="text-[11px] text-muted">{fmtJDate(r.trade!.entry_time as string)}</div>
                  </div>
                  <div className={cn("font-bold text-[13px]", (r.trade!.net_pnl as number) >= 0 ? "text-emerald-400" : "text-rose-400")} dir="ltr">
                    {r.trade!.status === "open" ? "باز" : fmtMoney(r.trade!.net_pnl as number, "")}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {invalid.length > 0 && (
            <div className="rounded-2xl bg-rose-500/10 border border-rose-400/25 p-3 space-y-1.5">
              <div className="text-[13px] font-bold text-rose-200">ردیف‌های نامعتبر</div>
              {invalid.slice(0, 6).map((r) => (
                <div key={r.index} className="text-[12px] text-rose-100/90">ردیف {toFa(r.index)}: {r.errors.join("، ")}</div>
              ))}
              {invalid.length > 6 && <div className="text-[11px] text-muted">و {toFa(invalid.length - 6)} ردیف دیگر…</div>}
              <Button variant="soft" className="w-full !min-h-[40px] text-[12px] mt-2" icon="download" onClick={() => downloadFailedRows(headers, invalid)}>
                دانلود ردیف‌های نامعتبر
              </Button>
            </div>
          )}

          {busy && <ProgressBar value={prog} />}
          <div className="flex gap-3">
            <Button className="flex-1" loading={busy} disabled={!toImport.length} onClick={run}>
              ورود {toFa(toImport.length)} معامله
            </Button>
            <Button variant="soft" disabled={busy} onClick={() => setStep("map")}>
              بازگشت
            </Button>
          </div>
        </div>
      )}

      {step === "done" && report && (
        <div className="space-y-4 text-center">
          <div className="text-4xl">✅</div>
          <div className="font-bold leading-8">
            {toFa(report.ok)} معامله وارد شد{report.invalid ? `، ${toFa(report.invalid)} ردیف نامعتبر` : ""}
            {report.skippedDup ? `، ${toFa(report.skippedDup)} تکراری رد شد` : ""}
          </div>
          {report.failed.length > 0 && (
            <Button variant="soft" className="w-full" icon="download" onClick={() => downloadFailedRows(headers, report.failed)}>
              دانلود فایل ردیف‌های ناموفق
            </Button>
          )}
          {last.data && (
            <Button variant="danger" className="w-full" onClick={() => setUndoOpen(true)}>
              برگرداندن این ورود (Undo)
            </Button>
          )}
          <Button className="w-full" onClick={reset}>
            ورود فایل دیگر
          </Button>
        </div>
      )}

      <ConfirmDialog open={undoOpen} danger title="برگرداندن آخرین ورود" message={`همه ${toFa(last.data?.count ?? 0)} معامله‌ای که در آخرین ورود از اکسل اضافه شده‌اند حذف می‌شوند.`} confirmText="حذف آن‌ها" loading={busy} onConfirm={undo} onClose={() => setUndoOpen(false)} />
    </div>
  );
}
