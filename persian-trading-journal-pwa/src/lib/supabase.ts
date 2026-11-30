import { createClient } from "@supabase/supabase-js";

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

/** false → show the friendly "setup required" screen instead of crashing */
export const isConfigured = Boolean(url && key && /^https?:\/\//.test(url));

// Only the PUBLIC anon key is ever used here. Security is enforced by Row Level Security.
export const supabase = createClient(
  isConfigured ? url! : "https://placeholder.supabase.co",
  isConfigured ? key! : "placeholder-anon-key",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);

export const BUCKET = "trade-images";

/** Translate Supabase / network errors into Persian messages */
export function faError(err: unknown): string {
  const msg = String((err as { message?: string })?.message ?? err ?? "").toLowerCase();
  if (!msg) return "خطای ناشناخته رخ داد.";
  if (msg.includes("failed to fetch") || msg.includes("network") || msg.includes("load failed"))
    return "اتصال اینترنت برقرار نیست یا سرور در دسترس نیست.";
  if (msg.includes("invalid login credentials")) return "ایمیل یا رمز عبور اشتباه است.";
  if (msg.includes("email not confirmed")) return "ایمیل شما هنوز تأیید نشده است. صندوق ایمیل خود را بررسی کنید.";
  if (msg.includes("user already registered") || msg.includes("already been registered"))
    return "این ایمیل قبلاً ثبت‌نام کرده است. وارد شوید.";
  if (msg.includes("password should be at least") || msg.includes("weak password"))
    return "رمز عبور ضعیف است. حداقل ۸ کاراکتر و ترکیبی از حروف و عدد استفاده کنید.";
  if (msg.includes("same password") || msg.includes("different from the old"))
    return "رمز جدید باید با رمز قبلی متفاوت باشد.";
  if (msg.includes("rate limit") || msg.includes("too many") || msg.includes("security purposes"))
    return "تعداد درخواست‌ها زیاد است. چند دقیقه بعد دوباره تلاش کنید.";
  if (msg.includes("invalid email") || msg.includes("unable to validate email")) return "فرمت ایمیل نادرست است.";
  if (msg.includes("jwt") || msg.includes("expired")) return "نشست شما منقضی شده است. دوباره وارد شوید.";
  if (msg.includes("invalid api key") || msg.includes("apikey")) return "کلید Supabase نامعتبر است (Invalid API key).";
  if (msg.includes("row-level security") || msg.includes("permission denied"))
    return "اجازه دسترسی ندارید. آیا فایل schema.sql را اجرا کرده‌اید؟";
  if (msg.includes("does not exist") || msg.includes("schema cache"))
    return "جدول‌ها در دیتابیس پیدا نشد. فایل supabase/schema.sql را اجرا کنید.";
  if (msg.includes("duplicate key")) return "این مورد قبلاً ثبت شده است.";
  return "خطا: " + ((err as { message?: string })?.message ?? String(err));
}
