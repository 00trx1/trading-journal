// ----- Settings → risk & rules, checklist, setups, mistakes, emotions -----
import { useEffect, useState } from "react";
import { useSettings } from "../../hooks/data";
import { parseNum, toEn } from "../../lib/format";
import { DEFAULT_CHECKLIST, DEFAULT_EMOTIONS, DEFAULT_MISTAKES, DEFAULT_SETUPS, type Settings } from "../../lib/types";
import { faError } from "../../lib/supabase";
import { toast } from "../../store/ui";
import { Button, Field, Input } from "../ui";
import { Icon } from "../icons";

function ListEditor({ title, items, onChange, defaults }: { title: string; items: string[]; onChange: (v: string[]) => void; defaults: string[] }) {
  const [v, setV] = useState("");
  const add = () => {
    const t = v.trim();
    if (!t || items.includes(t)) return;
    onChange([...items, t]);
    setV("");
  };
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold">{title}</span>
        <button type="button" className="text-[11px] text-muted underline" onClick={() => onChange(defaults)}>
          بازنشانی پیش‌فرض
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {items.map((it) => (
          <span key={it} className="inline-flex items-center gap-1.5 bg-emerald-400/10 border border-emerald-400/20 rounded-full pr-3 pl-1 min-h-[36px] text-[12px]">
            {it}
            <button type="button" onClick={() => onChange(items.filter((x) => x !== it))} className="w-7 h-7 grid place-items-center rounded-full text-muted active:bg-white/10" aria-label="حذف">
              <Icon name="x" size={13} />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <Input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())} placeholder="افزودن مورد جدید…" className="!min-h-[44px]" />
        <Button type="button" variant="soft" className="!min-h-[44px]" onClick={add}>
          افزودن
        </Button>
      </div>
    </div>
  );
}

export function RulesSection() {
  const { settings, save } = useSettings();
  const [s, setS] = useState<Settings>(settings);
  const [risk, setRisk] = useState(String(settings.defaultRisk));
  const [maxLoss, setMaxLoss] = useState(settings.maxDailyLoss ? String(settings.maxDailyLoss) : "");
  const [maxTrades, setMaxTrades] = useState(settings.maxTradesPerDay ? String(settings.maxTradesPerDay) : "");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setS(settings);
  }, [settings]);

  const submit = async () => {
    setBusy(true);
    try {
      await save({
        defaultRisk: parseNum(toEn(risk)) ?? 1,
        maxDailyLoss: parseNum(toEn(maxLoss)) ?? 0,
        maxTradesPerDay: Math.round(parseNum(toEn(maxTrades)) ?? 0),
        checklist: s.checklist,
        setups: s.setups,
        mistakeTags: s.mistakeTags,
        emotions: s.emotions,
      });
      toast.success("تنظیمات ذخیره شد");
    } catch (e) {
      toast.error(faError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Field label="ریسک پیش‌فرض هر معامله (٪)">
          <Input dir="ltr" inputMode="decimal" value={risk} onChange={(e) => setRisk(e.target.value)} />
        </Field>
        <Field label="حداکثر ضرر روزانه (مبلغ)" hint="۰ = غیرفعال">
          <Input dir="ltr" inputMode="decimal" value={maxLoss} onChange={(e) => setMaxLoss(e.target.value)} placeholder="مثلاً 300" />
        </Field>
        <Field label="حداکثر معاملات در روز" hint="۰ = غیرفعال">
          <Input dir="ltr" inputMode="numeric" value={maxTrades} onChange={(e) => setMaxTrades(e.target.value)} placeholder="مثلاً 3" />
        </Field>
      </div>
      <p className="text-[12px] text-muted leading-6">در صورت عبور از این قوانین، یک هشدار در داشبورد نمایش داده می‌شود.</p>
      <ListEditor title="چک‌لیست قبل از ورود" items={s.checklist} onChange={(v) => setS({ ...s, checklist: v })} defaults={DEFAULT_CHECKLIST} />
      <ListEditor title="ستاپ‌ها / استراتژی‌ها" items={s.setups} onChange={(v) => setS({ ...s, setups: v })} defaults={DEFAULT_SETUPS} />
      <ListEditor title="برچسب‌های اشتباه" items={s.mistakeTags} onChange={(v) => setS({ ...s, mistakeTags: v })} defaults={DEFAULT_MISTAKES} />
      <ListEditor title="احساسات" items={s.emotions} onChange={(v) => setS({ ...s, emotions: v })} defaults={DEFAULT_EMOTIONS} />
      <Button className="w-full" onClick={submit} loading={busy}>
        ذخیره تنظیمات
      </Button>
    </div>
  );
}
