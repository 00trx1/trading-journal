// ----- Settings → trading accounts + deposits / withdrawals -----
import { useState } from "react";
import { useAccounts, useCash, useDeleteAccount, useDeleteCash, useSaveAccount, useSaveCash, useTrades } from "../../hooks/data";
import { accountBalance } from "../../lib/calc";
import { fmtNum, parseNum, pnlColor, toEn } from "../../lib/format";
import { fmtJDate, fromLocalInput, toLocalInput } from "../../lib/jalali";
import { ACCOUNT_TYPES, CURRENCIES, type Account } from "../../lib/types";
import { faError } from "../../lib/supabase";
import { toast } from "../../store/ui";
import { Button, ConfirmDialog, Empty, Field, Input, Modal, Pill, Segmented, Select } from "../ui";
import { Icon } from "../icons";
import { cn } from "../../utils/cn";

export function AccountsSection() {
  const { data: accounts = [] } = useAccounts();
  const { data: cash = [] } = useCash();
  const trades = useTrades();
  const save = useSaveAccount();
  const del = useDeleteAccount();
  const saveCash = useSaveCash();
  const delCash = useDeleteCash();
  const [editing, setEditing] = useState<(Partial<Account> & { balanceStr?: string }) | null>(null);
  const [toDelete, setToDelete] = useState<Account | null>(null);
  const [cashForm, setCashForm] = useState({ account_id: "", type: "deposit" as "deposit" | "withdrawal", amount: "", note: "", when: toLocalInput(new Date()) });

  const submit = async () => {
    if (!editing?.name?.trim()) return toast.error("نام حساب را وارد کنید.");
    const bal = parseNum(toEn(editing.balanceStr ?? "0")) ?? 0;
    try {
      await save.mutateAsync({ id: editing.id, name: editing.name.trim(), broker: editing.broker?.trim() || null, type: editing.type ?? "live", currency: editing.currency ?? "USD", initial_balance: bal });
      toast.success("تنظیمات حساب ذخیره شد");
      setEditing(null);
    } catch (e) {
      toast.error(faError(e));
    }
  };

  const addCash = async () => {
    const amount = parseNum(toEn(cashForm.amount));
    const account_id = cashForm.account_id || accounts[0]?.id;
    if (!amount || amount <= 0) return toast.error("مبلغ را وارد کنید.");
    try {
      await saveCash.mutateAsync({ account_id, type: cashForm.type, amount, note: cashForm.note.trim() || null, occurred_at: fromLocalInput(cashForm.when) ?? new Date().toISOString() });
      setCashForm({ ...cashForm, amount: "", note: "" });
      toast.success(cashForm.type === "deposit" ? "واریز ثبت شد" : "برداشت ثبت شد");
    } catch (e) {
      toast.error(faError(e));
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2.5">
        {accounts.map((a) => {
          const bal = accountBalance(a, trades.data ?? [], cash);
          return (
            <div key={a.id} className="rounded-2xl bg-black/25 border border-emerald-400/15 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold">{a.name}</div>
                <Pill tone={a.type === "live" ? "green" : a.type === "demo" ? "cyan" : "amber"}>{ACCOUNT_TYPES[a.type]}</Pill>
              </div>
              <div className="text-[12px] text-muted mt-1">{a.broker || "بدون بروکر"} • {a.currency}</div>
              <div className="flex items-center justify-between mt-2">
                <div className="text-[12px] text-muted">موجودی فعلی</div>
                <div className={cn("font-extrabold", pnlColor(bal - Number(a.initial_balance)))} dir="ltr">
                  {fmtNum(bal)} {a.currency}
                </div>
              </div>
              <div className="flex gap-2 mt-3">
                <Button variant="soft" className="flex-1 !min-h-[42px] text-[13px]" icon="edit" onClick={() => setEditing({ ...a, balanceStr: String(a.initial_balance) })}>
                  ویرایش
                </Button>
                {accounts.length > 1 && (
                  <Button variant="danger" className="!min-h-[42px] !px-4" onClick={() => setToDelete(a)} aria-label="حذف حساب">
                    <Icon name="trash" size={16} />
                  </Button>
                )}
              </div>
            </div>
          );
        })}
        <Button variant="outline" className="w-full" icon="plus" onClick={() => setEditing({ type: "live", currency: "USD", balanceStr: "" })}>
          افزودن حساب جدید
        </Button>
      </div>

      <div className="border-t border-white/10 pt-4 space-y-3">
        <h4 className="font-bold text-[14px]">واریز / برداشت</h4>
        <p className="text-[12px] text-muted leading-6">این تراکنش‌ها موجودی را تغییر می‌دهند اما در آمار معاملاتی (سود، نرخ برد و …) حساب نمی‌شوند.</p>
        <Segmented
          value={cashForm.type}
          onChange={(v) => setCashForm({ ...cashForm, type: v })}
          options={[
            { value: "deposit", label: "⬇ واریز", tone: "green" },
            { value: "withdrawal", label: "⬆ برداشت", tone: "red" },
          ]}
        />
        <div className="grid grid-cols-2 gap-3">
          {accounts.length > 1 && (
            <Field label="حساب">
              <Select value={cashForm.account_id || accounts[0]?.id} onChange={(e) => setCashForm({ ...cashForm, account_id: e.target.value })}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="مبلغ">
            <Input dir="ltr" inputMode="decimal" value={cashForm.amount} onChange={(e) => setCashForm({ ...cashForm, amount: e.target.value })} />
          </Field>
          <Field label="تاریخ" className={accounts.length > 1 ? "col-span-2" : ""}>
            <Input type="datetime-local" value={cashForm.when} onChange={(e) => setCashForm({ ...cashForm, when: e.target.value })} />
          </Field>
        </div>
        <Field label="توضیح (اختیاری)">
          <Input value={cashForm.note} onChange={(e) => setCashForm({ ...cashForm, note: e.target.value })} />
        </Field>
        <Button className="w-full" onClick={addCash} loading={saveCash.isPending}>
          ثبت تراکنش
        </Button>
        {cash.length === 0 ? (
          <Empty icon="wallet" title="تراکنشی ثبت نشده است" />
        ) : (
          <div className="space-y-2">
            {cash.slice(0, 15).map((c) => (
              <div key={c.id} className="flex items-center gap-3 rounded-2xl bg-black/20 px-3 py-2.5">
                <span className={cn("w-9 h-9 rounded-full grid place-items-center text-lg", c.type === "deposit" ? "bg-emerald-400/15 text-emerald-300" : "bg-rose-500/15 text-rose-300")}>{c.type === "deposit" ? "⬇" : "⬆"}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-semibold" dir="ltr" style={{ textAlign: "right" }}>
                    {c.type === "deposit" ? "+" : "-"}{fmtNum(c.amount)} {accounts.find((a) => a.id === c.account_id)?.currency}
                  </div>
                  <div className="text-[11px] text-muted truncate">{fmtJDate(c.occurred_at)} {c.note ? `• ${c.note}` : ""}</div>
                </div>
                <button onClick={() => delCash.mutate(c.id)} className="w-10 h-10 grid place-items-center text-muted" aria-label="حذف">
                  <Icon name="trash" size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "ویرایش حساب" : "حساب جدید"}>
        {editing && (
          <div className="space-y-4">
            <Field label="نام حساب">
              <Input value={editing.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </Field>
            <Field label="بروکر">
              <Input value={editing.broker ?? ""} onChange={(e) => setEditing({ ...editing, broker: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="نوع حساب">
                <Select value={editing.type ?? "live"} onChange={(e) => setEditing({ ...editing, type: e.target.value as Account["type"] })}>
                  {Object.entries(ACCOUNT_TYPES).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </Select>
              </Field>
              <Field label="واحد پول">
                <Select value={editing.currency ?? "USD"} onChange={(e) => setEditing({ ...editing, currency: e.target.value })}>
                  {CURRENCIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="موجودی اولیه">
              <Input dir="ltr" inputMode="decimal" value={editing.balanceStr ?? ""} onChange={(e) => setEditing({ ...editing, balanceStr: e.target.value })} />
            </Field>
            <Button className="w-full" onClick={submit} loading={save.isPending}>
              ذخیره تنظیمات
            </Button>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!toDelete}
        danger
        title="حذف حساب"
        message={<>حساب «{toDelete?.name}» همراه با <b>تمام معاملات، تصاویر و تراکنش‌های آن</b> حذف می‌شود و قابل بازگشت نیست.</>}
        confirmText="حذف حساب"
        loading={del.isPending}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          try {
            await del.mutateAsync(toDelete!.id);
            toast.success("حساب حذف شد");
            setToDelete(null);
          } catch (e) {
            toast.error(faError(e));
          }
        }}
      />
    </div>
  );
}
