// ----- Reusable UI kit: Card, Button, Field, Input, Segmented, Modal, Toaster, Skeleton … -----
import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "../utils/cn";
import { Icon, type IconName } from "./icons";
import { useToasts } from "../store/ui";

export function Card({ className, children, onClick, strong }: { className?: string; children: ReactNode; onClick?: () => void; strong?: boolean }) {
  return (
    <div onClick={onClick} className={cn(strong ? "glass-strong" : "glass", "p-4 animate-fade-up", onClick && "cursor-pointer active:scale-[0.99] transition-transform", className)}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h3 className="font-bold text-[15px] text-mint">{children}</h3>
      {action}
    </div>
  );
}

type BtnVariant = "primary" | "ghost" | "danger" | "outline" | "soft";
export function Button({
  variant = "primary",
  loading,
  icon,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; loading?: boolean; icon?: IconName }) {
  const styles: Record<BtnVariant, string> = {
    primary: "bg-gradient-to-l from-brand-2 to-brand text-[#032014] font-bold shadow-[0_6px_22px_rgba(16,185,129,0.4)] active:brightness-90",
    ghost: "bg-transparent text-muted hover:text-mint",
    danger: "bg-rose-500/90 text-white font-bold active:brightness-90",
    outline: "border border-emerald-400/30 text-accent bg-emerald-400/5 active:bg-emerald-400/15",
    soft: "bg-emerald-400/10 text-mint border border-emerald-400/15 active:bg-emerald-400/20",
  };
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={cn("min-h-[48px] px-5 rounded-2xl text-[15px] inline-flex items-center justify-center gap-2 transition-all select-none", styles[variant], className)}
    >
      {loading ? <Spinner size={18} /> : icon ? <Icon name={icon} size={18} /> : null}
      {children}
    </button>
  );
}

export function Spinner({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg className={cn("animate-spin", className)} width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} />;
}

export function Field({ label, error, hint, children, className }: { label?: ReactNode; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("block text-right", className)} role="group">
      {label && <span className="block text-[13px] text-muted mb-1.5 font-medium">{label}</span>}
      {children}
      {hint && !error && <span className="block text-[11px] text-muted/80 mt-1">{hint}</span>}
      {error && <span className="block text-[12px] text-rose-400 mt-1">{error}</span>}
    </div>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cn("field-input", className)} />;
}
export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={cn("field-input", className)} />;
}
export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={cn("field-input", className)}>
      {children}
    </select>
  );
}

export function Pill({ children, tone = "neutral", className }: { children: ReactNode; tone?: "green" | "red" | "gray" | "cyan" | "neutral" | "amber"; className?: string }) {
  const t = {
    green: "bg-emerald-400/15 text-emerald-300 border-emerald-400/30",
    red: "bg-rose-500/15 text-rose-300 border-rose-400/30",
    gray: "bg-slate-400/15 text-slate-300 border-slate-400/25",
    cyan: "bg-cyan-400/15 text-cyan-300 border-cyan-400/30",
    amber: "bg-amber-400/15 text-amber-300 border-amber-400/30",
    neutral: "bg-white/5 text-muted border-white/10",
  }[tone];
  return <span className={cn("inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap", t, className)}>{children}</span>;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: ReactNode; tone?: "green" | "red" | "cyan" | "neutral" }[];
  value: T | null | undefined;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-2", className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
      {options.map((o) => {
        const active = value === o.value;
        const tone = o.tone ?? "green";
        const on = {
          green: "bg-emerald-400/20 border-emerald-400 text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.35)]",
          red: "bg-rose-500/20 border-rose-400 text-rose-300 shadow-[0_0_14px_rgba(244,84,108,0.3)]",
          cyan: "bg-cyan-400/20 border-cyan-300 text-cyan-200 shadow-[0_0_14px_rgba(34,211,238,0.3)]",
          neutral: "bg-white/10 border-white/40 text-white",
        }[tone];
        return (
          <button
            type="button"
            key={o.value}
            onClick={() => onChange(o.value)}
            className={cn("min-h-[48px] rounded-2xl border text-[14px] font-semibold transition-all px-2", active ? on : "border-emerald-400/15 bg-black/20 text-muted")}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Horizontal scrollable chips */
export function Chip({ active, children, onClick, className }: { active?: boolean; children: ReactNode; onClick?: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "shrink-0 min-h-[40px] px-3 rounded-full border text-[13px] font-medium inline-flex items-center gap-2 transition-all",
        active ? "bg-emerald-400/20 border-emerald-400 text-emerald-200" : "bg-black/20 border-emerald-400/15 text-muted active:bg-emerald-400/10",
        className
      )}
    >
      {children}
    </button>
  );
}

export function Modal({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end md:items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg max-h-[90dvh] overflow-y-auto glass !rounded-b-none md:!rounded-b-[20px] p-5 animate-fade-up bg-[rgba(6,26,18,0.97)]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg">{title}</h3>
          <button onClick={onClose} className="w-10 h-10 grid place-items-center rounded-full bg-white/5 text-muted" aria-label="بستن">
            <Icon name="x" size={18} />
          </button>
        </div>
        {children}
        {footer && <div className="mt-5 flex gap-3">{footer}</div>}
        <div className="safe-bottom" />
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmText = "تأیید",
  danger,
  loading,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmText?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant={danger ? "danger" : "primary"} className="flex-1" onClick={onConfirm} loading={loading}>
            {confirmText}
          </Button>
          <Button variant="soft" className="flex-1" onClick={onClose}>
            انصراف
          </Button>
        </>
      }
    >
      <div className="text-[14px] text-muted leading-7">{message}</div>
    </Modal>
  );
}

export function Empty({ icon = "list", title, text, action }: { icon?: IconName; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="glass p-8 text-center flex flex-col items-center gap-3 animate-fade-up">
      <div className="w-16 h-16 rounded-full bg-emerald-400/10 grid place-items-center text-accent">
        <Icon name={icon} size={30} />
      </div>
      <div className="font-bold text-mint">{title}</div>
      {text && <div className="text-[13px] text-muted leading-7">{text}</div>}
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, left, right }: { title: ReactNode; subtitle?: ReactNode; left?: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-3 mb-4 pt-1">
      <div className="min-w-0">
        <h1 className="text-[22px] font-extrabold text-mint leading-tight">{title}</h1>
        {subtitle && <p className="text-[13px] text-muted mt-1">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {right}
        {left}
      </div>
    </header>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="glass p-5 text-center border-rose-400/30">
      <div className="text-rose-300 text-[14px] leading-7 mb-3">{message}</div>
      {onRetry && (
        <Button variant="outline" onClick={onRetry} icon="refresh">
          تلاش دوباره
        </Button>
      )}
    </div>
  );
}

export function Toaster() {
  const items = useToasts((s) => s.items);
  const remove = useToasts((s) => s.remove);
  return (
    <div className="fixed top-3 inset-x-3 z-[90] flex flex-col gap-2 items-center pointer-events-none safe-top">
      {items.map((t) => (
        <div
          key={t.id}
          onClick={() => remove(t.id)}
          className={cn(
            "pointer-events-auto max-w-md w-full px-4 py-3 rounded-2xl text-[14px] font-medium flex items-center gap-2 animate-pop shadow-xl backdrop-blur-md border",
            t.type === "success" && "bg-emerald-900/90 border-emerald-400/50 text-emerald-100",
            t.type === "error" && "bg-rose-950/90 border-rose-400/50 text-rose-100",
            t.type === "info" && "bg-slate-900/90 border-cyan-400/40 text-cyan-100"
          )}
        >
          <Icon name={t.type === "success" ? "check" : t.type === "error" ? "warning" : "info"} size={18} />
          <span className="flex-1">{t.message}</span>
        </div>
      ))}
    </div>
  );
}

/** Simple on/off switch */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-3 min-h-[44px] text-right w-full" role="switch" aria-checked={checked}>
      <span className={cn("relative w-12 h-7 rounded-full transition-colors shrink-0", checked ? "bg-brand" : "bg-white/15")}>
        <span className={cn("absolute top-1 w-5 h-5 rounded-full bg-white transition-all", checked ? "right-1" : "right-6")} />
      </span>
      {label && <span className="text-[14px] text-mint flex-1">{label}</span>}
    </button>
  );
}

export function ProgressBar({ value, className, tone = "green" }: { value: number; className?: string; tone?: "green" | "red" | "amber" }) {
  const color = tone === "red" ? "bg-rose-500" : tone === "amber" ? "bg-amber-400" : "bg-gradient-to-l from-brand-2 to-accent";
  return (
    <div className={cn("h-2.5 rounded-full bg-white/10 overflow-hidden", className)}>
      <div className={cn("h-full rounded-full transition-all duration-300", color)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}
