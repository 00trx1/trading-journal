// ----- «ژورنال روزانه» tab: pre-market plan, bias, review, mood, rules followed -----
import { useMemo, useState } from "react";
import { useDeleteJournal, useJournals, useSaveJournal, useTrades } from "../hooks/data";
import { useUI, toast } from "../store/ui";
import { faError } from "../lib/supabase";
import { dayKey, fmtJLong, fmtJWeekdayLong } from "../lib/jalali";
import { fmtSigned, pnlColor } from "../lib/format";
import { Button, Empty, Field, Input, Modal, Segmented, Skeleton, Textarea } from "./ui";
import { Icon } from "./icons";
import type { DailyJournal as DJ } from "../lib/types";
import { cn } from "../utils/cn";

const MOODS = ["😫", "😕", "😐", "🙂", "😄"];

export function DailyJournalTab() {
  const { data: journals = [], isLoading } = useJournals();
  const trades = useTrades();
  const { accountId } = useUI();
  const save = useSaveJournal();
  const del = useDeleteJournal();
  const [editing, setEditing] = useState<Partial<DJ> | null>(null);

  const dayNet = useMemo(() => {
    const m: Record<string, number> = {};
    (trades.data ?? []).forEach((t) => {
      if (accountId !== "all" && t.account_id !== accountId) return;
      if (t.status !== "closed") return;
      const k = dayKey(t.entry_time);
      m[k] = (m[k] ?? 0) + (t.net_pnl ?? 0);
    });
    return m;
  }, [trades.data, accountId]);

  const openNew = () => {
    const today = dayKey(new Date());
    const ex = journals.find((j) => j.day === today);
    setEditing(ex ?? { day: today, mood: 3, followed_rules: null });
  };

  const submit = async () => {
    if (!editing?.day) return;
    try {
      await save.mutateAsync({
        day: editing.day,
        pre_plan: editing.pre_plan?.trim() || null,
        bias: editing.bias?.trim() || null,
        review: editing.review?.trim() || null,
        mood: editing.mood ?? null,
        followed_rules: editing.followed_rules ?? null,
      });
      toast.success("ژورنال روزانه ذخیره شد");
      setEditing(null);
    } catch (e) {
      toast.error(faError(e));
    }
  };

  const remove = async () => {
    if (!editing?.id) return;
    try {
      await del.mutateAsync(editing.id);
      toast.success("حذف شد");
      setEditing(null);
    } catch (e) {
      toast.error(faError(e));
    }
  };

  return (
    <div className="space-y-3">
      <Button icon="plus" className="w-full" onClick={openNew}>
        یادداشت روزانه امروز
      </Button>
      {isLoading && <Skeleton className="h-24" />}
      {!isLoading && journals.length === 0 && <Empty icon="book" title="هنوز ژورنال روزانه‌ای ثبت نشده است" text="قبل از شروع بازار برنامه روز و بعد از پایان روز مرور خود را بنویسید." />}
      {journals.map((j) => {
        const net = dayNet[j.day];
        return (
          <button key={j.id} onClick={() => setEditing(j)} className="glass p-4 w-full text-right animate-fade-up active:scale-[0.99] transition-transform">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-bold">{fmtJWeekdayLong(j.day + "T12:00:00")}</div>
                <div className="text-[11px] text-muted">{fmtJLong(j.day + "T12:00:00")}</div>
              </div>
              <div className="flex items-center gap-3">
                {net !== undefined && (
                  <span className={cn("font-extrabold", pnlColor(net))} dir="ltr">
                    {fmtSigned(net)}
                  </span>
                )}
                <span className="text-2xl">{j.mood ? MOODS[j.mood - 1] : ""}</span>
              </div>
            </div>
            {j.pre_plan && <p className="text-[13px] text-muted mt-2 line-clamp-2 leading-6">📋 {j.pre_plan}</p>}
            {j.review && <p className="text-[13px] text-muted mt-1 line-clamp-2 leading-6">📝 {j.review}</p>}
            {j.followed_rules !== null && <div className={cn("text-[11px] mt-2", j.followed_rules ? "text-emerald-400" : "text-rose-400")}>{j.followed_rules ? "✓ قوانین رعایت شد" : "✗ قوانین رعایت نشد"}</div>}
          </button>
        );
      })}

      <Modal open={!!editing} onClose={() => setEditing(null)} title="ژورنال روزانه">
        {editing && (
          <div className="space-y-4">
            <Field label="تاریخ">
              <Input type="date" value={editing.day ?? ""} disabled={!!editing.id} onChange={(e) => setEditing({ ...editing, day: e.target.value })} />
            </Field>
            {editing.day && <div className="text-[12px] text-accent -mt-2">{fmtJLong(editing.day + "T12:00:00")}</div>}
            <Field label="برنامه قبل از بازار">
              <Textarea value={editing.pre_plan ?? ""} onChange={(e) => setEditing({ ...editing, pre_plan: e.target.value })} placeholder="سطوح مهم، سناریوها، قوانین امروز…" />
            </Field>
            <Field label="بایاس بازار">
              <Input value={editing.bias ?? ""} onChange={(e) => setEditing({ ...editing, bias: e.target.value })} placeholder="مثلاً: صعودی روی طلا" />
            </Field>
            <Field label="مرور پایان روز">
              <Textarea value={editing.review ?? ""} onChange={(e) => setEditing({ ...editing, review: e.target.value })} placeholder="چه چیزی خوب بود؟ چه چیزی باید بهتر شود؟" />
            </Field>
            <Field label="حال و حوصله امروز">
              <div className="flex justify-between">
                {MOODS.map((m, i) => (
                  <button key={m} type="button" onClick={() => setEditing({ ...editing, mood: i + 1 })} className={cn("w-14 h-14 rounded-2xl text-3xl border transition-all", editing.mood === i + 1 ? "bg-emerald-400/20 border-emerald-400 scale-110" : "border-white/10 bg-black/20")}>
                    {m}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="آیا به قوانین پایبند بودید؟">
              <Segmented
                value={editing.followed_rules === null || editing.followed_rules === undefined ? null : editing.followed_rules ? "yes" : "no"}
                onChange={(v) => setEditing({ ...editing, followed_rules: v === "yes" })}
                options={[
                  { value: "yes", label: "✓ بله", tone: "green" },
                  { value: "no", label: "✗ خیر", tone: "red" },
                ]}
              />
            </Field>
            <div className="flex gap-3 pt-1">
              <Button className="flex-1" onClick={submit} loading={save.isPending}>
                ذخیره
              </Button>
              {editing.id && (
                <Button variant="danger" onClick={remove} loading={del.isPending} aria-label="حذف">
                  <Icon name="trash" size={18} />
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
