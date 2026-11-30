// ----- Settings → images & storage usage -----
import { useMemo, useState } from "react";
import { useAllImages, useSettings } from "../../hooks/data";
import { recompressExisting } from "../../lib/images";
import { fmtBytes, fmtNum, parseNum, toEn, toFa } from "../../lib/format";
import { QUALITY_LABEL, type ImageQuality } from "../../lib/types";
import { faError } from "../../lib/supabase";
import { toast } from "../../store/ui";
import { Button, ConfirmDialog, Field, Input, ProgressBar, Segmented, Select, Switch } from "../ui";
import { useQueryClient } from "@tanstack/react-query";
import { useUserId } from "../../hooks/data";

export function StorageSection() {
  const { settings, save } = useSettings();
  const { data: images = [], refetch } = useAllImages();
  const qc = useQueryClient();
  const uid = useUserId();
  const [limit, setLimit] = useState(String(settings.storageLimitMB));
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [prog, setProg] = useState<{ done: number; total: number } | null>(null);

  const used = useMemo(() => images.reduce((s, i) => s + i.size_bytes, 0), [images]);
  const limitBytes = (parseNum(toEn(limit)) ?? settings.storageLimitMB) * 1024 * 1024;
  const pct = limitBytes > 0 ? (used / limitBytes) * 100 : 0;
  const big = images.filter((i) => i.size_bytes > 350 * 1024);

  const patch = async (p: Parameters<typeof save>[0]) => {
    try {
      await save(p);
    } catch (e) {
      toast.error(faError(e));
    }
  };

  const recompress = async () => {
    setConfirm(false);
    setBusy(true);
    setProg({ done: 0, total: big.length });
    try {
      const r = await recompressExisting(images, settings, (done, total) => setProg({ done, total }));
      toast.success(r.changed ? `${toFa(r.changed)} عکس فشرده شد؛ ${fmtBytes(r.saved)} صرفه‌جویی شد.` : "عکس قابل فشرده‌سازی بیشتری پیدا نشد.");
      qc.invalidateQueries({ queryKey: ["images", uid] });
      refetch();
    } catch (e) {
      toast.error(faError(e));
    } finally {
      setBusy(false);
      setProg(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-black/25 border border-emerald-400/15 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-bold text-[14px]">فضای ذخیره‌سازی تصاویر</span>
          <span className="text-[13px]" dir="ltr">
            {fmtBytes(used)} / {fmtNum(limitBytes / 1024 / 1024, 0)} MB
          </span>
        </div>
        <ProgressBar value={pct} tone={pct > 90 ? "red" : pct > 70 ? "amber" : "green"} />
        <div className="text-[12px] text-muted">
          {toFa(images.length)} تصویر • {fmtNum(pct, 1)}٪ استفاده شده
        </div>
        {pct > 70 && <div className="text-[12px] text-amber-300 leading-6">فضای شما رو به اتمام است. «کاهش حجم عکس» را روشن نگه دارید، عکس‌های قدیمی را دوباره فشرده کنید یا معاملات/تصاویر غیرضروری را حذف کنید.</div>}
      </div>

      <Switch checked={settings.compressImages} onChange={(v) => patch({ compressImages: v })} label="کاهش حجم عکس هنگام آپلود (پیشنهادی)" />

      <Field label="کیفیت فشرده‌سازی">
        <Segmented value={settings.imageQuality} onChange={(v: ImageQuality) => patch({ imageQuality: v })} options={(Object.keys(QUALITY_LABEL) as ImageQuality[]).map((q) => ({ value: q, label: QUALITY_LABEL[q] }))} />
      </Field>

      <Field label="حداکثر ابعاد تصویر (ضلع بزرگ‌تر)">
        <Select value={settings.maxDimension} onChange={(e) => patch({ maxDimension: Number(e.target.value) })}>
          {[1024, 1280, 1600, 1920, 2560].map((n) => (
            <option key={n} value={n}>
              {n} px
            </option>
          ))}
        </Select>
      </Field>

      <Field label="سقف فضای ذخیره‌سازی (مگابایت)" hint="پلن رایگان Supabase حدود ۱۰۲۴ مگابایت است">
        <div className="flex gap-2">
          <Input dir="ltr" inputMode="numeric" value={limit} onChange={(e) => setLimit(e.target.value)} />
          <Button variant="soft" onClick={() => patch({ storageLimitMB: Math.max(10, parseNum(toEn(limit)) ?? 1024) })}>
            ذخیره
          </Button>
        </div>
      </Field>

      <div className="rounded-2xl bg-black/20 p-4 space-y-3">
        <div className="text-[13px] leading-7">
          {big.length ? `${toFa(big.length)} عکس بزرگ‌تر از ۳۵۰ کیلوبایت پیدا شد که می‌توان حجم آن‌ها را کم کرد.` : "همه تصاویر شما حجم مناسبی دارند."}
        </div>
        {prog && (
          <div className="space-y-1.5">
            <ProgressBar value={prog.total ? (prog.done / prog.total) * 100 : 100} />
            <div className="text-[12px] text-muted text-center" dir="ltr">
              {prog.done} / {prog.total}
            </div>
          </div>
        )}
        <Button className="w-full" variant="outline" icon="refresh" disabled={!big.length} loading={busy} onClick={() => setConfirm(true)}>
          فشرده‌سازی دوباره عکس‌های قدیمی
        </Button>
        <p className="text-[11px] text-muted leading-6">این عملیات در همین صفحه انجام می‌شود؛ تا پایان کار صفحه را نبندید. تصاویر با کیفیت و ابعاد انتخابی بالا دوباره ذخیره می‌شوند.</p>
      </div>

      <ConfirmDialog open={confirm} title="فشرده‌سازی دوباره" message="تصاویر بزرگ با تنظیمات فعلی دوباره فشرده و جایگزین می‌شوند. ادامه می‌دهید؟" confirmText="شروع" onConfirm={recompress} onClose={() => setConfirm(false)} />
    </div>
  );
}
