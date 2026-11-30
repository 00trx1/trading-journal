// ----- «خلاصه هوشمند»: auto-generated Persian insights from the trade history -----
import type { Trade } from "./types";
import { bySymbol, byWeekday, closedOnly, computeStats, groupBy, mistakeCosts, resultOf } from "./calc";
import { fmtNum, fmtPF, fmtSigned, isNum } from "./format";
import { WEEKDAYS } from "./jalali";
import { SESSIONS } from "./types";

export interface Insight {
  tone: "good" | "bad" | "info";
  text: string;
}

export function buildInsights(trades: Trade[], currency = ""): Insight[] {
  const closed = closedOnly(trades);
  if (closed.length < 3) return [];
  const out: Insight[] = [];
  const cur = currency ? " " + currency : "";
  const st = computeStats(closed);

  out.push({
    tone: (st.profitFactor ?? 0) >= 1 ? "good" : "bad",
    text: `از ${closed.length} معامله بسته، نرخ برد شما ${fmtNum(st.winRate, 0)}٪ و پروفیت فاکتور ${fmtPF(st.profitFactor)} است.`,
  });

  const sym = bySymbol(closed);
  if (sym.length) {
    const best = sym[0];
    if (best.net > 0) out.push({ tone: "good", text: `بهترین نماد شما ${best.label} است با ${fmtSigned(best.net)}${cur} سود در ${best.n} معامله.` });
    const worst = sym[sym.length - 1];
    if (sym.length > 1 && worst.net < 0) out.push({ tone: "bad", text: `ضعیف‌ترین نماد ${worst.label} است؛ مجموع ${fmtSigned(worst.net)}${cur}. شاید زمان بازبینی استراتژی روی آن باشد.` });
  }

  const wd = byWeekday(closed).filter((r) => r.n >= 2);
  if (wd.length > 1) {
    const b = wd[0];
    const w = wd[wd.length - 1];
    out.push({ tone: "good", text: `بهترین روز هفته برای شما «${WEEKDAYS[+b.key]}» است (${fmtSigned(b.net)}${cur}).` });
    if (w.net < 0) out.push({ tone: "bad", text: `«${WEEKDAYS[+w.key]}» ضعیف‌ترین روز شماست (${fmtSigned(w.net)}${cur}).` });
  }

  const ses = groupBy(closed, (t) => t.session).filter((r) => r.n >= 2);
  if (ses.length > 1) out.push({ tone: "info", text: `در سشن «${SESSIONS[ses[0].key] ?? ses[0].key}» بهترین عملکرد را دارید (${fmtSigned(ses[0].net)}${cur}).` });

  const emo = groupBy(closed, (t) => t.emotion_before).filter((r) => r.n >= 2);
  if (emo.length > 1) {
    const w = emo[emo.length - 1];
    if (w.net < 0) out.push({ tone: "bad", text: `وقتی با احساس «${w.label}» وارد معامله می‌شوید مجموع نتیجه ${fmtSigned(w.net)}${cur} است؛ در آن حالت‌ها وارد نشوید.` });
    const b = emo[0];
    if (b.net > 0) out.push({ tone: "good", text: `با احساس «${b.label}» بهترین نتیجه را می‌گیرید (${fmtSigned(b.net)}${cur}).` });
  }

  const yes = closed.filter((t) => t.followed_plan === true);
  const no = closed.filter((t) => t.followed_plan === false);
  if (yes.length >= 2 && no.length >= 1) {
    const ay = computeStats(yes).avgR;
    const an = computeStats(no).avgR;
    const costNo = no.reduce((s, t) => s + (t.net_pnl ?? 0), 0);
    if (isNum(ay) && isNum(an))
      out.push({ tone: ay > an ? "good" : "info", text: `وقتی به پلان پایبند هستید میانگین R شما ${fmtNum(ay, 2)} است، و وقتی پایبند نیستید ${fmtNum(an, 2)}.` });
    if (costNo < 0) out.push({ tone: "bad", text: `نقض پلان معاملاتی تا امروز ${fmtNum(Math.abs(costNo))}${cur} برایتان هزینه داشته است.` });
  }

  if (st.longCount >= 2 && st.shortCount >= 2) {
    const better = st.longNet >= st.shortNet ? "خرید (Long)" : "فروش (Short)";
    out.push({ tone: "info", text: `معاملات ${better} برای شما سودآورتر بوده است (خرید ${fmtSigned(st.longNet)}${cur} • فروش ${fmtSigned(st.shortNet)}${cur}).` });
  }

  const mist = mistakeCosts(closed);
  if (mist.length) {
    const costly = [...mist].sort((a, b) => a.net - b.net)[0];
    out.push({ tone: "bad", text: `پرتکرارترین اشتباه شما «${mist[0].tag}» است (${mist[0].count} بار). گران‌ترین اشتباه: «${costly.tag}» با ${fmtSigned(costly.net)}${cur}.` });
  }

  if (st.maxLossStreak >= 3) out.push({ tone: "bad", text: `بیشترین باخت متوالی شما ${st.maxLossStreak} معامله بوده است؛ قانون «توقف بعد از چند ضرر» می‌تواند کمک کند.` });
  if (st.maxWinStreak >= 3) out.push({ tone: "good", text: `بیشترین برد متوالی شما ${st.maxWinStreak} معامله است. آفرین!` });

  const grades = groupBy(closed, (t) => t.grade).filter((r) => r.n >= 2);
  if (grades.length > 1) out.push({ tone: "info", text: `معاملات با درجه «${grades[0].label}» بهترین نتیجه را داشته‌اند (${fmtSigned(grades[0].net)}${cur}).` });

  const losing = closed.filter((t) => resultOf(t) === "loss").length;
  if (losing === 0) out.push({ tone: "good", text: "هنوز هیچ معامله زیان‌دهی ندارید!" });
  return out;
}
