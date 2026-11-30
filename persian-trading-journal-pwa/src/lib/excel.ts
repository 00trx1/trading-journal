// ----- Excel / JSON export, template, and robust import parsing -----
import ExcelJS from "exceljs";
import * as XLSX from "xlsx";
import { supabase, BUCKET } from "./supabase";
import { fmtG, fmtJDateTime, jMonthKey, parseAnyDate } from "./jalali";
import { calcNet, calcPlannedRR, calcR, closedOnly, computeStats, estimateGross, groupBy, holdingMinutes, resultOf, RESULT_LABEL, bySymbol, periodSeries } from "./calc";
import { isNum, parseNum, toEn } from "./format";
import { resolveSymbol } from "./symbols";
import { BIAS, CONDITIONS, MARKETS, ORDER_TYPES, SESSIONS, type Account, type Trade, type TradeImage } from "./types";

// =================================================================== field definitions
export type FieldType = "text" | "num" | "dt" | "dir" | "status" | "bool" | "list" | "int";
export interface FieldDef {
  key: string;
  fa: string; // exported/template header (Persian)
  en: string;
  aliases: string[];
  type: FieldType;
  required?: boolean;
}

export const FIELDS: FieldDef[] = [
  { key: "symbol", fa: "نماد", en: "Symbol", type: "text", required: true, aliases: ["instrument", "pair", "ticker", "item", "نماد معاملاتی", "اسم نماد", "market symbol"] },
  { key: "direction", fa: "جهت", en: "Direction", type: "dir", required: true, aliases: ["type", "side", "action", "نوع", "جهت معامله", "buy/sell", "long/short", "trade type", "cmd"] },
  { key: "status", fa: "وضعیت", en: "Status", type: "status", aliases: ["state", "وضعیت معامله"] },
  { key: "entry_time", fa: "زمان ورود", en: "Entry Time", type: "dt", required: true, aliases: ["open time", "opentime", "entry date", "تاریخ ورود", "زمان باز شدن", "تاریخ", "date", "time", "open date", "تاریخ و زمان", "date/time"] },
  { key: "exit_time", fa: "زمان خروج", en: "Exit Time", type: "dt", aliases: ["close time", "closetime", "exit date", "تاریخ خروج", "زمان بسته شدن", "close date"] },
  { key: "entry_price", fa: "قیمت ورود", en: "Entry Price", type: "num", aliases: ["open price", "openprice", "price", "entry", "قیمت باز شدن", "قیمت"] },
  { key: "exit_price", fa: "قیمت خروج", en: "Exit Price", type: "num", aliases: ["close price", "closeprice", "exit", "قیمت بسته شدن"] },
  { key: "stop_loss", fa: "حد ضرر", en: "Stop Loss", type: "num", aliases: ["sl", "s/l", "stoploss", "stop"] },
  { key: "take_profit", fa: "حد سود", en: "Take Profit", type: "num", aliases: ["tp", "t/p", "takeprofit", "target"] },
  { key: "volume", fa: "حجم", en: "Volume", type: "num", aliases: ["lots", "lot", "size", "quantity", "qty", "لات", "حجم معامله"] },
  { key: "risk_percent", fa: "ریسک %", en: "Risk %", type: "num", aliases: ["risk percent", "درصد ریسک", "ریسک درصد"] },
  { key: "risk_amount", fa: "مبلغ ریسک", en: "Risk Amount", type: "num", aliases: ["risk", "ریسک", "risk $"] },
  { key: "commission", fa: "کمیسیون", en: "Commission", type: "num", aliases: ["fee", "fees", "comm"] },
  { key: "swap", fa: "سواپ", en: "Swap", type: "num", aliases: ["rollover", "swaps"] },
  { key: "gross_pnl", fa: "سود/زیان ناخالص", en: "Gross P/L", type: "num", aliases: ["profit", "pnl", "p/l", "سود", "سود و زیان", "profit/loss", "gross profit", "gross", "result", "net profit usd"] },
  { key: "net_pnl", fa: "سود/زیان خالص", en: "Net P/L", type: "num", aliases: ["net profit", "net pnl", "net", "سود خالص"] },
  { key: "r_multiple", fa: "R واقعی", en: "R Multiple", type: "num", aliases: ["r", "r multiple", "rmultiple", "actual r"] },
  { key: "planned_rr", fa: "R:R برنامه", en: "Planned RR", type: "num", aliases: ["rr", "r:r", "planned r:r", "risk reward"] },
  { key: "pips", fa: "پیپ", en: "Pips", type: "num", aliases: ["points", "پوینت", "پیپ/پوینت"] },
  { key: "market", fa: "بازار", en: "Market", type: "text", aliases: ["asset class", "market type"] },
  { key: "order_type", fa: "نوع سفارش", en: "Order Type", type: "text", aliases: ["order"] },
  { key: "timeframe", fa: "تایم‌فریم", en: "Timeframe", type: "text", aliases: ["tf", "تایم فریم"] },
  { key: "session", fa: "سشن", en: "Session", type: "text", aliases: ["سشن معاملاتی"] },
  { key: "market_condition", fa: "شرایط بازار", en: "Market Condition", type: "text", aliases: ["condition"] },
  { key: "htf_bias", fa: "بایاس تایم‌فریم بالاتر", en: "HTF Bias", type: "text", aliases: ["bias", "بایاس"] },
  { key: "setup", fa: "ستاپ", en: "Setup", type: "text", aliases: ["strategy", "استراتژی", "ستاپ / استراتژی", "pattern"] },
  { key: "grade", fa: "درجه", en: "Grade", type: "text", aliases: ["rating", "درجه معامله"] },
  { key: "confidence", fa: "اطمینان", en: "Confidence", type: "int", aliases: ["میزان اطمینان", "conviction"] },
  { key: "emotion_before", fa: "احساس قبل از ورود", en: "Emotion Before", type: "text", aliases: ["emotion", "احساس"] },
  { key: "emotion_after", fa: "احساس بعد از خروج", en: "Emotion After", type: "text", aliases: [] },
  { key: "followed_plan", fa: "پایبندی به پلان", en: "Followed Plan", type: "bool", aliases: ["plan", "followed", "پایبند به پلان"] },
  { key: "mistake_tags", fa: "برچسب اشتباهات", en: "Mistake Tags", type: "list", aliases: ["mistake", "mistakes tags", "اشتباهات"] },
  { key: "tags", fa: "برچسب‌ها", en: "Tags", type: "list", aliases: ["tag", "label", "labels", "برچسب"] },
  { key: "reason", fa: "دلیل ورود", en: "Reason", type: "text", aliases: ["analysis", "تحلیل", "entry reason", "دلیل ورود / تحلیل"] },
  { key: "mistakes", fa: "توضیح اشتباهات", en: "Mistakes", type: "text", aliases: ["mistakes notes"] },
  { key: "lessons", fa: "درس‌های آموخته", en: "Lessons", type: "text", aliases: ["lesson", "درس‌ها", "درس ها", "درس"] },
  { key: "notes", fa: "یادداشت‌ها", en: "Notes", type: "text", aliases: ["note", "comment", "comments", "یادداشت", "توضیحات", "description"] },
];

const normHeader = (s: unknown) =>
  toEn(String(s ?? ""))
    .toLowerCase()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/%/g, "pct")
    .replace(/[\s_\-./\\()[\]:‌$،,]+/g, "");

const FIELD_KEYS = new Map<string, string[]>(FIELDS.map((f) => [f.key, [f.fa, f.en, f.key, ...f.aliases].map(normHeader).filter(Boolean)]));

export type Mapping = Record<string, number>; // field key → column index (-1 = not mapped)

/** Fuzzy auto-mapping of spreadsheet headers to journal fields (Persian + English) */
export function autoMap(headers: string[]): Mapping {
  const map: Mapping = {};
  const used = new Set<number>();
  const nh = headers.map(normHeader);
  FIELDS.forEach((f) => (map[f.key] = -1));
  // pass 1: exact; pass 2: partial
  for (const pass of [1, 2]) {
    for (const f of FIELDS) {
      if (map[f.key] !== -1) continue;
      const names = FIELD_KEYS.get(f.key)!;
      let best = -1;
      nh.forEach((h, i) => {
        if (!h || used.has(i) || best !== -1) return;
        if (pass === 1 ? names.includes(h) : names.some((n) => n.length >= 4 && (h.startsWith(n) || (n.length >= 5 && h.includes(n))))) best = i;
      });
      if (best !== -1) {
        map[f.key] = best;
        used.add(best);
      }
    }
  }
  return map;
}

// =================================================================== reading files
export interface Sheet {
  headers: string[];
  rows: unknown[][];
  sheetName: string;
}

export async function readSpreadsheet(file: File): Promise<Sheet> {
  const buf = await file.arrayBuffer();
  let wb: XLSX.WorkBook;
  if (/\.csv$/i.test(file.name) || file.type === "text/csv") {
    const text = new TextDecoder("utf-8").decode(buf).replace(/^\uFEFF/, "");
    wb = XLSX.read(text, { type: "string" });
  } else {
    wb = XLSX.read(buf, { type: "array" });
  }
  const preferred = wb.SheetNames.find((n) => /معاملات|trades|journal/i.test(n)) ?? wb.SheetNames[0];
  const ws = wb.Sheets[preferred];
  if (!ws) throw new Error("فایل خالی است");
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: "", blankrows: false });
  const hi = aoa.findIndex((r) => r.filter((c) => String(c).trim() !== "").length >= 2);
  if (hi === -1) throw new Error("سرستون‌ها پیدا نشد");
  const headers = aoa[hi].map((c) => String(c ?? "").trim());
  const rows = aoa.slice(hi + 1).filter((r) => r.some((c) => String(c).trim() !== ""));
  return { headers, rows, sheetName: preferred };
}

// =================================================================== parsing rows
export interface ParsedRow {
  index: number; // 1-based row number in file (excluding header)
  raw: unknown[];
  trade?: Record<string, unknown>;
  errors: string[];
  duplicate?: boolean;
}

function reverseLookup(map: Record<string, string>, v: string): string | null {
  const n = normHeader(v);
  if (!n) return null;
  for (const [k, label] of Object.entries(map)) if (normHeader(k) === n || normHeader(label) === n) return k;
  return null;
}
function parseBool(v: unknown): boolean | null {
  const s = String(v ?? "").trim().toLowerCase();
  if (!s) return null;
  if (/^(yes|true|1|y|بله|آری|✓|✔|بلی)$/.test(s)) return true;
  if (/^(no|false|0|n|خیر|نه|✗|✘)$/.test(s)) return false;
  return null;
}
function parseList(v: unknown): string[] {
  return String(v ?? "")
    .split(/[,;،|]/)
    .map((x) => x.trim())
    .filter(Boolean);
}

export function parseDirection(v: unknown): "long" | "short" | null {
  const s = String(v ?? "").trim().toLowerCase();
  if (!s) return null;
  if (/buy|long|خرید|لانگ|^b$|^l$|^0$|bull/.test(s)) return "long";
  if (/sell|short|فروش|شورت|^s$|^1$|bear/.test(s)) return "short";
  return null;
}

export function parseRows(sheet: Sheet, map: Mapping, ctx: { accountId: string; userId: string; batchId: string }): ParsedRow[] {
  const get = (row: unknown[], key: string) => (map[key] >= 0 ? row[map[key]] : undefined);
  return sheet.rows.map((raw, i): ParsedRow => {
    const errors: string[] = [];
    const t: Record<string, unknown> = {};
    const symRaw = String(get(raw, "symbol") ?? "").trim();
    if (!symRaw) errors.push("نماد خالی است");
    t.symbol = symRaw.toUpperCase().replace(/[\s/]+/g, "");

    const dir = parseDirection(get(raw, "direction"));
    if (!dir) errors.push("جهت (خرید/فروش) نامعتبر است");
    t.direction = dir ?? "long";

    const entry = parseAnyDate(get(raw, "entry_time"));
    if (!entry) errors.push("زمان ورود نامعتبر است");
    t.entry_time = (entry ?? new Date()).toISOString();
    const exit = parseAnyDate(get(raw, "exit_time"));
    if (exit && entry && exit < entry) errors.push("زمان خروج قبل از ورود است");

    const num = (k: string) => parseNum(get(raw, k));
    t.entry_price = num("entry_price");
    t.exit_price = num("exit_price");
    t.stop_loss = num("stop_loss");
    t.take_profit = num("take_profit");
    t.volume = num("volume");
    t.risk_percent = num("risk_percent");
    t.risk_amount = num("risk_amount");
    t.commission = Math.abs(num("commission") ?? 0);
    t.swap = num("swap") ?? 0;
    t.pips = num("pips");

    let gross = num("gross_pnl");
    const netGiven = num("net_pnl");
    const costs = (t.commission as number) + (t.swap as number);
    if (gross === null && netGiven !== null) gross = netGiven + costs;

    const stRaw = String(get(raw, "status") ?? "").toLowerCase();
    let status: "open" | "closed";
    if (/open|باز|جاری/.test(stRaw)) status = "open";
    else if (/close|بسته/.test(stRaw)) status = "closed";
    else status = exit || t.exit_price !== null || gross !== null ? "closed" : "open";
    t.status = status;

    if (status === "closed") {
      if (gross === null && t.entry_price !== null && t.exit_price !== null && t.volume !== null && dir) {
        gross = estimateGross(t.symbol as string, t.entry_price as number, t.exit_price as number, dir, t.volume as number);
      }
      if (gross === null) errors.push("سود/زیان مشخص نیست");
      t.exit_time = (exit ?? entry ?? new Date()).toISOString();
    } else {
      t.exit_time = null;
      gross = null;
    }
    t.gross_pnl = gross;
    const net = calcNet(gross, t.commission as number, t.swap as number);
    t.net_pnl = status === "closed" ? net : null;
    const rImported = num("r_multiple");
    t.r_multiple = status === "closed" ? calcR(net, t.risk_amount as number | null) ?? rImported : null;
    t.planned_rr = calcPlannedRR(t.entry_price as number | null, t.stop_loss as number | null, t.take_profit as number | null) ?? num("planned_rr");

    const mk = String(get(raw, "market") ?? "");
    t.market = reverseLookup(MARKETS, mk) ?? resolveSymbol(t.symbol as string).market;
    t.order_type = reverseLookup(ORDER_TYPES, String(get(raw, "order_type") ?? ""));
    t.session = reverseLookup(SESSIONS, String(get(raw, "session") ?? ""));
    t.market_condition = reverseLookup(CONDITIONS, String(get(raw, "market_condition") ?? ""));
    t.htf_bias = reverseLookup(BIAS, String(get(raw, "htf_bias") ?? ""));
    const tf = String(get(raw, "timeframe") ?? "").trim().toUpperCase();
    t.timeframe = tf || null;
    t.setup = String(get(raw, "setup") ?? "").trim() || null;
    const g = String(get(raw, "grade") ?? "").trim().toUpperCase();
    t.grade = g || null;
    const conf = num("confidence");
    t.confidence = conf !== null && conf >= 1 && conf <= 5 ? Math.round(conf) : null;
    t.emotion_before = String(get(raw, "emotion_before") ?? "").trim() || null;
    t.emotion_after = String(get(raw, "emotion_after") ?? "").trim() || null;
    t.followed_plan = parseBool(get(raw, "followed_plan"));
    t.mistake_tags = parseList(get(raw, "mistake_tags"));
    t.tags = parseList(get(raw, "tags"));
    t.reason = String(get(raw, "reason") ?? "").trim() || null;
    t.mistakes = String(get(raw, "mistakes") ?? "").trim() || null;
    t.lessons = String(get(raw, "lessons") ?? "").trim() || null;
    t.notes = String(get(raw, "notes") ?? "").trim() || null;
    t.checklist = {};
    t.user_id = ctx.userId;
    t.account_id = ctx.accountId;
    t.import_batch_id = ctx.batchId;

    return { index: i + 1, raw, trade: errors.length ? undefined : t, errors };
  });
}

export const dupKey = (symbol: string, entryIso: string, price: number | null) => `${resolveSymbol(symbol).norm}|${Math.floor(new Date(entryIso).getTime() / 60000)}|${price ?? ""}`;

// =================================================================== downloads
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function downloadFailedRows(headers: string[], failed: { raw: unknown[]; errors: string[] }[]) {
  const aoa = [[...headers, "دلیل خطا"], ...failed.map((f) => [...f.raw, f.errors.join(" | ")])];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "ردیف‌های نامعتبر");
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  downloadBlob(new Blob([out], { type: XLSX_MIME }), "failed-rows.xlsx");
}

// =================================================================== template
export async function downloadTemplate() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("معاملات", { views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }] });
  const cols = FIELDS.filter((f) => !["net_pnl", "r_multiple", "planned_rr"].includes(f.key));
  ws.columns = cols.map((f) => ({ header: f.fa, key: f.key, width: Math.max(14, f.fa.length + 4) }));
  styleHeader(ws);
  ws.addRow({ symbol: "EURUSD", direction: "خرید", status: "بسته", entry_time: "2025-01-14 09:30", exit_time: "2025-01-14 13:10", entry_price: 1.0305, exit_price: 1.0372, stop_loss: 1.0270, take_profit: 1.0375, volume: 0.5, risk_percent: 1, risk_amount: 100, commission: 3.5, swap: 0, gross_pnl: 335, setup: "پولبک", session: "لندن", followed_plan: "بله", emotion_before: "آرام", notes: "نمونه" });
  ws.addRow({ symbol: "XAUUSD", direction: "Sell", status: "Closed", entry_time: "1403/10/26 16:45", exit_time: "1403/10/26 18:00", entry_price: 2745.5, exit_price: 2751.0, stop_loss: 2751, take_profit: 2730, volume: 0.1, risk_amount: 55, gross_pnl: -55, commission: 0.7, setup: "Breakout", session: "New York", followed_plan: "No" });
  const g = wb.addWorksheet("راهنما", { views: [{ rightToLeft: true }] });
  g.columns = [
    { header: "نام ستون (فارسی)", key: "fa", width: 26 },
    { header: "Column (English)", key: "en", width: 22 },
    { header: "توضیح", key: "d", width: 70 },
  ];
  styleHeader(g);
  const desc: Record<string, string> = {
    symbol: "ضروری. مثل EURUSD ، XAUUSD ، BTCUSD",
    direction: "ضروری. خرید / فروش / Buy / Sell / Long / Short",
    status: "بسته / باز  (اگر خالی باشد از روی خروج و سود/زیان حدس زده می‌شود)",
    entry_time: "ضروری. میلادی (2025-01-14 09:30) یا شمسی (1403/10/25 09:30)",
    exit_time: "برای معاملات بسته",
    gross_pnl: "سود/زیان قبل از کمیسیون و سواپ (زیان با عدد منفی)",
    risk_amount: "مبلغ ریسک؛ برای محاسبه R",
    followed_plan: "بله / خیر",
  };
  FIELDS.forEach((f) => g.addRow({ fa: f.fa, en: f.en, d: desc[f.key] ?? "اختیاری" }));
  g.addRow({});
  g.addRow({ fa: "نکته", en: "", d: "نام ستون‌ها فارسی یا انگلیسی می‌تواند باشد؛ در مرحله ورود، تطبیق ستون‌ها قابل اصلاح است." });
  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(new Blob([buf], { type: XLSX_MIME }), "trading-journal-template.xlsx");
}

function styleHeader(ws: ExcelJS.Worksheet) {
  const r = ws.getRow(1);
  r.height = 26;
  r.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" }, name: "Vazirmatn" };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0E7A55" } };
    c.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    c.border = { bottom: { style: "thin", color: { argb: "FF34D399" } } };
  });
}

// =================================================================== export
async function blobToJpegBuffer(blob: Blob, maxDim = 480): Promise<ArrayBuffer | null> {
  try {
    const bmp = await createImageBitmap(blob);
    const s = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * s);
    c.height = Math.round(bmp.height * s);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const out: Blob | null = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.82));
    return out ? await out.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export interface ExportOptions {
  trades: Trade[];
  accounts: Account[];
  images: TradeImage[];
  withImages: boolean;
  onProgress?: (pct: number, label: string) => void;
}

export async function exportExcel(o: ExportOptions) {
  const { trades, accounts, images } = o;
  const accName = (id: string) => accounts.find((a) => a.id === id)?.name ?? "";
  const wb = new ExcelJS.Workbook();
  wb.creator = "ژورنال معاملاتی";
  wb.created = new Date();
  const sorted = [...trades].sort((a, b) => +new Date(a.entry_time) - +new Date(b.entry_time));

  const ws = wb.addWorksheet("معاملات", { views: [{ rightToLeft: true, state: "frozen", ySplit: 1, xSplit: 1 }] });
  const imgCols = o.withImages ? 3 : 0;
  const cols: { header: string; key: string; width: number }[] = [
    { header: "نماد", key: "symbol", width: 12 },
    { header: "جهت", key: "direction", width: 8 },
    { header: "وضعیت", key: "status", width: 9 },
    { header: "زمان ورود", key: "entry_time", width: 18 },
    { header: "زمان ورود (شمسی)", key: "entry_j", width: 18 },
    { header: "زمان خروج", key: "exit_time", width: 18 },
    { header: "زمان خروج (شمسی)", key: "exit_j", width: 18 },
    { header: "قیمت ورود", key: "entry_price", width: 12 },
    { header: "قیمت خروج", key: "exit_price", width: 12 },
    { header: "حد ضرر", key: "stop_loss", width: 11 },
    { header: "حد سود", key: "take_profit", width: 11 },
    { header: "حجم", key: "volume", width: 8 },
    { header: "ریسک %", key: "risk_percent", width: 9 },
    { header: "مبلغ ریسک", key: "risk_amount", width: 11 },
    { header: "کمیسیون", key: "commission", width: 10 },
    { header: "سواپ", key: "swap", width: 9 },
    { header: "سود/زیان ناخالص", key: "gross_pnl", width: 15 },
    { header: "سود/زیان خالص", key: "net_pnl", width: 15 },
    { header: "R واقعی", key: "r_multiple", width: 9 },
    { header: "R:R برنامه", key: "planned_rr", width: 10 },
    { header: "پیپ", key: "pips", width: 9 },
    { header: "نتیجه", key: "result", width: 10 },
    { header: "مدت نگهداری (دقیقه)", key: "hold", width: 14 },
    { header: "حساب", key: "account", width: 14 },
    { header: "بازار", key: "market", width: 10 },
    { header: "نوع سفارش", key: "order_type", width: 10 },
    { header: "تایم‌فریم", key: "timeframe", width: 9 },
    { header: "سشن", key: "session", width: 10 },
    { header: "شرایط بازار", key: "market_condition", width: 11 },
    { header: "بایاس تایم‌فریم بالاتر", key: "htf_bias", width: 13 },
    { header: "ستاپ", key: "setup", width: 16 },
    { header: "درجه", key: "grade", width: 7 },
    { header: "اطمینان", key: "confidence", width: 9 },
    { header: "احساس قبل از ورود", key: "emotion_before", width: 16 },
    { header: "احساس بعد از خروج", key: "emotion_after", width: 16 },
    { header: "پایبندی به پلان", key: "followed_plan", width: 12 },
    { header: "برچسب اشتباهات", key: "mistake_tags", width: 22 },
    { header: "برچسب‌ها", key: "tags", width: 18 },
    { header: "دلیل ورود", key: "reason", width: 34 },
    { header: "توضیح اشتباهات", key: "mistakes", width: 28 },
    { header: "درس‌های آموخته", key: "lessons", width: 28 },
    { header: "یادداشت‌ها", key: "notes", width: 28 },
  ];
  for (let i = 1; i <= imgCols; i++) cols.push({ header: `تصویر ${i}`, key: `img${i}`, width: 22 });
  ws.columns = cols;
  styleHeader(ws);

  const byTrade = new Map<string, TradeImage[]>();
  images.forEach((im) => {
    if (!byTrade.has(im.trade_id)) byTrade.set(im.trade_id, []);
    byTrade.get(im.trade_id)!.push(im);
  });

  const lookup = (m: Record<string, string>, k: string | null) => (k ? m[k] ?? k : "");
  for (let i = 0; i < sorted.length; i++) {
    const t = sorted[i];
    const res = resultOf(t);
    const row = ws.addRow({
      symbol: t.symbol,
      direction: t.direction === "long" ? "خرید" : "فروش",
      status: t.status === "open" ? "باز" : "بسته",
      entry_time: fmtG(t.entry_time),
      entry_j: fmtJDateTime(t.entry_time),
      exit_time: fmtG(t.exit_time),
      exit_j: t.exit_time ? fmtJDateTime(t.exit_time) : "",
      entry_price: t.entry_price, exit_price: t.exit_price, stop_loss: t.stop_loss, take_profit: t.take_profit,
      volume: t.volume, risk_percent: t.risk_percent, risk_amount: t.risk_amount,
      commission: t.commission, swap: t.swap, gross_pnl: t.gross_pnl, net_pnl: t.net_pnl,
      r_multiple: t.r_multiple === null ? null : Math.round(t.r_multiple * 100) / 100,
      planned_rr: t.planned_rr === null ? null : Math.round(t.planned_rr * 100) / 100,
      pips: t.pips, result: RESULT_LABEL[res],
      hold: holdingMinutes(t) === null ? null : Math.round(holdingMinutes(t)!),
      account: accName(t.account_id),
      market: lookup(MARKETS, t.market), order_type: lookup(ORDER_TYPES, t.order_type), timeframe: t.timeframe ?? "",
      session: lookup(SESSIONS, t.session), market_condition: lookup(CONDITIONS, t.market_condition), htf_bias: lookup(BIAS, t.htf_bias),
      setup: t.setup ?? "", grade: t.grade ?? "", confidence: t.confidence,
      emotion_before: t.emotion_before ?? "", emotion_after: t.emotion_after ?? "",
      followed_plan: t.followed_plan === null ? "" : t.followed_plan ? "بله" : "خیر",
      mistake_tags: t.mistake_tags.join("، "), tags: t.tags.join("، "),
      reason: t.reason ?? "", mistakes: t.mistakes ?? "", lessons: t.lessons ?? "", notes: t.notes ?? "",
    });
    row.alignment = { vertical: "middle", wrapText: false };
    const net = row.getCell("net_pnl");
    if (isNum(t.net_pnl)) net.font = { bold: true, color: { argb: t.net_pnl >= 0 ? "FF0E9F6E" : "FFE11D48" } };
    ["gross_pnl", "net_pnl", "commission", "swap", "risk_amount"].forEach((k) => (row.getCell(k).numFmt = "#,##0.00"));

    if (o.withImages) {
      const list = (byTrade.get(t.id) ?? []).slice(0, imgCols);
      if (list.length) row.height = 110;
      for (let k = 0; k < list.length; k++) {
        const im = list[k];
        const dl = await supabase.storage.from(BUCKET).download(im.thumb_path ?? im.path);
        if (dl.data) {
          const buf = await blobToJpegBuffer(dl.data);
          if (buf) {
            const id = wb.addImage({ buffer: buf, extension: "jpeg" });
            ws.addImage(id, { tl: { col: cols.length - imgCols + k + 0.05, row: row.number - 1 + 0.05 }, ext: { width: 150, height: 140 } });
          }
        }
      }
    }
    o.onProgress?.(Math.round(((i + 1) / Math.max(1, sorted.length)) * 85), "ساخت فایل اکسل…");
  }
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };

  // ---- Summary
  const st = computeStats(sorted, accounts.reduce((s, a) => s + Number(a.initial_balance), 0));
  const sum = wb.addWorksheet("خلاصه آمار", { views: [{ rightToLeft: true }] });
  sum.columns = [{ header: "شاخص", key: "k", width: 30 }, { header: "مقدار", key: "v", width: 22 }];
  styleHeader(sum);
  const pf = st.profitFactor === null ? "—" : Number.isFinite(st.profitFactor) ? Math.round(st.profitFactor * 100) / 100 : "∞";
  const r2 = (n: number | null) => (n === null ? "—" : Math.round(n * 100) / 100);
  [
    ["تعداد کل معاملات", st.total], ["معاملات بسته", st.closed], ["معاملات باز", st.open],
    ["تعداد سودده", st.wins], ["تعداد زیان‌ده", st.losses], ["سر به سر", st.be],
    ["نرخ برد (%)", r2(st.winRate)], ["سود/زیان خالص", r2(st.netPnl)], ["سود ناخالص (مجموع بردها)", r2(st.grossProfit)], ["زیان ناخالص (مجموع باخت‌ها)", r2(st.grossLoss)],
    ["پروفیت فاکتور", pf], ["امید ریاضی / معامله", r2(st.expectancy)], ["میانگین R", r2(st.avgR)], ["مجموع R", r2(st.totalR)],
    ["میانگین سود", r2(st.avgWin)], ["میانگین ضرر", r2(st.avgLoss)], ["حداکثر افت سرمایه", r2(st.maxDD)], ["حداکثر افت سرمایه (%)", r2(st.maxDDPct)],
    ["بیشترین برد متوالی", st.maxWinStreak], ["بیشترین باخت متوالی", st.maxLossStreak], ["مجموع کمیسیون", r2(st.commission)], ["مجموع سواپ", r2(st.swap)],
    ["پایبندی به پلان (%)", r2(st.planAdherence)], ["میانگین R:R برنامه", r2(st.avgPlannedRR)],
  ].forEach(([k, v]) => sum.addRow({ k, v }));

  const groupSheet = (name: string, label: string, rows: { label: string; n: number; wins: number; winRate: number; net: number; avgR: number | null }[]) => {
    const s = wb.addWorksheet(name, { views: [{ rightToLeft: true }] });
    s.columns = [{ header: label, key: "l", width: 24 }, { header: "تعداد", key: "n", width: 10 }, { header: "برد", key: "w", width: 10 }, { header: "نرخ برد %", key: "wr", width: 12 }, { header: "سود/زیان خالص", key: "net", width: 16 }, { header: "میانگین R", key: "r", width: 12 }];
    styleHeader(s);
    rows.forEach((r) => s.addRow({ l: r.label, n: r.n, w: r.wins, wr: r2(r.winRate), net: r2(r.net), r: r2(r.avgR) }));
  };
  groupSheet("بر اساس نماد", "نماد", bySymbol(sorted));
  groupSheet("بر اساس ستاپ", "ستاپ", groupBy(sorted, (t) => t.setup || "بدون ستاپ"));
  const months = groupBy(sorted, (t) => jMonthKey(new Date(t.entry_time)).key, (k) => {
    const d = sorted.find((t) => jMonthKey(new Date(t.entry_time)).key === k);
    return d ? jMonthKey(new Date(d.entry_time)).label : k;
  }).sort((a, b) => a.key.localeCompare(b.key));
  groupSheet("بر اساس ماه", "ماه (شمسی)", months);
  void periodSeries;
  void closedOnly;

  o.onProgress?.(92, "ذخیره فایل…");
  const buf = await wb.xlsx.writeBuffer();
  o.onProgress?.(100, "انجام شد");
  downloadBlob(new Blob([buf], { type: XLSX_MIME }), `trading-journal-${fmtG(new Date(), false)}${o.withImages ? "-with-images" : ""}.xlsx`);
}

export function exportJSON(data: Record<string, unknown>) {
  downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), `trading-journal-backup-${fmtG(new Date(), false)}.json`);
}
