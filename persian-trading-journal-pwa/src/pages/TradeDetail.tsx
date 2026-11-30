import { useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAccounts, useDeleteTrades, useTradeImages, useTrades } from "../hooks/data";
import { toast } from "../store/ui";
import { faError } from "../lib/supabase";
import { RESULT_LABEL, holdingMinutes, resultOf } from "../lib/calc";
import { fmtDuration, fmtMoney, fmtNum, fmtR, pnlColor } from "../lib/format";
import { fmtG, fmtJDateTime } from "../lib/jalali";
import { BIAS, CONDITIONS, MARKETS, ORDER_TYPES, SESSIONS } from "../lib/types";
import { Button, Card, ConfirmDialog, Empty, Pill, SectionTitle, Skeleton } from "../components/ui";
import { SymbolLogo } from "../components/SymbolLogo";
import { ImageViewer, SignedImg } from "../components/ImageViewer";
import { Icon } from "../components/icons";
import { cn } from "../utils/cn";

function Row({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === "" || children === "—") return null;
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 border-b border-white/5 last:border-0">
      <span className="text-[13px] text-muted">{label}</span>
      <span className="text-[14px] font-semibold text-left">{children}</span>
    </div>
  );
}

function Text({ title, text }: { title: string; text: string | null }) {
  if (!text) return null;
  return (
    <Card>
      <SectionTitle>{title}</SectionTitle>
      <p className="text-[14px] leading-8 whitespace-pre-wrap text-mint/90">{text}</p>
    </Card>
  );
}

export default function TradeDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const trades = useTrades();
  const { data: accounts = [] } = useAccounts();
  const { images } = useTradeImages(id);
  const del = useDeleteTrades();
  const [confirm, setConfirm] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null);

  if (trades.isLoading) return <Skeleton className="h-96" />;
  const t = trades.data?.find((x) => x.id === id);
  if (!t) return <Empty icon="warning" title="معامله پیدا نشد" action={<Button onClick={() => nav("/trades")}>بازگشت به معاملات</Button>} />;

  const acc = accounts.find((a) => a.id === t.account_id);
  const cur = acc?.currency ?? "";
  const res = resultOf(t);
  const tone = { win: "green", loss: "red", be: "gray", open: "cyan" }[res] as "green" | "red" | "gray" | "cyan";
  const long = t.direction === "long";
  const hold = holdingMinutes(t);

  const remove = async () => {
    try {
      await del.mutateAsync([t.id]);
      toast.success("معامله حذف شد");
      nav("/trades", { replace: true });
    } catch (e) {
      toast.error(faError(e));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button onClick={() => nav(-1)} className="w-11 h-11 grid place-items-center rounded-full bg-white/5" aria-label="بازگشت">
          <Icon name="arrowRight" />
        </button>
        <div className="flex gap-2">
          <button onClick={() => nav(`/trades/new?from=${t.id}`)} className="w-11 h-11 grid place-items-center rounded-full bg-white/5 text-accent" aria-label="کپی معامله">
            <Icon name="copy" size={20} />
          </button>
          <button onClick={() => nav(`/trades/${t.id}/edit`)} className="w-11 h-11 grid place-items-center rounded-full bg-white/5 text-accent" aria-label="ویرایش">
            <Icon name="edit" size={20} />
          </button>
          <button onClick={() => setConfirm(true)} className="w-11 h-11 grid place-items-center rounded-full bg-rose-500/15 text-rose-300" aria-label="حذف">
            <Icon name="trash" size={20} />
          </button>
        </div>
      </div>

      <Card strong className="!p-5">
        <div className="flex items-center gap-3">
          <SymbolLogo symbol={t.symbol} size={46} />
          <div className="flex-1 min-w-0">
            <div className="text-xl font-extrabold" dir="ltr" style={{ textAlign: "right" }}>
              {t.symbol}
            </div>
            <div className="flex gap-2 mt-1 flex-wrap">
              <Pill tone={long ? "green" : "red"}>{long ? "▲ خرید" : "▼ فروش"}</Pill>
              <Pill tone={tone}>{RESULT_LABEL[res]}</Pill>
              {t.grade && <Pill tone="amber">درجه {t.grade}</Pill>}
            </div>
          </div>
        </div>
        <div className="mt-4 flex items-end justify-between">
          <div>
            <div className="text-[12px] text-emerald-100/70">سود/زیان خالص</div>
            <div className={cn("text-3xl font-black", res === "open" ? "text-cyan-300" : pnlColor(t.net_pnl))} dir="ltr">
              {res === "open" ? "در جریان" : fmtMoney(t.net_pnl, cur)}
            </div>
          </div>
          <div className={cn("text-2xl font-black", pnlColor(t.r_multiple))} dir="ltr">
            {fmtR(t.r_multiple)}
          </div>
        </div>
      </Card>

      {images.length > 0 && (
        <Card>
          <SectionTitle>تصاویر چارت</SectionTitle>
          <div className="grid grid-cols-3 gap-2">
            {images.map((im, i) => (
              <button key={im.id} onClick={() => setViewer(i)} className="aspect-square rounded-2xl overflow-hidden relative bg-black/30">
                <SignedImg path={im.thumb_path ?? im.path} className="w-full h-full" />
                {im.caption && <span className="absolute bottom-0 inset-x-0 bg-black/60 text-[10px] py-0.5 px-1 truncate">{im.caption}</span>}
              </button>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <SectionTitle>معیارها</SectionTitle>
        <Row label="R واقعی">{<span className={pnlColor(t.r_multiple)} dir="ltr">{fmtR(t.r_multiple)}</span>}</Row>
        <Row label="R:R برنامه">{t.planned_rr !== null ? <span dir="ltr">1:{fmtNum(t.planned_rr, 2)}</span> : null}</Row>
        <Row label="سود/زیان ناخالص">{t.gross_pnl !== null ? <span dir="ltr">{fmtMoney(t.gross_pnl, cur)}</span> : null}</Row>
        <Row label="کمیسیون">{t.commission ? <span dir="ltr">{fmtNum(t.commission)}</span> : null}</Row>
        <Row label="سواپ">{t.swap ? <span dir="ltr">{fmtNum(t.swap)}</span> : null}</Row>
        <Row label="مدت نگهداری">{fmtDuration(hold)}</Row>
        <Row label="پیپ / پوینت">{t.pips !== null ? <span dir="ltr">{fmtNum(t.pips, 1)}</span> : null}</Row>
        <Row label="MAE">{t.mae !== null ? <span dir="ltr">{fmtNum(t.mae)}</span> : null}</Row>
        <Row label="MFE">{t.mfe !== null ? <span dir="ltr">{fmtNum(t.mfe)}</span> : null}</Row>
      </Card>

      <Card>
        <SectionTitle>جزئیات معامله</SectionTitle>
        <Row label="حساب">{acc?.name}</Row>
        <Row label="بازار">{t.market ? MARKETS[t.market] ?? t.market : null}</Row>
        <Row label="نوع سفارش">{t.order_type ? ORDER_TYPES[t.order_type] : null}</Row>
        <Row label="تایم‌فریم">{t.timeframe}</Row>
        <Row label="سشن">{t.session ? SESSIONS[t.session] : null}</Row>
        <Row label="شرایط بازار">{t.market_condition ? CONDITIONS[t.market_condition] : null}</Row>
        <Row label="بایاس تایم‌فریم بالاتر">{t.htf_bias ? BIAS[t.htf_bias] : null}</Row>
        <Row label="ستاپ">{t.setup}</Row>
        <Row label="زمان ورود">
          <span className="block">{fmtJDateTime(t.entry_time)}</span>
          <span className="block text-[11px] text-muted" dir="ltr">{fmtG(t.entry_time)}</span>
        </Row>
        <Row label="زمان خروج">
          {t.exit_time ? (
            <>
              <span className="block">{fmtJDateTime(t.exit_time)}</span>
              <span className="block text-[11px] text-muted" dir="ltr">{fmtG(t.exit_time)}</span>
            </>
          ) : null}
        </Row>
        <Row label="قیمت ورود">{t.entry_price !== null ? <span dir="ltr">{fmtNum(t.entry_price, 6)}</span> : null}</Row>
        <Row label="قیمت خروج">{t.exit_price !== null ? <span dir="ltr">{fmtNum(t.exit_price, 6)}</span> : null}</Row>
        <Row label="حد ضرر">{t.stop_loss !== null ? <span dir="ltr">{fmtNum(t.stop_loss, 6)}</span> : null}</Row>
        <Row label="حد سود">{t.take_profit !== null ? <span dir="ltr">{fmtNum(t.take_profit, 6)}</span> : null}</Row>
        <Row label="حجم">{t.volume !== null ? <span dir="ltr">{fmtNum(t.volume, 4)}</span> : null}</Row>
        <Row label="ریسک">{t.risk_amount !== null ? <span dir="ltr">{fmtNum(t.risk_amount)} {cur} {t.risk_percent !== null ? `(${fmtNum(t.risk_percent, 2)}%)` : ""}</span> : null}</Row>
      </Card>

      <Card>
        <SectionTitle>روانشناسی</SectionTitle>
        <Row label="اطمینان">{t.confidence ? <span className="text-amber-300" dir="ltr">{"★".repeat(t.confidence)}{"☆".repeat(5 - t.confidence)}</span> : null}</Row>
        <Row label="احساس قبل از ورود">{t.emotion_before}</Row>
        <Row label="احساس بعد از خروج">{t.emotion_after}</Row>
        <Row label="پایبندی به پلان">{t.followed_plan === null ? null : t.followed_plan ? <Pill tone="green">بله</Pill> : <Pill tone="red">خیر</Pill>}</Row>
        {Object.keys(t.checklist).length > 0 && (
          <div className="pt-2 space-y-1.5">
            {Object.entries(t.checklist).map(([k, v]) => (
              <div key={k} className="flex items-center gap-2 text-[13px]">
                <span className={v ? "text-emerald-400" : "text-rose-400"}>{v ? "✓" : "✗"}</span>
                <span className={v ? "" : "text-muted"}>{k}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {t.mistake_tags.length > 0 && (
        <Card>
          <SectionTitle>اشتباهات</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {t.mistake_tags.map((m) => (
              <Pill key={m} tone="red">
                {m}
              </Pill>
            ))}
          </div>
        </Card>
      )}
      <Text title="دلیل ورود / تحلیل" text={t.reason} />
      <Text title="توضیح اشتباهات" text={t.mistakes} />
      <Text title="درس‌های آموخته" text={t.lessons} />
      <Text title="یادداشت‌ها" text={t.notes} />
      {t.tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {t.tags.map((x) => (
            <Pill key={x}>#{x}</Pill>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Button icon="edit" onClick={() => nav(`/trades/${t.id}/edit`)}>
          ویرایش
        </Button>
        <Button variant="outline" icon="copy" onClick={() => nav(`/trades/new?from=${t.id}`)}>
          کپی معامله
        </Button>
      </div>

      <ConfirmDialog open={confirm} danger title="حذف معامله" message="این معامله و تمام تصاویر آن برای همیشه حذف می‌شود. ادامه می‌دهید؟" confirmText="بله، حذف شود" loading={del.isPending} onConfirm={remove} onClose={() => setConfirm(false)} />
      {viewer !== null && <ImageViewer images={images.map((i) => ({ path: i.path, caption: i.caption }))} index={viewer} onIndex={setViewer} onClose={() => setViewer(null)} />}
    </div>
  );
}
