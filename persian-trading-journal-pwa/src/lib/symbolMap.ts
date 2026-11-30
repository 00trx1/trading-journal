// =====================================================================
//  SYMBOL MAP – edit this file to add more symbols / flags / aliases.
//  The matching logic lives in symbols.ts (you normally don't need to touch it).
// =====================================================================

/** Currency code → circle-flag code (see flagsData.ts for the bundled flags) */
export const CURRENCY_FLAG: Record<string, string> = {
  EUR: "eu", USD: "us", GBP: "gb", JPY: "jp", AUD: "au", NZD: "nz", CAD: "ca", CHF: "ch",
  CNH: "cn", CNY: "cn", SEK: "se", NOK: "no", DKK: "dk", SGD: "sg", HKD: "hk", MXN: "mx",
  ZAR: "za", TRY: "tr", PLN: "pl", HUF: "hu", CZK: "cz", INR: "in", BRL: "br", RUB: "ru",
  KRW: "kr", THB: "th", ILS: "il", AED: "ae", SAR: "sa", IRR: "ir", TWD: "tw", IDR: "id",
  MYR: "my", PHP: "ph", CLP: "cl", COP: "co", ARS: "ar", EGP: "eg", NGN: "ng", UAH: "ua",
  RON: "ro", BGN: "bg", ISK: "is", KWD: "kw", QAR: "qa", BHD: "bh", OMR: "om", PKR: "pk",
  VND: "vn", BDT: "bd", KZT: "kz", PEN: "pe", LKR: "lk",
};

/** Alternative names → canonical symbol */
export const SYMBOL_ALIASES: Record<string, string> = {
  // metals
  GOLD: "XAUUSD", XAU: "XAUUSD", SILVER: "XAGUSD", XAG: "XAGUSD",
  PLATINUM: "XPTUSD", XPT: "XPTUSD", PALLADIUM: "XPDUSD", XPD: "XPDUSD",
  // energy
  WTI: "USOIL", USOIL: "USOIL", CRUDEOIL: "USOIL", XTIUSD: "USOIL", OIL: "USOIL", CL: "USOIL", WTICOUSD: "USOIL",
  BRENT: "UKOIL", UKOIL: "UKOIL", XBRUSD: "UKOIL", BRN: "UKOIL", BCOUSD: "UKOIL",
  NATGAS: "NGAS", NGAS: "NGAS", XNGUSD: "NGAS", NG: "NGAS", NATURALGAS: "NGAS",
  // indices
  DOW: "US30", DJ30: "US30", DJI: "US30", DOWJONES: "US30", WS30: "US30", US30USD: "US30", US30CASH: "US30",
  NASDAQ: "NAS100", NDX: "NAS100", USTEC: "NAS100", NAS100USD: "NAS100", NQ: "NAS100", US100: "NAS100",
  NASDAQ100: "NAS100", NDX100: "NAS100", USTECH: "NAS100",
  SPX: "SPX500", SP500: "SPX500", US500: "SPX500", SPX500USD: "SPX500", ES: "SPX500", "S&P500": "SPX500", SPXUSD: "SPX500",
  RUSSELL: "US2000", RUT: "US2000", US2000: "US2000", RUSSELL2000: "US2000",
  DAX: "GER40", DE40: "GER40", GER30: "GER40", DAX40: "GER40", DE30: "GER40", GER40: "GER40", GERMANY40: "GER40",
  FTSE: "UK100", FTSE100: "UK100", UK100: "UK100",
  NIKKEI: "JP225", NI225: "JP225", JPN225: "JP225", JP225: "JP225", N225: "JP225",
  CAC: "FRA40", CAC40: "FRA40", FR40: "FRA40", FRA40: "FRA40",
  STOXX50: "EU50", ESTX50: "EU50", EU50: "EU50", SX5E: "EU50",
  HSI: "HK50", HK50: "HK50", HK33: "HK50", HANGSENG: "HK50",
  ASX200: "AUS200", AUS200: "AUS200", AU200: "AUS200",
  DXY: "DXY", USDX: "DXY", DOLLARINDEX: "DXY",
  // crypto names
  BITCOIN: "BTCUSD", ETHEREUM: "ETHUSD", RIPPLE: "XRPUSD", SOLANA: "SOLUSD", DOGECOIN: "DOGEUSD", CARDANO: "ADAUSD",
};

export interface IndexInfo {
  flag: string; // circle-flag code
  badge: string; // glyph shown in the little badge
  name: string; // Persian name
}

/** Stock indices – original stylised icon = country flag + glyph badge */
export const INDEX_MAP: Record<string, IndexInfo> = {
  US30: { flag: "us", badge: "DJ", name: "داو جونز" },
  NAS100: { flag: "us", badge: "NQ", name: "نزدک ۱۰۰" },
  SPX500: { flag: "us", badge: "500", name: "اس‌اندپی ۵۰۰" },
  US2000: { flag: "us", badge: "2K", name: "راسل ۲۰۰۰" },
  DXY: { flag: "us", badge: "DX", name: "شاخص دلار" },
  GER40: { flag: "de", badge: "DAX", name: "داکس آلمان" },
  UK100: { flag: "gb", badge: "FT", name: "فوتسی ۱۰۰" },
  JP225: { flag: "jp", badge: "225", name: "نیکی ژاپن" },
  FRA40: { flag: "fr", badge: "CAC", name: "کاک ۴۰ فرانسه" },
  EU50: { flag: "eu", badge: "50", name: "یورو استوکس ۵۰" },
  HK50: { flag: "hk", badge: "HS", name: "هنگ‌سنگ" },
  AUS200: { flag: "au", badge: "200", name: "ASX استرالیا" },
  ESP35: { flag: "es", badge: "35", name: "ایبکس اسپانیا" },
  ITA40: { flag: "it", badge: "40", name: "ایتالیا ۴۰" },
  CHN50: { flag: "cn", badge: "50", name: "چین ۵۰" },
  IND50: { flag: "in", badge: "50", name: "نیفتی هند" },
  SWI20: { flag: "ch", badge: "20", name: "سوئیس ۲۰" },
  NED25: { flag: "nl", badge: "25", name: "هلند ۲۵" },
};

export const METALS: Record<string, { kind: "gold" | "silver" | "platinum" | "palladium"; name: string }> = {
  XAU: { kind: "gold", name: "طلا" },
  XAG: { kind: "silver", name: "نقره" },
  XPT: { kind: "platinum", name: "پلاتین" },
  XPD: { kind: "palladium", name: "پالادیوم" },
};

export const ENERGY: Record<string, { kind: "oil" | "gas"; name: string }> = {
  USOIL: { kind: "oil", name: "نفت WTI" },
  UKOIL: { kind: "oil", name: "نفت برنت" },
  NGAS: { kind: "gas", name: "گاز طبیعی" },
};

/** Crypto tickers. Those with an icon in cryptoData.ts show the coin; others get a letter coin. */
export const CRYPTO_TICKERS = [
  "BTC", "ETH", "SOL", "XRP", "BNB", "DOGE", "ADA", "LTC", "DOT", "AVAX", "LINK", "MATIC", "TRX", "ATOM",
  "BCH", "XLM", "UNI", "ETC", "SHIB", "TON", "NEAR", "APT", "ARB", "OP", "SUI", "PEPE", "FIL", "INJ", "AAVE",
  "HBAR", "ICP", "ALGO", "XMR", "EOS", "FTM", "SAND", "MANA", "APE", "RUNE", "WLD", "SEI", "TIA",
].sort((a, b) => b.length - a.length);

/** Quote assets accepted after a crypto ticker */
export const CRYPTO_QUOTES = ["", "USD", "USDT", "USDC", "BUSD", "EUR", "GBP", "BTC", "ETH", "PERP", "USDTPERP", "USDPERP"];

/** Chips shown under the symbol input */
export const QUICK_SYMBOLS = [
  "EURUSD", "GBPUSD", "USDJPY", "USDCAD", "AUDUSD", "USDCHF", "NZDUSD", "XAUUSD",
  "US30", "NAS100", "SPX500", "GER40", "BTCUSD", "ETHUSD", "USOIL",
];

/** Extra autocomplete suggestions (merged with symbols the user used before) */
export const SUGGESTIONS = [
  ...QUICK_SYMBOLS,
  "EURGBP", "EURJPY", "GBPJPY", "AUDJPY", "CADJPY", "CHFJPY", "NZDJPY", "EURAUD", "EURCAD", "EURCHF", "GBPAUD",
  "GBPCAD", "GBPCHF", "AUDCAD", "AUDNZD", "XAGUSD", "UKOIL", "NGAS", "UK100", "JP225", "FRA40", "HK50", "AUS200",
  "US2000", "SOLUSDT", "BTCUSDT", "ETHUSDT", "XRPUSDT", "BNBUSDT", "DOGEUSDT", "ADAUSDT", "AAPL", "TSLA", "NVDA", "MSFT",
];

/** Contract size and pip size used by the optional P/L helper in the trade form */
export const CONTRACT_SIZE = { forex: 100000, gold: 100, silver: 5000, platinum: 100, palladium: 100, oil: 1000, gas: 10000, index: 1, crypto: 1, stock: 1 };
