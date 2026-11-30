// ----- Trade card used on Dashboard / Trades / Calendar -----
import { memo } from "react";
import { useNavigate } from "react-router-dom";
import type { Trade, TradeImage } from "../lib/types";
import { RESULT_LABEL, resultOf } from "../lib/calc";
import { fmtMoney, fmtR, pnlColor } from "../lib/format";
import { fmtJDate } from "../lib/jalali";
import { SymbolLogo } from "./SymbolLogo";
import { Pill } from "./ui";
import { SignedImg } from "./ImageViewer";
import { cn } from "../utils/cn";
import { Icon } from "./icons";

export const TradeCard = memo(function TradeCard({
  trade,
  image,
  currency,
  selectMode,
  selected,
  onToggle,
}: {
  trade: Trade;
  image?: TradeImage;
  currency?: string;
  selectMode?: boolean;
  selected?: boolean;
  onToggle?: (id: string) => void;
}) {
  const nav = useNavigate();
  const res = resultOf(trade);
  const long = trade.direction === "long";
  const open = res === "open";
  const tone = { win: "green", loss: "red", be: "gray", open: "cyan" }[res] as "green" | "red" | "gray" | "cyan";

  const onClick = () => {
    if (selectMode) onToggle?.(trade.id);
    else nav(`/trades/${trade.id}`);
  };

  return (
    <div
      onClick={onClick}
      className={cn(
        "glass p-3 flex items-center gap-3 cursor-pointer active:scale-[0.985] transition-all animate-fade-up",
        selected && "!border-emerald-400 shadow-[0_0_0_2px_rgba(52,211,153,0.5)]"
      )}
    >
      {selectMode && (
        <span className={cn("w-6 h-6 rounded-full border-2 grid place-items-center shrink-0", selected ? "bg-emerald-400 border-emerald-400 text-black" : "border-white/30")}>
          {selected && <Icon name="check" size={14} strokeWidth={3.5} />}
        </span>
      )}
      {/* thumbnail (right side in RTL) */}
      <div className="w-14 h-14 rounded-2xl overflow-hidden shrink-0 relative">
        {image ? (
          <SignedImg path={image.thumb_path ?? image.path} className="w-full h-full" />
        ) : (
          <div className={cn("w-full h-full grid place-items-center text-2xl font-black", long ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400")}>{long ? "▲" : "▼"}</div>
        )}
      </div>
      {/* middle */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <SymbolLogo symbol={trade.symbol} size={22} />
          <b dir="ltr" className="text-[15px] truncate">
            {trade.symbol}
          </b>
          <Pill tone={long ? "green" : "red"}>{long ? "▲ خرید" : "▼ فروش"}</Pill>
        </div>
        <div className="text-[12px] text-muted mt-1 truncate">
          {trade.setup || "بدون ستاپ"} • {fmtJDate(trade.entry_time)}
        </div>
        <div className={cn("text-[17px] font-extrabold mt-0.5", open ? "text-cyan-300" : pnlColor(trade.net_pnl))} dir="ltr" style={{ textAlign: "right" }}>
          {open ? "در جریان" : fmtMoney(trade.net_pnl, currency)}
        </div>
      </div>
      {/* left side */}
      <div className="flex flex-col items-center gap-1.5 shrink-0 min-w-[56px]">
        <Pill tone={tone}>{RESULT_LABEL[res]}</Pill>
        <span className={cn("text-[13px] font-bold", open ? "text-muted" : pnlColor(trade.r_multiple))} dir="ltr">
          {open ? "" : fmtR(trade.r_multiple)}
        </span>
      </div>
    </div>
  );
});
