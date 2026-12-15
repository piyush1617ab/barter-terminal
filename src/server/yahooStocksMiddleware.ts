import type { IncomingMessage, ServerResponse } from "node:http";
import { redisGet, redisSet, getClientIp, checkRateLimit } from "./scaleUtils.js";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

let yahooAuthCache: { ts: number; cookie: string; crumb: string } | null = null;
async function getYahooCrumb(forceRefresh = false): Promise<{ cookie: string; crumb: string } | null> {
  if (!forceRefresh && yahooAuthCache && Date.now() - yahooAuthCache.ts < 30 * 60_000) {
    return yahooAuthCache;
  }
  try {
    const cRes = await fetch("https://fc.yahoo.com", {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(4000),
    });
    const setCookie = typeof cRes.headers.getSetCookie === "function" ? cRes.headers.getSetCookie() : [];
    const cookie = setCookie.map((s) => s.split(";")[0]).join("; ");
    if (!cookie) return null;

    const crumbRes = await fetch("https://query1.finance.yahoo.com/v1/test/getcrumb", {
      headers: { "User-Agent": UA, Cookie: cookie },
      signal: AbortSignal.timeout(4000),
    });
    if (!crumbRes.ok) return null;
    const crumb = (await crumbRes.text()).trim();
    if (!crumb) return null;

    yahooAuthCache = { ts: Date.now(), cookie, crumb };
    return yahooAuthCache;
  } catch {
    return null;
  }
}

interface FundamentalsData {
  marketCap: number | null;
  pe: number | null;
  forwardPE: number | null;
  pb: number | null;
  eps: number | null;
  dividendYield: number | null;
  roe: number | null;
  profitMargin: number | null;
  debtToEquity: number | null;
  revenue: number | null;
  sector: string | null;
  industry: string | null;
  businessSummary: string | null;
}

async function fetchFundamentals(ticker: string, fallbackPrice = 0): Promise<FundamentalsData | null> {
  return withSharedCache<FundamentalsData | null>(`fund:${ticker}`, 900, async () => {
    let auth = await getYahooCrumb(false);
    if (!auth) return null;

    const buildUrl = (crumb: string) =>
      `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(ticker)}?modules=price,summaryDetail,defaultKeyStatistics,financialData,assetProfile&crumb=${encodeURIComponent(crumb)}`;

    let res = await fetch(buildUrl(auth.crumb), {
      headers: { "User-Agent": UA, Cookie: auth.cookie, Accept: "application/json" },
      signal: AbortSignal.timeout(6500),
    });
    if (res.status === 401 || res.status === 403) {
      auth = await getYahooCrumb(true);
      if (!auth) return null;
      res = await fetch(buildUrl(auth.crumb), {
        headers: { "User-Agent": UA, Cookie: auth.cookie, Accept: "application/json" },
        signal: AbortSignal.timeout(6500),
      });
    }
    if (!res.ok) return null;

    const json = (await res.json()) as { quoteSummary?: { result?: Array<Record<string, Record<string, unknown>>> } };
    const r = json?.quoteSummary?.result?.[0];
    if (!r) return null;

    const num = (obj: unknown): number | null => {
      const raw = (obj as { raw?: unknown } | undefined)?.raw;
      return typeof raw === "number" && Number.isFinite(raw) ? raw : null;
    };

    const priceMod = r.price || {};
    const detailMod = r.summaryDetail || {};
    const statsMod = r.defaultKeyStatistics || {};
    const finMod = r.financialData || {};
    const profMod = r.assetProfile || {};

    const divRaw = num(detailMod.dividendYield);
    const roeRaw = num(finMod.returnOnEquity);
    const marginRaw = num(finMod.profitMargins);
    const sharesOut = num(statsMod.sharesOutstanding);
    const refPrice = num(priceMod.regularMarketPrice) ?? fallbackPrice;
    const derivedMcap = sharesOut && refPrice > 0 ? Math.round(sharesOut * refPrice) : null;

    return {
      marketCap: num(priceMod.marketCap) ?? num(detailMod.marketCap) ?? derivedMcap,
      pe: num(detailMod.trailingPE),
      forwardPE: num(detailMod.forwardPE) ?? num(statsMod.forwardPE),
      pb: num(statsMod.priceToBook),
      eps: num(statsMod.trailingEps),
      dividendYield: divRaw != null ? +(divRaw * 100).toFixed(2) : null,
      roe: roeRaw != null ? +(roeRaw * 100).toFixed(2) : null,
      profitMargin: marginRaw != null ? +(marginRaw * 100).toFixed(2) : null,
      debtToEquity: num(finMod.debtToEquity),
      revenue: num(finMod.totalRevenue),
      sector: typeof profMod.sector === "string" ? profMod.sector : null,
      industry: typeof profMod.industry === "string" ? profMod.industry : null,
      businessSummary: typeof profMod.longBusinessSummary === "string" ? profMod.longBusinessSummary : null,
    };
  });
}

const GLOBAL_TICKERS = new Set([
  "AAPL", "GOOGL", "GOOG", "MSFT", "AMZN", "TSLA", "META", "NVDA", "NFLX", "BABA", "TSM",
  "AMD", "INTC", "ORCL", "CRM", "ADBE", "DIS", "V", "MA", "JPM", "BAC", "WMT", "NKE", "KO", "PEP",
]);

const memCache = new Map<string, { ts: number; data: unknown }>();
const inflight = new Map<string, Promise<unknown>>();
const CACHE_TTL_MS = 3 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;

async function withSharedCache<T>(key: string, ttlSec: number, loader: () => Promise<T>): Promise<T> {
  const local = memCache.get(key);
  if (local && Date.now() - local.ts < ttlSec * 1000) {
    return local.data as T;
  }

  const shared = await redisGet<T>(key);
  if (shared) {
    memCache.set(key, { ts: Date.now(), data: shared });
    return shared;
  }

  const existing = inflight.get(key);
  if (existing) return existing as Promise<T>;

  const p = (async () => {
    try {
      const fresh = await loader();
      if (memCache.size >= MAX_CACHE_ENTRIES) {
        const firstKey = memCache.keys().next().value;
        if (firstKey) memCache.delete(firstKey);
      }
      memCache.set(key, { ts: Date.now(), data: fresh });
      void redisSet(key, fresh, ttlSec);
      return fresh;
    } catch (err) {
      if (local) return { ...(local.data as Record<string, unknown>), stale: true } as T;
      throw err;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, p);
  return p;
}

function buildTicker(symbol: string, exchange = "NSE"): string {
  const sym = symbol.toUpperCase().trim().replace(/[^A-Z0-9.^=-]/g, "");
  if (!sym) throw new Error("Invalid ticker symbol");
  if (sym.startsWith("^") || sym.includes("=") || sym.includes(".")) return sym;
  if (/^\d{5,6}$/.test(sym)) return `${sym}.BO`;
  if (GLOBAL_TICKERS.has(sym)) return sym;
  return exchange.toUpperCase() === "BSE" ? `${sym}.BO` : `${sym}.NS`;
}

function exchangeFromTicker(ticker: string, fallback = "NSE"): string {
  if (ticker.endsWith(".NS")) return "NSE";
  if (ticker.endsWith(".BO")) return "BSE";
  if (!ticker.includes(".") && GLOBAL_TICKERS.has(ticker)) return "NASDAQ";
  return fallback;
}

function formatExchangeDate(unixSec: number, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(unixSec * 1000));
  } catch {
    return new Date(unixSec * 1000).toISOString().slice(0, 10);
  }
}

async function yfetch(url: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Market data HTTP ${res.status}`);
    return res.json();
  } finally {
    clearTimeout(timer);
  }
}

// Wilder's smoothed RSI (identical to src/services/technicalAnalysis.ts)
function computeWilderRSI(closes: number[], period = 14): number | null {
  if (closes.length < period + 1) return null;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }
  if (avgLoss === 0) return avgGain === 0 ? 50 : 100;
  const rs = avgGain / avgLoss;
  return +(100 - 100 / (1 + rs)).toFixed(2);
}

function computeSMA(closes: number[], period: number): number | null {
  if (closes.length < period) return null;
  const slice = closes.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / slice.length;
}

function computeEMASeries(closes: number[], period: number): number[] {
  if (closes.length < period) return [];
  const k = 2 / (period + 1);
  const ema: number[] = [];
  let prev = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
  ema[period - 1] = prev;
  for (let i = period; i < closes.length; i++) {
    prev = closes[i] * k + prev * (1 - k);
    ema[i] = prev;
  }
  return ema;
}

function computeMACD(closes: number[]): { macd: number | null; signal: number | null } {
  if (closes.length < 35) return { macd: null, signal: null };
  const ema12 = computeEMASeries(closes, 12);
  const ema26 = computeEMASeries(closes, 26);
  const macdLine: number[] = [];
  for (let i = 0; i < closes.length; i++) {
    if (ema12[i] != null && ema26[i] != null) macdLine.push(ema12[i] - ema26[i]);
  }
  const signalLine = computeEMASeries(macdLine, 9);
  return {
    macd: macdLine.length ? +(macdLine[macdLine.length - 1]).toFixed(3) : null,
    signal: signalLine.length ? +(signalLine[signalLine.length - 1]).toFixed(3) : null,
  };
}

function computeBollinger(closes: number[], period = 20) {
  if (closes.length < period) {
    return { upper: null, lower: null };
  }
  const slice = closes.slice(-period);
  const mean = slice.reduce((a, b) => a + b, 0) / period;
  const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / period;
  const sd = Math.sqrt(variance);
  return { upper: +(mean + 2 * sd).toFixed(2), lower: +(mean - 2 * sd).toFixed(2) };
}

function relativeTime(unixSec: number): string {
  const diff = Math.max(0, Math.floor(Date.now() / 1000 - unixSec));
  if (diff < 3600) return `${Math.max(1, Math.floor(diff / 60))}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export async function fetchQuote(symbol: string, exchange: string, includeFundamentals = false) {
  const ticker = buildTicker(symbol, exchange);
  const cacheKey = includeFundamentals ? `quote-full:${ticker}` : `quote:${ticker}`;
  const cached = memCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.data;

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=1y&interval=1d`;
  const [json, fund] = await Promise.all([
    yfetch(url),
    includeFundamentals ? fetchFundamentals(ticker).catch(() => null) : Promise.resolve(null),
  ]);
  const result = json?.chart?.result?.[0];
  if (!result) throw new Error(`No data for ${ticker}`);

  const meta = result.meta || {};
  const tsRaw: number[] = result.timestamp || [];
  const q = result.indicators?.quote?.[0] || {};
  const closesRaw: (number | null)[] = q.close || [];
  const opensRaw: (number | null)[] = q.open || [];
  const highsRaw: (number | null)[] = q.high || [];
  const lowsRaw: (number | null)[] = q.low || [];
  const volumesRaw: (number | null)[] = q.volume || [];

  const validBars: Array<{ ts: number; open: number; high: number; low: number; close: number; volume: number }> = [];
  for (let i = 0; i < closesRaw.length; i++) {
    const c = closesRaw[i];
    if (c == null || !Number.isFinite(c)) continue;
    validBars.push({
      ts: tsRaw[i] || 0,
      open: opensRaw[i] ?? c,
      high: highsRaw[i] ?? c,
      low: lowsRaw[i] ?? c,
      close: c,
      volume: volumesRaw[i] ?? 0,
    });
  }

  const closes = validBars.map((b) => b.close);
  const lastBar = validBars[validBars.length - 1];
  const prevBar = validBars[validBars.length - 2];

  const price = meta.regularMarketPrice ?? lastBar?.close ?? 0;
  // IMPORTANT: Never use meta.chartPreviousClose on a 1y range (that is the close 1 year ago!).
  const prevClose =
    typeof meta.previousClose === "number" && Number.isFinite(meta.previousClose)
      ? meta.previousClose
      : prevBar?.close ?? price;

  const change = +(price - prevClose).toFixed(2);
  const changePercent = prevClose > 0 ? +((change / prevClose) * 100).toFixed(2) : 0;

  const rsi = computeWilderRSI(closes, 14) ?? 50;
  const sma50Raw = computeSMA(closes, 50);
  const sma200Raw = computeSMA(closes, 200);
  const sma50 = sma50Raw != null ? +sma50Raw.toFixed(2) : null;
  const sma200 = sma200Raw != null ? +sma200Raw.toFixed(2) : null;
  const { macd, signal } = computeMACD(closes);
  const bb = computeBollinger(closes);

  let bullishSignals = 0;
  if (sma50 != null && price > sma50) bullishSignals++;
  if (sma50 != null && sma200 != null && sma50 > sma200) bullishSignals++;
  if (macd != null && signal != null && macd > signal) bullishSignals++;
  if (rsi >= 45 && rsi <= 68) bullishSignals++;
  const strengthScore = Math.round((bullishSignals / 4) * 100);
  const trend = bullishSignals >= 3 ? "Bullish" : bullishSignals <= 1 ? "Bearish" : "Neutral";
  const trendType = trend === "Bullish" ? "success" : trend === "Bearish" ? "danger" : "neutral";

  const high52 =
    typeof meta.fiftyTwoWeekHigh === "number" && Number.isFinite(meta.fiftyTwoWeekHigh)
      ? meta.fiftyTwoWeekHigh
      : validBars.length
        ? Math.max(...validBars.map((b) => b.high))
        : price;
  const low52 =
    typeof meta.fiftyTwoWeekLow === "number" && Number.isFinite(meta.fiftyTwoWeekLow)
      ? meta.fiftyTwoWeekLow
      : validBars.length
        ? Math.min(...validBars.map((b) => b.low))
        : price;

  const avgVolBars = validBars.slice(-20);
  const avgVolume = avgVolBars.length
    ? Math.round(avgVolBars.reduce((acc, b) => acc + b.volume, 0) / avgVolBars.length)
    : 0;

  const marketTime = meta.regularMarketTime || lastBar?.ts || Math.floor(Date.now() / 1000);

  const data = {
    symbol: symbol.toUpperCase(),
    ticker,
    name: meta.longName || meta.shortName || symbol.toUpperCase(),
    exchange: exchangeFromTicker(ticker, exchange),
    currency: meta.currency || (ticker.endsWith(".NS") || ticker.endsWith(".BO") ? "INR" : "USD"),
    price: +price.toFixed(2),
    change,
    changePercent,
    open: +(lastBar?.open ?? price).toFixed(2),
    high: +(meta.regularMarketDayHigh ?? lastBar?.high ?? price).toFixed(2),
    low: +(meta.regularMarketDayLow ?? lastBar?.low ?? price).toFixed(2),
    previousClose: +prevClose.toFixed(2),
    volume: meta.regularMarketVolume ?? lastBar?.volume ?? 0,
    avgVolume,
    marketCap: fund?.marketCap ?? (typeof meta.marketCap === "number" && meta.marketCap > 0 ? meta.marketCap : null),
    week52High: +high52.toFixed(2),
    week52Low: +low52.toFixed(2),
    pe: fund?.pe != null ? +fund.pe.toFixed(2) : null,
    forwardPE: fund?.forwardPE != null ? +fund.forwardPE.toFixed(2) : null,
    pb: fund?.pb != null ? +fund.pb.toFixed(2) : null,
    eps: fund?.eps != null ? +fund.eps.toFixed(2) : null,
    dividendYield: fund?.dividendYield ?? null,
    roe: fund?.roe ?? null,
    profitMargin: fund?.profitMargin ?? null,
    debtToEquity: fund?.debtToEquity != null ? +fund.debtToEquity.toFixed(2) : null,
    revenue: fund?.revenue ?? null,
    sector: fund?.sector ?? null,
    industry: fund?.industry ?? null,
    businessSummary: fund?.businessSummary ?? null,
    rsi,
    movingAvg50: sma50 ?? +price.toFixed(2),
    movingAvg200: sma200 ?? +price.toFixed(2),
    macd: macd ?? 0,
    macdSignal: signal ?? 0,
    bollingerUpper: bb.upper ?? +price.toFixed(2),
    bollingerLower: bb.lower ?? +price.toFixed(2),
    trend,
    trendType,
    bullishSignals,
    strengthScore,
    lastUpdated: new Date(marketTime * 1000).toISOString(),
    dataStatus: "delayed",
    stale: false,
  };

  memCache.set(cacheKey, { ts: Date.now(), data });
  return data;
}

export interface HistoryPoint {
  date: string;
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface HistoryPayload {
  symbol: string;
  ticker: string;
  period: string;
  points: HistoryPoint[];
  dataStatus: "historical" | "delayed";
  stale: boolean;
}

export async function fetchHistory(symbol: string, exchange: string, period: string): Promise<HistoryPayload> {
  const ticker = buildTicker(symbol, exchange);
  const rangeMap: Record<string, { range: string; interval: string }> = {
    "1w": { range: "5d", interval: "1d" },
    "1mo": { range: "1mo", interval: "1d" },
    "3mo": { range: "3mo", interval: "1d" },
    "6mo": { range: "6mo", interval: "1d" },
    "1y": { range: "1y", interval: "1d" },
    "5y": { range: "5y", interval: "1d" },
  };
  const cfg = rangeMap[period] || rangeMap["1y"];
  const cacheKey = `hist:${ticker}:${period}`;
  const cached = memCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.data as HistoryPayload;

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=${cfg.range}&interval=${cfg.interval}`;
  const json = await yfetch(url);
  const result = json?.chart?.result?.[0];
  if (!result) throw new Error("No history");

  const meta = result.meta || {};
  const timeZone =
    meta.exchangeTimezoneName ||
    (ticker.endsWith(".NS") || ticker.endsWith(".BO") ? "Asia/Kolkata" : "America/New_York");

  const ts: number[] = result.timestamp || [];
  const q = result.indicators?.quote?.[0] || {};
  const closes: (number | null)[] = q.close || [];
  const opens: (number | null)[] = q.open || [];
  const highs: (number | null)[] = q.high || [];
  const lows: (number | null)[] = q.low || [];
  const volumes: (number | null)[] = q.volume || [];

  const byDate = new Map<string, HistoryPoint>();
  for (let i = 0; i < ts.length; i++) {
    const c = closes[i];
    if (c == null || !Number.isFinite(c)) continue;
    const date = formatExchangeDate(ts[i], timeZone);
    byDate.set(date, {
      date,
      timestamp: ts[i] * 1000,
      open: +(opens[i] ?? c).toFixed(2),
      high: +(highs[i] ?? c).toFixed(2),
      low: +(lows[i] ?? c).toFixed(2),
      close: +c.toFixed(2),
      volume: volumes[i] || 0,
    });
  }

  const points = Array.from(byDate.values()).sort((a, b) => a.timestamp - b.timestamp);
  const data: HistoryPayload = {
    symbol: symbol.toUpperCase(),
    ticker,
    period,
    points,
    dataStatus: "historical",
    stale: false,
  };
  memCache.set(cacheKey, { ts: Date.now(), data });
  return data;
}

async function searchStocks(query: string) {
  const clean = (query || "").trim().slice(0, 60);
  if (!clean) return { results: [] };
  const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(clean)}&quotesCount=20&newsCount=0&enableFuzzyQuery=true`;
  const json = await yfetch(url);
  const quotes = (json?.quotes || []) as Array<{
    symbol?: string;
    quoteType?: string;
    exchDisp?: string;
    shortname?: string;
    longname?: string;
  }>;

  const mapped = quotes
    .filter((q) => q.symbol && (q.quoteType === "EQUITY" || q.quoteType === "ETF" || q.quoteType === "INDEX"))
    .map((q) => {
      const sym = q.symbol!;
      let exchange = q.exchDisp || "NASDAQ";
      let display = sym;
      if (sym.endsWith(".NS")) {
        exchange = "NSE";
        display = sym.replace(".NS", "");
      } else if (sym.endsWith(".BO")) {
        exchange = "BSE";
        display = sym.replace(".BO", "");
      }
      return {
        symbol: display,
        ticker: sym,
        name: q.shortname || q.longname || sym,
        exchange,
        type: q.quoteType || "EQUITY",
      };
    });

  mapped.sort((a, b) => {
    const rank = (ex: string) => (ex === "NSE" ? 0 : ex === "BSE" ? 1 : 2);
    return rank(a.exchange) - rank(b.exchange);
  });

  return { results: mapped.slice(0, 15) };
}

const VERIFIED_INDIAN_NEWS_TERMS: Record<string, string[]> = {
  RELIANCE: ["Reliance Industries", "Mukesh Ambani", "Reliance Jio", "Reliance Retail", "RIL"],
  TCS: ["Tata Consultancy", "TCS"],
  INFY: ["Infosys"],
  HDFCBANK: ["HDFC Bank"],
  ICICIBANK: ["ICICI Bank"],
  SBIN: ["State Bank of India", "SBI"],
  ITC: ["ITC Ltd", "ITC Limited", "ITC"],
  WIPRO: ["Wipro"],
  BHARTIARTL: ["Bharti Airtel", "Airtel"],
  SUNPHARMA: ["Sun Pharma", "Sun Pharmaceutical"],
  LT: ["Larsen & Toubro", "L&T"],
  TATAMOTORS: ["Tata Motors"],
  MARUTI: ["Maruti Suzuki"],
  AXISBANK: ["Axis Bank"],
  KOTAKBANK: ["Kotak Mahindra", "Kotak Bank"],
  HCLTECH: ["HCLTech", "HCL Technologies"],
};

export async function fetchNews(symbol: string, exchange: string) {
  const ticker = buildTicker(symbol, exchange);
  const cleanSym = symbol.replace(/\.(NS|BO)$/i, "").replace("^", "").toUpperCase();
  const isIndian =
    ticker.endsWith(".NS") ||
    ticker.endsWith(".BO") ||
    exchange.toUpperCase() === "NSE" ||
    exchange.toUpperCase() === "BSE";

  const verifiedTerms = VERIFIED_INDIAN_NEWS_TERMS[cleanSym];
  const queries = isIndian
    ? [verifiedTerms ? `"${verifiedTerms[0]}"` : `${cleanSym} India`, ticker]
    : [ticker, cleanSym];
  let news: Array<{ title: string; publisher?: string; providerPublishTime?: number; link: string }> = [];

  for (const q of queries) {
    if (!q) continue;
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=0&newsCount=15`;
    const json = await yfetch(url);
    const items = (json?.news || []) as typeof news;
    const filtered = isIndian
      ? items.filter((n) => {
          const title = n.title || "";
          if (/reliance global|reliance steel|reliance worldwide|reli\b/i.test(title)) return false;
          if (verifiedTerms) {
            return verifiedTerms.some((term) => title.toLowerCase().includes(term.toLowerCase()));
          }
          return (
            title.toLowerCase().includes(cleanSym.toLowerCase()) ||
            /\b(india|nse|bse|sensex|nifty|mumbai)\b/i.test(title)
          );
        })
      : items;
    if (filtered.length > 0) {
      news = filtered;
      break;
    }
  }

  return {
    items: news.slice(0, 8).map((n) => ({
      title: n.title,
      source: n.publisher || "Market Wire",
      time: n.providerPublishTime ? relativeTime(n.providerPublishTime) : "recent",
      publishedAt: n.providerPublishTime ? new Date(n.providerPublishTime * 1000).toISOString() : undefined,
      url: n.link,
    })),
  };
}

export function yahooStocksMiddleware() {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith("/api/stocks")) return next();
    res.setHeader("Content-Type", "application/json");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
      return;
    }

    const clientIp = getClientIp(req);
    const rl = checkRateLimit(`stocks:${clientIp}`, 120, 60_000);
    res.setHeader("X-RateLimit-Remaining", String(rl.remaining));
    if (!rl.allowed) {
      res.statusCode = 429;
      res.setHeader("Retry-After", String(rl.retryAfterSec));
      res.end(JSON.stringify({ error: "Rate limit exceeded. Please retry shortly." }));
      return;
    }

    try {
      let body: Record<string, unknown> = {};
      if (req.method === "GET") {
        const urlObj = new URL(req.url, "http://localhost");
        for (const [k, v] of urlObj.searchParams.entries()) {
          body[k] = v;
        }
        res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
      } else {
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of req) {
          size += (chunk as Buffer).length;
          if (size > 65_536) {
            res.statusCode = 413;
            res.end(JSON.stringify({ error: "Payload too large" }));
            return;
          }
          chunks.push(chunk as Buffer);
        }
        body = JSON.parse(Buffer.concat(chunks).toString("utf-8") || "{}");
      }

      const action = String(body.action || "");
      const symbol = String(body.symbol || "");
      const exchange = String(body.exchange || "NSE");
      const period = String(body.period || "1y");
      const query = String(body.query || "");
      const symbols = body.symbols;

      let result: unknown;
      if (action === "quote") {
        result = await withSharedCache(`quote-full:${buildTicker(symbol, exchange)}`, 60, () =>
          fetchQuote(symbol, exchange, true)
        );
      } else if (action === "quotes" && Array.isArray(symbols)) {
        const settled = await Promise.allSettled(
          symbols.slice(0, 30).map((s: { symbol: string; exchange?: string }) =>
            withSharedCache(`quote:${buildTicker(s.symbol, s.exchange || "NSE")}`, 60, () =>
              fetchQuote(s.symbol, s.exchange || "NSE")
            )
          )
        );
        result = {
          quotes: settled
            .filter((r): r is PromiseFulfilledResult<Awaited<ReturnType<typeof fetchQuote>>> => r.status === "fulfilled")
            .map((r) => r.value),
        };
      } else if (action === "history") {
        result = await withSharedCache(`hist:${buildTicker(symbol, exchange)}:${period}`, 180, () =>
          fetchHistory(symbol, exchange, period)
        );
      } else if (action === "search") {
        result = await withSharedCache(`search:${query.trim().toLowerCase()}`, 300, () =>
          searchStocks(query)
        );
      } else if (action === "news") {
        result = await withSharedCache(`news:${buildTicker(symbol, exchange)}`, 180, () =>
          fetchNews(symbol, exchange)
        );
      } else {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: "Unknown action" }));
        return;
      }

      res.statusCode = 200;
      res.end(JSON.stringify(result));
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : "Market proxy error" }));
    }
  };
}
