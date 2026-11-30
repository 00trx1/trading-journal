// ----- Shared domain types + option lists (labels are Persian) -----

export type Direction = "long" | "short";
export type TradeStatus = "open" | "closed";
export type ResultKind = "win" | "loss" | "be" | "open";

export interface Account {
  id: string;
  user_id: string;
  name: string;
  broker: string | null;
  type: "live" | "demo" | "prop";
  currency: string;
  initial_balance: number;
  created_at: string;
}

export interface Trade {
  id: string;
  user_id: string;
  account_id: string;
  import_batch_id: string | null;
  symbol: string;
  market: string | null;
  direction: Direction;
  status: TradeStatus;
  order_type: string | null;
  timeframe: string | null;
  session: string | null;
  market_condition: string | null;
  htf_bias: string | null;
  setup: string | null;
  grade: string | null;
  entry_time: string;
  exit_time: string | null;
  entry_price: number | null;
  exit_price: number | null;
  stop_loss: number | null;
  take_profit: number | null;
  volume: number | null;
  risk_percent: number | null;
  risk_amount: number | null;
  commission: number;
  swap: number;
  gross_pnl: number | null;
  net_pnl: number | null;
  r_multiple: number | null;
  planned_rr: number | null;
  pips: number | null;
  mae: number | null;
  mfe: number | null;
  confidence: number | null;
  emotion_before: string | null;
  emotion_after: string | null;
  followed_plan: boolean | null;
  checklist: Record<string, boolean>;
  mistake_tags: string[];
  tags: string[];
  reason: string | null;
  mistakes: string | null;
  lessons: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type TradeInput = Omit<Trade, "created_at" | "updated_at" | "user_id"> & { user_id?: string };

export interface TradeImage {
  id: string;
  user_id: string;
  trade_id: string;
  path: string;
  thumb_path: string | null;
  size_bytes: number;
  caption: string | null;
  kind: "before" | "after" | "other";
  sort_order: number;
  created_at: string;
}

export interface CashTx {
  id: string;
  user_id: string;
  account_id: string;
  type: "deposit" | "withdrawal";
  amount: number;
  note: string | null;
  occurred_at: string;
}

export interface DailyJournal {
  id: string;
  user_id: string;
  day: string; // YYYY-MM-DD
  pre_plan: string | null;
  bias: string | null;
  review: string | null;
  mood: number | null;
  followed_rules: boolean | null;
}

export type ImageQuality = "low" | "medium" | "high";

export interface Settings {
  defaultRisk: number;
  maxDailyLoss: number; // 0 = disabled
  maxTradesPerDay: number; // 0 = disabled
  checklist: string[];
  setups: string[];
  mistakeTags: string[];
  emotions: string[];
  compressImages: boolean;
  imageQuality: ImageQuality;
  maxDimension: number;
  storageLimitMB: number;
}

export interface Profile {
  user_id: string;
  display_name: string | null;
  settings: Partial<Settings>;
}

// ---------- option lists ----------
export const MARKETS: Record<string, string> = {
  forex: "فارکس",
  crypto: "کریپتو",
  stocks: "سهام",
  indices: "شاخص‌ها",
  commodities: "کالاها",
  futures: "فیوچرز",
};
export const ORDER_TYPES: Record<string, string> = { market: "مارکت", limit: "لیمیت", stop: "استاپ" };
export const TIMEFRAMES = ["M1", "M5", "M15", "M30", "H1", "H4", "D1", "W1"];
export const SESSIONS: Record<string, string> = {
  asia: "آسیا",
  london: "لندن",
  newyork: "نیویورک",
  overlap: "همپوشانی",
};
export const CONDITIONS: Record<string, string> = {
  trend: "روند",
  range: "رنج",
  breakout: "شکست",
  news: "خبری",
};
export const BIAS: Record<string, string> = { bullish: "صعودی", bearish: "نزولی", neutral: "خنثی" };
export const GRADES = ["A+", "A", "B", "C"];
export const CURRENCIES = ["USD", "EUR", "GBP", "USDT", "تومان", "AED", "CAD", "AUD", "JPY"];
export const ACCOUNT_TYPES: Record<string, string> = { live: "واقعی", demo: "دمو", prop: "پراپ" };

export const DEFAULT_EMOTIONS = [
  "آرام",
  "با اعتماد به نفس",
  "ترس",
  "طمع",
  "FOMO",
  "انتقام‌جویی",
  "تردید",
  "اعتماد به نفس کاذب",
  "راضی",
  "پشیمان",
];
export const DEFAULT_MISTAKES = [
  "ورود زودهنگام",
  "جابجایی حد ضرر",
  "اوور ترید",
  "نادیده گرفتن پلان",
  "بدون تأیید ورود",
  "ورود دیرهنگام",
  "حجم بیش از حد",
  "خروج زودهنگام",
];
export const DEFAULT_SETUPS = ["شکست سطح", "پولبک", "حمایت/مقاومت", "الگوی کندلی", "دنبال‌کردن روند", "برگشت روند"];
export const DEFAULT_CHECKLIST = [
  "هم‌جهت با روند تایم‌فریم بالاتر",
  "نسبت ریسک به ریوارد حداقل ۱:۲",
  "حد ضرر مشخص است",
  "خبر مهم نزدیک نیست",
  "تأیید ورود دارم",
];

export const DEFAULT_SETTINGS: Settings = {
  defaultRisk: 1,
  maxDailyLoss: 0,
  maxTradesPerDay: 0,
  checklist: DEFAULT_CHECKLIST,
  setups: DEFAULT_SETUPS,
  mistakeTags: DEFAULT_MISTAKES,
  emotions: DEFAULT_EMOTIONS,
  compressImages: true,
  imageQuality: "medium",
  maxDimension: 1600,
  storageLimitMB: 1024,
};

export const QUALITY_VALUE: Record<ImageQuality, number> = { low: 0.55, medium: 0.7, high: 0.85 };
export const QUALITY_LABEL: Record<ImageQuality, string> = { low: "کم", medium: "متوسط", high: "زیاد" };
