// ----- App shell: background, offline banner, bottom navigation, first-account onboarding -----
import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Icon, type IconName } from "./icons";
import { cn } from "../utils/cn";
import { useOnline } from "../hooks/pwa";
import { useAccounts, useSaveAccount, useProfile } from "../hooks/data";
import { Button, Card, ErrorBox, Field, Input, Select, Skeleton } from "./ui";
import { CURRENCIES } from "../lib/types";
import { faError } from "../lib/supabase";
import { toast } from "../store/ui";
import { parseNum, toEn } from "../lib/format";
import { Logo } from "./Logo";

export function Background() {
  return <div className="app-bg" aria-hidden="true" />;
}

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div className="fixed top-0 inset-x-0 z-[80] bg-amber-500/95 text-black text-[13px] font-semibold py-2 px-3 flex items-center justify-center gap-2 safe-top">
      <Icon name="wifiOff" size={16} />
      اتصال اینترنت قطع است؛ برای مشاهده و ثبت داده‌ها به اینترنت نیاز است.
    </div>
  );
}

const NAV: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: "/", label: "داشبورد", icon: "home", end: true },
  { to: "/trades", label: "معاملات", icon: "list", end: true },
  { to: "/trades/new", label: "ثبت", icon: "plus" },
  { to: "/analytics", label: "آمار", icon: "chart" },
  { to: "/settings", label: "تنظیمات", icon: "gear" },
];

function BottomNav() {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-50 safe-bottom" aria-label="ناوبری اصلی">
      <div className="mx-auto max-w-lg md:max-w-xl bg-[rgba(4,22,14,0.94)] backdrop-blur-xl border-t border-emerald-400/20 rounded-t-3xl px-2 grid grid-cols-5 items-end h-[68px] shadow-[0_-8px_30px_rgba(0,0,0,0.5)]">
        {NAV.map((n) =>
          n.to === "/trades/new" ? (
            <NavLink key={n.to} to={n.to} className="flex flex-col items-center -mt-7 gap-1" aria-label="ثبت معامله جدید">
              <span className="w-16 h-16 rounded-full bg-gradient-to-br from-accent to-brand-2 grid place-items-center text-[#032014] fab-glow active:scale-95 transition-transform">
                <Icon name="plus" size={32} strokeWidth={2.8} />
              </span>
              <span className="text-[11px] font-semibold text-accent mb-1.5">ثبت</span>
            </NavLink>
          ) : (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn("flex flex-col items-center justify-center gap-1 h-full min-h-[56px] transition-colors", isActive ? "text-accent" : "text-slate-500")}>
              {({ isActive }) => (
                <>
                  <Icon name={n.icon} size={24} strokeWidth={isActive ? 2.4 : 1.9} />
                  <span className="text-[11px] font-semibold">{n.label}</span>
                </>
              )}
            </NavLink>
          )
        )}
      </div>
    </nav>
  );
}

/** First login: create the first trading account */
function Onboarding() {
  const save = useSaveAccount();
  const [name, setName] = useState("حساب اصلی");
  const [balance, setBalance] = useState("");
  const [currency, setCurrency] = useState("USD");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await save.mutateAsync({ name: name.trim() || "حساب اصلی", initial_balance: parseNum(toEn(balance)) ?? 0, currency, type: "live" });
      toast.success("حساب معاملاتی ساخته شد");
    } catch (err) {
      toast.error(faError(err));
    }
  };
  return (
    <div className="min-h-dvh flex items-center justify-center p-4">
      <Card strong className="w-full max-w-md !p-6">
        <div className="flex flex-col items-center text-center mb-5">
          <Logo size={64} />
          <h1 className="text-xl font-extrabold mt-3">به ژورنال معاملاتی خوش آمدید</h1>
          <p className="text-[13px] text-muted mt-2 leading-7">برای شروع، اولین حساب معاملاتی خود را بسازید. بعداً می‌توانید حساب‌های بیشتری اضافه کنید.</p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <Field label="نام حساب">
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="موجودی اولیه">
              <Input inputMode="decimal" dir="ltr" placeholder="10000" value={balance} onChange={(e) => setBalance(e.target.value)} />
            </Field>
            <Field label="واحد پول">
              <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {CURRENCIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Button type="submit" className="w-full" loading={save.isPending}>
            شروع کنید
          </Button>
        </form>
      </Card>
    </div>
  );
}

export function AppLayout() {
  const loc = useLocation();
  const nav = useNavigate();
  const accounts = useAccounts();
  const profile = useProfile();
  const hideNav = /^\/trades\/(new|[^/]+\/edit)/.test(loc.pathname);

  const loading = accounts.isLoading || profile.isLoading;
  const error = accounts.error || profile.error;

  return (
    <div className="min-h-dvh">
      <Background />
      <OfflineBanner />
      {loading ? (
        <div className="max-w-lg mx-auto p-4 pt-10 space-y-3">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-40" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : error ? (
        <div className="max-w-lg mx-auto p-4 pt-16">
          <ErrorBox message={faError(error)} onRetry={() => { accounts.refetch(); profile.refetch(); nav(0); }} />
        </div>
      ) : (accounts.data ?? []).length === 0 ? (
        <Onboarding />
      ) : (
        <>
          <main className={cn("mx-auto max-w-lg md:max-w-4xl px-4 pt-[calc(env(safe-area-inset-top)+14px)]", hideNav ? "pb-40" : "pb-36")}>
            <Outlet />
          </main>
          {!hideNav && <BottomNav />}
        </>
      )}
    </div>
  );
}
