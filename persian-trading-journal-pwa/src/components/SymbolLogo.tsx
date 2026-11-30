// ----- <SymbolLogo symbol size /> – logo for every symbol (flags / coins / icons) -----
import { memo } from "react";
import { FLAG_SVG } from "../lib/flagsData";
import { COIN_SVG } from "../lib/cryptoData";
import { resolveSymbol, hashColor } from "../lib/symbols";

const uriCache = new Map<string, string>();
function svgUri(key: string, svg: string): string {
  let u = uriCache.get(key);
  if (!u) {
    u = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    uriCache.set(key, u);
  }
  return u;
}

function LetterCoin({ text, size, color }: { text: string; size: number; color?: string }) {
  return (
    <span
      className="shrink-0 rounded-full grid place-items-center font-extrabold text-white ring-1 ring-black/30"
      style={{ width: size, height: size, background: color ?? hashColor(text), fontSize: size * 0.4, lineHeight: 1 }}
      dir="ltr"
    >
      {text}
    </span>
  );
}

function Flag({ code, size }: { code: string; size: number }) {
  const svg = FLAG_SVG[code];
  if (!svg) return <LetterCoin text={code.toUpperCase()} size={size} color="#475569" />;
  return <img src={svgUri("f:" + code, svg)} width={size} height={size} alt="" draggable={false} className="shrink-0 rounded-full ring-1 ring-black/40 bg-black/30" style={{ width: size, height: size }} />;
}

const METAL_STYLE = {
  gold: { c: ["#fff3b0", "#f5b301", "#8a5a00"], t: "Au" },
  silver: { c: ["#ffffff", "#aab4c3", "#5b6677"], t: "Ag" },
  platinum: { c: ["#f0f9ff", "#9fb8cc", "#51677a"], t: "Pt" },
  palladium: { c: ["#fafaf9", "#b5aea6", "#645d55"], t: "Pd" },
} as const;

function MetalIcon({ kind, size }: { kind: keyof typeof METAL_STYLE; size: number }) {
  const m = METAL_STYLE[kind];
  const id = "mg-" + kind;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className="shrink-0 rounded-full" aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor={m.c[0]} />
          <stop offset=".55" stopColor={m.c[1]} />
          <stop offset="1" stopColor={m.c[2]} />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="20" fill={`url(#${id})`} />
      <circle cx="20" cy="20" r="15.5" fill="none" stroke={m.c[2]} strokeOpacity=".55" strokeWidth="1.5" />
      <text x="20" y="25.5" textAnchor="middle" fontSize="15" fontWeight="800" fill={m.c[2]} fontFamily="Georgia,serif">
        {m.t}
      </text>
    </svg>
  );
}

function OilIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className="shrink-0 rounded-full" aria-hidden="true">
      <circle cx="20" cy="20" r="20" fill="#1c2b26" />
      <rect x="11" y="8" width="18" height="24" rx="4" fill="#3b4a45" />
      <rect x="11" y="12.5" width="18" height="2.6" fill="#10b981" />
      <rect x="11" y="25" width="18" height="2.6" fill="#10b981" />
      <path d="M20 15.5c2.6 3 4 4.9 4 6.6a4 4 0 0 1-8 0c0-1.7 1.4-3.6 4-6.6z" fill="#f59e0b" />
    </svg>
  );
}

function GasIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className="shrink-0 rounded-full" aria-hidden="true">
      <circle cx="20" cy="20" r="20" fill="#0f2a3a" />
      <path d="M20 7c1 5 7 8 7 15a7 7 0 0 1-14 0c0-3 1.6-5 3-6.4.3 2 1.2 3 2.2 3.4C18.8 14 18.5 10.5 20 7z" fill="#38bdf8" />
      <path d="M20 21c.8 2.2 3.4 3.4 3.4 6a3.4 3.4 0 0 1-6.8 0c0-1.6.8-2.6 1.6-3.4.2 1 .6 1.5 1.1 1.7-.2-1.6 0-3.3.7-4.3z" fill="#fde68a" />
    </svg>
  );
}

function Badge({ size, children, bg }: { size: number; children: React.ReactNode; bg?: string }) {
  const d = Math.max(12, size * 0.42);
  return (
    <span
      className="absolute rounded-full grid place-items-center font-extrabold text-white ring-2 ring-[#06231a] overflow-hidden"
      style={{ width: d, height: d, right: -size * 0.06, bottom: -size * 0.06, background: bg ?? "#065f46", fontSize: d * 0.55, lineHeight: 1 }}
    >
      {children}
    </span>
  );
}

function IndexBadge({ size, text }: { size: number; text: string }) {
  const fs = Math.max(7, size * (text.length > 2 ? 0.22 : 0.27));
  return (
    <span
      className="absolute left-1/2 -translate-x-1/2 px-1 rounded-full font-extrabold text-emerald-100 ring-1 ring-emerald-300/60 bg-[#04301f] whitespace-nowrap flex items-center gap-[1px]"
      style={{ bottom: -size * 0.08, fontSize: fs, lineHeight: 1.25 }}
    >
      <svg width={fs} height={fs} viewBox="0 0 10 10" aria-hidden="true">
        <path d="M1 8l3-3 2 2 3-5" stroke="#34d399" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {text}
    </span>
  );
}

export const SymbolLogo = memo(function SymbolLogo({ symbol, size = 36, className = "" }: { symbol: string; size?: number; className?: string }) {
  const r = resolveSymbol(symbol);
  const common = "relative inline-flex shrink-0 items-center justify-center " + className;

  if (r.kind === "forex") {
    const d = size * 0.78;
    return (
      <span dir="ltr" className={common} style={{ width: size * 1.38, height: size }} title={r.norm}>
        <span className="absolute" style={{ left: 0, top: 0 }}>
          <Flag code={r.flags[0]} size={d} />
        </span>
        <span className="absolute rounded-full ring-2 ring-[#06231a]" style={{ right: 0, bottom: 0 }}>
          <Flag code={r.flags[1]} size={d} />
        </span>
      </span>
    );
  }

  if (r.kind === "metal") {
    return (
      <span dir="ltr" className={common} style={{ width: size, height: size }} title={r.title}>
        <MetalIcon kind={r.metal!} size={size} />
        {r.flags[0] && (
          <span className="absolute rounded-full ring-2 ring-[#06231a]" style={{ right: -size * 0.08, bottom: -size * 0.08 }}>
            <Flag code={r.flags[0]} size={Math.max(12, size * 0.42)} />
          </span>
        )}
      </span>
    );
  }

  if (r.kind === "energy") {
    return (
      <span dir="ltr" className={common} style={{ width: size, height: size }} title={r.title}>
        {r.energy === "gas" ? <GasIcon size={size} /> : <OilIcon size={size} />}
      </span>
    );
  }

  if (r.kind === "index" && r.index) {
    return (
      <span dir="ltr" className={common} style={{ width: size, height: size }} title={r.title}>
        <Flag code={r.index.flag} size={size} />
        <IndexBadge size={size} text={r.index.badge} />
      </span>
    );
  }

  if (r.kind === "crypto") {
    return (
      <span dir="ltr" className={common} style={{ width: size, height: size }} title={r.base}>
        {r.coin ? (
          <img src={svgUri("c:" + r.coin, COIN_SVG[r.coin])} width={size} height={size} alt="" draggable={false} className="rounded-full" style={{ width: size, height: size }} />
        ) : (
          <LetterCoin text={r.initials} size={size} />
        )}
        {r.badge === "usd" && <Badge size={size} bg="#15803d">$</Badge>}
        {r.badge === "usdt" && <Badge size={size} bg="#0d9488">₮</Badge>}
      </span>
    );
  }

  return (
    <span dir="ltr" className={common} style={{ width: size, height: size }}>
      <LetterCoin text={r.initials} size={size} />
    </span>
  );
});

/** Logo + symbol name, used in lists and tables */
export function SymbolLabel({ symbol, size = 32, className = "", nameClass = "" }: { symbol: string; size?: number; className?: string; nameClass?: string }) {
  return (
    <span className={"inline-flex items-center gap-2 min-w-0 " + className}>
      <SymbolLogo symbol={symbol} size={size} />
      <span dir="ltr" className={"font-bold truncate " + nameClass}>
        {symbol}
      </span>
    </span>
  );
}
