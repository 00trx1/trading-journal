import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { useProfile, useUpdateProfile, removeAllUserFiles } from "../hooks/data";
import { supabase, faError } from "../lib/supabase";
import { toast } from "../store/ui";
import { useInstallPrompt } from "../hooks/pwa";
import { Button, Card, ConfirmDialog, Field, Input, Modal, PageHeader } from "../components/ui";
import { Icon, type IconName } from "../components/icons";
import { AccountsSection } from "../components/settings/AccountsSection";
import { RulesSection } from "../components/settings/RulesSection";
import { StorageSection } from "../components/settings/StorageSection";
import { DemoSection, ExportSection } from "../components/settings/DataSection";
import { ImportWizard } from "../components/settings/ImportWizard";
import { cn } from "../utils/cn";

function Accordion({ icon, title, children, defaultOpen }: { icon: IconName; title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <div className="glass overflow-hidden animate-fade-up">
      <button onClick={() => setOpen((o) => !o)} className="w-full min-h-[60px] px-4 flex items-center gap-3 text-right" aria-expanded={open}>
        <span className="w-10 h-10 rounded-xl bg-emerald-400/15 text-accent grid place-items-center shrink-0">
          <Icon name={icon} size={20} />
        </span>
        <span className="flex-1 font-bold text-[15px]">{title}</span>
        <Icon name="chevDown" size={20} className={cn("text-muted transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="px-4 pb-5 pt-1 border-t border-white/5">{children}</div>}
    </div>
  );
}

function InstallSection() {
  const { canInstall, installed, install } = useInstallPrompt();
  return (
    <div className="space-y-4">
      {installed ? (
        <div className="rounded-2xl bg-emerald-400/10 border border-emerald-400/30 text-emerald-200 p-3 text-[13px]">✓ برنامه روی دستگاه شما نصب شده است.</div>
      ) : (
        <Button className="w-full" icon="download" disabled={!canInstall} onClick={install}>
          {canInstall ? "نصب برنامه روی دستگاه" : "دکمه نصب در دسترس نیست (راهنما را ببینید)"}
        </Button>
      )}
      <ol className="list-decimal pr-5 text-[13px] leading-8 text-mint/90 space-y-1">
        <li>سایت را در مرورگر <b>Chrome</b> گوشی اندروید باز کنید.</li>
        <li>روی منوی سه‌نقطه ⋮ (بالای صفحه) بزنید.</li>
        <li>گزینه <b>«Install app»</b> یا <b>«افزودن به صفحه اصلی»</b> را انتخاب کنید.</li>
        <li>نصب را تأیید کنید؛ آیکن «ژورنال معاملاتی» روی صفحه اصلی گوشی ساخته می‌شود.</li>
      </ol>
      <p className="text-[12px] text-muted leading-6">در آیفون: Safari ← دکمه اشتراک‌گذاری ← «Add to Home Screen».</p>
    </div>
  );
}

function ProfileSection() {
  const nav = useNavigate();
  const { user, signOut } = useAuth();
  const { data: profile } = useProfile();
  const update = useUpdateProfile();
  const [name, setName] = useState<string | null>(null);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [delOpen, setDelOpen] = useState(false);
  const [delText, setDelText] = useState("");
  const [delBusy, setDelBusy] = useState(false);
  const [outOpen, setOutOpen] = useState(false);

  const saveName = async () => {
    try {
      await update.mutateAsync({ display_name: (name ?? profile?.display_name ?? "").trim() || null });
      await supabase.auth.updateUser({ data: { display_name: (name ?? "").trim() } });
      toast.success("نام ذخیره شد");
    } catch (e) {
      toast.error(faError(e));
    }
  };

  const changePw = async () => {
    if (pw.length < 8) return toast.error("رمز عبور باید حداقل ۸ کاراکتر باشد.");
    if (pw !== pw2) return toast.error("تکرار رمز عبور یکسان نیست.");
    setPwBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setPwBusy(false);
    if (error) return toast.error(faError(error));
    setPw("");
    setPw2("");
    toast.success("رمز عبور تغییر کرد");
  };

  const deleteAll = async () => {
    if (!user) return;
    setDelBusy(true);
    try {
      await removeAllUserFiles(user.id); // images first (Storage API)
      const { error } = await supabase.rpc("delete_my_account");
      if (error) throw error;
      await signOut();
      toast.success("حساب و تمام داده‌ها حذف شد");
      nav("/welcome", { replace: true });
    } catch (e) {
      toast.error(faError(e));
    } finally {
      setDelBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-black/25 p-3.5 text-[13px]">
        ایمیل: <b dir="ltr">{user?.email}</b>
      </div>
      <Field label="نام نمایشی">
        <div className="flex gap-2">
          <Input value={name ?? profile?.display_name ?? ""} onChange={(e) => setName(e.target.value)} />
          <Button variant="soft" onClick={saveName} loading={update.isPending}>
            ذخیره
          </Button>
        </div>
      </Field>
      <div className="space-y-3 border-t border-white/10 pt-4">
        <h4 className="font-bold text-[14px]">تغییر رمز عبور</h4>
        <Input dir="ltr" type="password" autoComplete="new-password" placeholder="رمز جدید (حداقل ۸ کاراکتر)" value={pw} onChange={(e) => setPw(e.target.value)} />
        <Input dir="ltr" type="password" autoComplete="new-password" placeholder="تکرار رمز جدید" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        <Button className="w-full" variant="outline" onClick={changePw} loading={pwBusy}>
          تغییر رمز عبور
        </Button>
      </div>
      <Button className="w-full" variant="soft" icon="logout" onClick={() => setOutOpen(true)}>
        خروج از حساب
      </Button>
      <div className="rounded-2xl border border-rose-400/30 bg-rose-500/5 p-4 space-y-3">
        <h4 className="font-bold text-rose-300 text-[14px]">منطقه خطر</h4>
        <p className="text-[12px] text-muted leading-6">با حذف حساب، تمام معاملات، تصاویر، حساب‌ها و تنظیمات شما برای همیشه پاک می‌شود.</p>
        <Button variant="danger" className="w-full" icon="trash" onClick={() => setDelOpen(true)}>
          حذف حساب و تمام داده‌ها
        </Button>
      </div>

      <ConfirmDialog open={outOpen} title="خروج از حساب" message="آیا می‌خواهید از حساب خود خارج شوید؟" confirmText="خروج" onClose={() => setOutOpen(false)} onConfirm={async () => { await signOut(); nav("/welcome", { replace: true }); }} />

      <Modal open={delOpen} onClose={() => setDelOpen(false)} title="حذف حساب و تمام داده‌ها">
        <div className="space-y-4">
          <div className="rounded-2xl bg-rose-500/10 border border-rose-400/30 text-rose-100 text-[13px] leading-7 p-3">
            ⚠️ این کار <b>غیرقابل بازگشت</b> است. همه معاملات، عکس‌ها، حساب‌ها و ژورنال‌های شما حذف می‌شود. پیشنهاد می‌کنیم قبل از آن از «خروجی اکسل / پشتیبان کامل» نسخه بگیرید.
          </div>
          <Field label="برای تأیید، کلمه «حذف» را بنویسید">
            <Input value={delText} onChange={(e) => setDelText(e.target.value)} placeholder="حذف" />
          </Field>
          <Button variant="danger" className="w-full" disabled={delText.trim() !== "حذف"} loading={delBusy} onClick={deleteAll}>
            حذف دائمی همه چیز
          </Button>
        </div>
      </Modal>
    </div>
  );
}

export default function Settings() {
  return (
    <div className="space-y-3">
      <PageHeader title="تنظیمات و خروجی" subtitle="حساب‌ها، قوانین، تصاویر، اکسل و حساب کاربری" />
      <Card className="!p-3 flex items-center gap-3 text-[12px] text-muted">
        <Icon name="shield" size={18} className="text-accent shrink-0" />
        داده‌های شما کاملاً خصوصی است و فقط با ورود به حساب خودتان قابل مشاهده است.
      </Card>
      <Accordion icon="wallet" title="حساب معاملاتی" defaultOpen>
        <AccountsSection />
      </Accordion>
      <Accordion icon="shield" title="ریسک و قوانین">
        <RulesSection />
      </Accordion>
      <Accordion icon="image" title="تصاویر و فضای ذخیره‌سازی">
        <StorageSection />
      </Accordion>
      <Accordion icon="download" title="خروجی اکسل (Export)">
        <ExportSection />
      </Accordion>
      <Accordion icon="upload" title="ورود از اکسل (Import)">
        <ImportWizard />
      </Accordion>
      <Accordion icon="phone" title="نصب روی اندروید">
        <InstallSection />
      </Accordion>
      <Accordion icon="zap" title="داده‌های نمونه">
        <DemoSection />
      </Accordion>
      <Accordion icon="user" title="حساب کاربری">
        <ProfileSection />
      </Accordion>
      <p className="text-center text-[11px] text-muted pt-2">ژورنال معاملاتی • نسخه ۱٫۰</p>
    </div>
  );
}
