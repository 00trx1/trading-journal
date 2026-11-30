// ----- Auth pages: Welcome, Login, Signup, Forgot password, Reset password, Confirm e-mail -----
import { useEffect, useState, type ReactNode, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { supabase, faError } from "../lib/supabase";
import { useAuth } from "../auth";
import { Background } from "../components/Layout";
import { Logo } from "../components/Logo";
import { Button, Card, Field, Input } from "../components/ui";
import { Icon, type IconName } from "../components/icons";
import { cn } from "../utils/cn";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function AuthShell({ title, subtitle, children, back }: { title: string; subtitle?: string; children: ReactNode; back?: boolean }) {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-4 py-8 safe-top safe-bottom">
      <Background />
      <div className="w-full max-w-md">
        {back && (
          <Link to="/welcome" className="inline-flex items-center gap-1 text-muted text-[13px] mb-3 min-h-[44px]">
            <Icon name="arrowRight" size={16} /> صفحه معرفی
          </Link>
        )}
        <div className="flex flex-col items-center text-center mb-6">
          <Logo size={68} />
          <h1 className="text-2xl font-extrabold mt-4">{title}</h1>
          {subtitle && <p className="text-[13px] text-muted mt-2 leading-7">{subtitle}</p>}
        </div>
        <Card strong className="!p-5">
          {children}
        </Card>
      </div>
    </div>
  );
}

function PasswordInput({ value, onChange, placeholder, autoComplete }: { value: string; onChange: (v: string) => void; placeholder?: string; autoComplete?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input dir="ltr" type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} className="!pl-12" />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute left-1 top-1/2 -translate-y-1/2 w-11 h-11 grid place-items-center text-muted" aria-label={show ? "پنهان کردن رمز" : "نمایش رمز"}>
        <Icon name={show ? "eyeOff" : "eye"} size={20} />
      </button>
    </div>
  );
}

function strength(pw: string): { score: number; label: string; color: string } {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  const score = Math.min(4, s);
  const map = [
    { label: "خیلی ضعیف", color: "bg-rose-500" },
    { label: "ضعیف", color: "bg-rose-400" },
    { label: "متوسط", color: "bg-amber-400" },
    { label: "قوی", color: "bg-emerald-400" },
    { label: "خیلی قوی", color: "bg-emerald-300" },
  ];
  return { score, ...map[pw ? score : 0] };
}

function StrengthMeter({ pw }: { pw: string }) {
  const s = strength(pw);
  if (!pw) return null;
  return (
    <div className="mt-2">
      <div className="flex gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={cn("h-1.5 flex-1 rounded-full", i < Math.max(1, s.score) ? s.color : "bg-white/10")} />
        ))}
      </div>
      <div className="text-[11px] text-muted mt-1">قدرت رمز عبور: {s.label}</div>
    </div>
  );
}

function FormError({ msg }: { msg: string }) {
  if (!msg) return null;
  return <div className="bg-rose-500/15 border border-rose-400/30 text-rose-200 text-[13px] rounded-2xl px-4 py-3 leading-6">{msg}</div>;
}

// ------------------------------------------------------------------ Welcome
export function Welcome() {
  const { session, loading } = useAuth();
  if (!loading && session) return <Navigate to="/" replace />;
  const feats: [IconName, string][] = [
    ["book", "ثبت کامل معاملات با تصویر چارت و یادداشت"],
    ["chart", "آمار و تحلیل حرفه‌ای: منحنی سرمایه، پروفیت فاکتور، دراودان"],
    ["bulb", "تحلیل روانشناسی و پایبندی به پلان معاملاتی"],
    ["download", "خروجی و ورودی اکسل، پشتیبان‌گیری کامل"],
    ["shield", "ژورنال خصوصی شما؛ هیچ‌کس جز خودتان داده‌ها را نمی‌بیند"],
  ];
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-5 safe-top safe-bottom">
      <Background />
      <div className="w-full max-w-md text-center">
        <div className="flex justify-center">
          <div className="rounded-[34px] shadow-[0_0_60px_rgba(16,185,129,0.35)]">
            <Logo size={104} />
          </div>
        </div>
        <h1 className="text-3xl font-extrabold mt-6 text-mint">ژورنال معاملاتی</h1>
        <p className="text-accent text-sm mt-1 font-semibold" dir="ltr">Trading Journal</p>
        <p className="text-muted text-[14px] mt-3 leading-7">دستیار شخصی شما برای ثبت، تحلیل و بهبود معاملات</p>
        <div className="glass p-4 mt-6 text-right space-y-3">
          {feats.map(([ic, t]) => (
            <div key={t} className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-emerald-400/15 text-accent grid place-items-center shrink-0">
                <Icon name={ic} size={18} />
              </span>
              <span className="text-[13px] leading-6 pt-1.5">{t}</span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 mt-6">
          <Link to="/signup">
            <Button className="w-full !min-h-[54px] text-base">ثبت‌نام</Button>
          </Link>
          <Link to="/login">
            <Button variant="outline" className="w-full !min-h-[54px] text-base">
              ورود
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Login
export function Login() {
  const nav = useNavigate();
  const loc = useLocation();
  const { session } = useAuth();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const from = (loc.state as { from?: string } | null)?.from || "/";

  useEffect(() => {
    if (session) nav(from, { replace: true });
  }, [session, nav, from]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!EMAIL_RE.test(email.trim())) return setErr("ایمیل را به‌درستی وارد کنید.");
    if (!pw) return setErr("رمز عبور را وارد کنید.");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    setBusy(false);
    if (error) return setErr(faError(error));
    nav(from, { replace: true });
  };

  return (
    <AuthShell title="ورود به حساب" subtitle="برای مشاهده ژورنال شخصی خود وارد شوید" back>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError msg={err} />
        <Field label="ایمیل">
          <Input dir="ltr" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="رمز عبور">
          <PasswordInput value={pw} onChange={setPw} autoComplete="current-password" placeholder="••••••••" />
        </Field>
        <div className="text-left">
          <Link to="/forgot" className="text-[13px] text-accent">
            فراموشی رمز عبور؟
          </Link>
        </div>
        <Button type="submit" className="w-full" loading={busy}>
          ورود
        </Button>
        <p className="text-center text-[13px] text-muted">
          حساب ندارید؟{" "}
          <Link to="/signup" className="text-accent font-bold">
            ثبت‌نام کنید
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

// ------------------------------------------------------------------ Signup
export function Signup() {
  const nav = useNavigate();
  const { session } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session) nav("/", { replace: true });
  }, [session, nav]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!EMAIL_RE.test(email.trim())) return setErr("ایمیل را به‌درستی وارد کنید.");
    if (pw.length < 8) return setErr("رمز عبور باید حداقل ۸ کاراکتر باشد.");
    if (strength(pw).score < 2) return setErr("رمز عبور ضعیف است؛ از ترکیب حروف و عدد استفاده کنید.");
    if (pw !== pw2) return setErr("تکرار رمز عبور با رمز عبور یکسان نیست.");
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: pw,
      options: { data: { display_name: name.trim() }, emailRedirectTo: window.location.origin },
    });
    setBusy(false);
    if (error) return setErr(faError(error));
    if (data.user && data.user.identities && data.user.identities.length === 0) return setErr("این ایمیل قبلاً ثبت‌نام کرده است. وارد شوید.");
    if (data.session) return nav("/", { replace: true });
    nav("/confirm-email", { replace: true, state: { email: email.trim() } });
  };

  return (
    <AuthShell title="ایجاد حساب جدید" subtitle="هر کاربر ژورنال کاملاً خصوصی و مخصوص خودش را دارد" back>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError msg={err} />
        <Field label="نام نمایشی (اختیاری)">
          <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="مثلاً: علی" />
        </Field>
        <Field label="ایمیل">
          <Input dir="ltr" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="رمز عبور (حداقل ۸ کاراکتر)">
          <PasswordInput value={pw} onChange={setPw} autoComplete="new-password" />
          <StrengthMeter pw={pw} />
        </Field>
        <Field label="تکرار رمز عبور">
          <PasswordInput value={pw2} onChange={setPw2} autoComplete="new-password" />
        </Field>
        <Button type="submit" className="w-full" loading={busy}>
          ثبت‌نام
        </Button>
        <p className="text-center text-[13px] text-muted">
          قبلاً ثبت‌نام کرده‌اید؟{" "}
          <Link to="/login" className="text-accent font-bold">
            ورود
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

// ------------------------------------------------------------------ Confirm e-mail
export function ConfirmEmail() {
  const loc = useLocation();
  const email = (loc.state as { email?: string } | null)?.email;
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const resend = async () => {
    if (!email) return;
    setBusy(true);
    const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: window.location.origin } });
    setBusy(false);
    setMsg(error ? faError(error) : "ایمیل تأیید دوباره ارسال شد.");
  };
  return (
    <AuthShell title="ایمیل خود را بررسی کنید">
      <div className="text-center space-y-4">
        <div className="w-20 h-20 mx-auto rounded-full bg-emerald-400/15 grid place-items-center text-accent text-4xl">✉️</div>
        <p className="text-[14px] leading-7 text-mint">
          لینک تأیید حساب به {email ? <b dir="ltr">{email}</b> : "ایمیل شما"} ارسال شد. روی لینک داخل ایمیل بزنید و سپس وارد شوید.
        </p>
        <p className="text-[12px] text-muted leading-6">اگر ایمیل را نمی‌بینید، پوشه «اسپم» را هم نگاه کنید.</p>
        {msg && <div className="text-[13px] text-accent">{msg}</div>}
        {email && (
          <Button variant="soft" className="w-full" onClick={resend} loading={busy}>
            ارسال دوباره ایمیل
          </Button>
        )}
        <Link to="/login">
          <Button className="w-full mt-2">رفتن به صفحه ورود</Button>
        </Link>
      </div>
    </AuthShell>
  );
}

// ------------------------------------------------------------------ Forgot password
export function Forgot() {
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!EMAIL_RE.test(email.trim())) return setErr("ایمیل را به‌درستی وارد کنید.");
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    if (error) return setErr(faError(error));
    setSent(true);
  };
  return (
    <AuthShell title="فراموشی رمز عبور" subtitle="ایمیل خود را وارد کنید تا لینک تغییر رمز برایتان ارسال شود" back>
      {sent ? (
        <div className="text-center space-y-4">
          <div className="text-4xl">📬</div>
          <p className="text-[14px] leading-7">اگر این ایمیل ثبت شده باشد، لینک تغییر رمز عبور برای شما ارسال شد.</p>
          <Link to="/login">
            <Button className="w-full">بازگشت به ورود</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <FormError msg={err} />
          <Field label="ایمیل">
            <Input dir="ltr" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </Field>
          <Button type="submit" className="w-full" loading={busy}>
            ارسال لینک بازیابی
          </Button>
          <p className="text-center text-[13px]">
            <Link to="/login" className="text-accent">
              بازگشت به ورود
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}

// ------------------------------------------------------------------ Reset password (recovery link)
export function ResetPassword() {
  const nav = useNavigate();
  const { session, loading, clearRecovery } = useAuth();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [waited, setWaited] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setWaited(true), 2500);
    return () => clearTimeout(t);
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    if (pw.length < 8) return setErr("رمز عبور باید حداقل ۸ کاراکتر باشد.");
    if (pw !== pw2) return setErr("تکرار رمز عبور یکسان نیست.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setErr(faError(error));
    clearRecovery();
    nav("/", { replace: true });
  };

  if (!session && (loading || !waited)) {
    return (
      <AuthShell title="تغییر رمز عبور">
        <div className="text-center text-muted py-6">در حال بررسی لینک…</div>
      </AuthShell>
    );
  }
  if (!session) {
    return (
      <AuthShell title="لینک نامعتبر است">
        <div className="text-center space-y-4">
          <p className="text-[14px] leading-7 text-muted">لینک بازیابی منقضی شده یا نامعتبر است. دوباره درخواست دهید.</p>
          <Link to="/forgot">
            <Button className="w-full">درخواست لینک جدید</Button>
          </Link>
        </div>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="تغییر رمز عبور" subtitle="رمز عبور جدید خود را وارد کنید">
      <form onSubmit={submit} className="space-y-4">
        <FormError msg={err} />
        <Field label="رمز عبور جدید">
          <PasswordInput value={pw} onChange={setPw} autoComplete="new-password" />
          <StrengthMeter pw={pw} />
        </Field>
        <Field label="تکرار رمز عبور جدید">
          <PasswordInput value={pw2} onChange={setPw2} autoComplete="new-password" />
        </Field>
        <Button type="submit" className="w-full" loading={busy}>
          ذخیره رمز جدید
        </Button>
      </form>
    </AuthShell>
  );
}
