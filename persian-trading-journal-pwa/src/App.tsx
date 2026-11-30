import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth";
import { isConfigured } from "./lib/supabase";
import { AppLayout, Background } from "./components/Layout";
import { Toaster, Spinner } from "./components/ui";
import { Logo } from "./components/Logo";
import { Welcome, Login, Signup, Forgot, ResetPassword, ConfirmEmail } from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Trades from "./pages/Trades";
import TradeForm from "./pages/TradeForm";
import TradeDetail from "./pages/TradeDetail";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";

/** Shown when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are missing */
function SetupRequired() {
  return (
    <div className="min-h-dvh flex items-center justify-center p-5">
      <Background />
      <div className="glass-strong p-6 max-w-md w-full text-center">
        <div className="flex justify-center mb-4">
          <Logo size={64} />
        </div>
        <h1 className="text-xl font-extrabold mb-3">نیاز به راه‌اندازی</h1>
        <p className="text-[14px] text-muted leading-7">اتصال به پایگاه داده (Supabase) هنوز تنظیم نشده است.</p>
        <ol className="text-right text-[13px] leading-8 mt-4 list-decimal pr-5 text-mint">
          <li>در Cloudflare Pages (یا فایل <span dir="ltr">.env</span>) دو متغیر زیر را اضافه کنید:</li>
        </ol>
        <div dir="ltr" className="text-left bg-black/40 rounded-2xl p-3 text-[12px] text-accent my-3 font-mono leading-6">
          VITE_SUPABASE_URL
          <br />
          VITE_SUPABASE_ANON_KEY
        </div>
        <p className="text-[13px] text-muted leading-7">سپس پروژه را دوباره Deploy کنید. راهنمای کامل در فایل README.md است.</p>
      </div>
    </div>
  );
}

function Splash() {
  return (
    <div className="min-h-dvh grid place-items-center">
      <Background />
      <div className="flex flex-col items-center gap-4">
        <Logo size={72} />
        <Spinner size={26} className="text-accent" />
      </div>
    </div>
  );
}

function Protected({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Splash />;
  if (!session) {
    if (loc.pathname === "/") return <Navigate to="/welcome" replace />;
    return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  }
  return <>{children}</>;
}

/** After opening a recovery e-mail link, always land on /reset-password */
function RecoveryRedirect() {
  const { recovery } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  useEffect(() => {
    if (recovery && loc.pathname !== "/reset-password") nav("/reset-password", { replace: true });
  }, [recovery, loc.pathname, nav]);
  return null;
}

export default function App() {
  if (!isConfigured) return <SetupRequired />;
  return (
    <BrowserRouter>
      <AuthProvider>
        <RecoveryRedirect />
        <Routes>
          <Route path="/welcome" element={<Welcome />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot" element={<Forgot />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/confirm-email" element={<ConfirmEmail />} />
          <Route
            element={
              <Protected>
                <AppLayout />
              </Protected>
            }
          >
            <Route path="/" element={<Dashboard />} />
            <Route path="/trades" element={<Trades />} />
            <Route path="/trades/new" element={<TradeForm />} />
            <Route path="/trades/:id" element={<TradeDetail />} />
            <Route path="/trades/:id/edit" element={<TradeForm />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toaster />
      </AuthProvider>
    </BrowserRouter>
  );
}
