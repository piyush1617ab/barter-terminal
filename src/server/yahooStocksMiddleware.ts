import type { IncomingMessage, ServerResponse } from "node:http";
import { redisGet, redisSet } from "./scaleUtils.js";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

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
  const sym = symbol.toUpperCase().trim();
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

async function yfetch(url: string) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Yahoo HTTP ${res.status}`);
  return res.json();
}

function computeRSI(closes: number[], period = 14): number {
  if (closes.length < period + 1) return 50;
  let gains = 0;
  let losses = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) gains += diff;
    else losses -= diff;
  }
  const avgGain = gains / period;
  const avgLoss = losses / period || 0.0001;
  return Math.round(100 - 100 / (1 + avgGain / avgLoss));
}

function computeSMA(closes: number[], period: number): number {
  if (closes.length < period) return closes[closes.length - 1] || 0;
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

function computeMACD(closes: number[]): { macd: number; signal: number } {
  if (closes.length < 35) return { macd: 0, signal: 0 };
  const ema12 = computeEMASeries(closes, 12);
  const ema26 = computeEMASeries(closes, 26);
  const macdLine: number[] = [];
  for (let i = 0; i < closes.length; i++) {
    if (ema12[i] != null && ema26[i] != null) macdLine.push(ema12[i] - ema26[i]);
  }
  const signalLine = computeEMASeries(macdLine, 9);
  return {
    macd: +(macdLine[macdLine.length - 1] || 0).toFixed(3),
    signal: +(signalLine[signalLine.length - 1] || 0).toFixed(3),
  };
}

function computeBollinger(closes: number[], period = 20) {
  if (closes.length < period) {
    const p = closes[closes.length - 1] || 0;
    return { upper: p, lower: p };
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

export async function fetchQuote(symbol: string, exchange: string) {
  const ticker = buildTicker(symbol, exchange);
  const cacheKey = `quote:${ticker}`;
  const cached = memCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.data;

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=1y&interval=1d`;
  const json = await yfetch(url);
  const result = json?.chart?.result?.[0];
  if (!result) throw new Error(`No data for ${ticker}`);

  const meta = result.meta || {};
  const closesRaw: (number | null)[] = result.indicators?.quote?.[0]?.close || [];
  const closes = closesRaw.filter((x): x is number => x != null);
  const opens: (number | null)[] = result.indicators?.quote?.[0]?.open || [];
  const highs: (number | null)[] = result.indicators?.quote?.[0]?.high || [];
  const lows: (number | null)[] = result.indicators?.quote?.[0]?.low || [];
  const volumes: (number | null)[] = result.indicators?.quote?.[0]?.volume || [];

  const price = meta.regularMarketPrice ?? closes[closes.length - 1] ?? 0;
  const prevClose =
    meta.chartPreviousClose ?? meta.previousClose ?? closes[closes.length - 2] ?? price;
  const change = +(price - prevClose).toFixed(2);
  const changePercent = prevClose ? +((change / prevClose) * 100).toFixed(2) : 0;

  const rsi = computeRSI(closes);
  const sma50 = +computeSMA(closes, 50).toFixed(2);
  const sma200 = +computeSMA(closes, 200).toFixed(2);
  const { macd, signal } = computeMACD(closes);
  const bb = computeBollinger(closes);

  let bullishSignals = 0;
  if (price > sma50) bullishSignals++;
  if (sma50 > sma200) bullishSignals++;
  if (macd > signal) bullishSignals++;
  if (rsi >= 45 && rsi <= 68) bullishSignals++;
  const strengthScore = Math.round((bullishSignals / 4) * 100);
  const trend = bullishSignals >= 3 ? "Bullish" : bullishSignals <= 1 ? "Bearish" : "Neutral";
  const trendType = trend === "Bullish" ? "success" : trend === "Bearish" ? "danger" : "neutral";

  const high52 = meta.fiftyTwoWeekHigh ?? (closes.length ? Math.max(...closes) : price);
  const low52 = meta.fiftyTwoWeekLow ?? (closes.length ? Math.min(...closes) : price);

  const data = {
    symbol: symbol.toUpperCase(),
    ticker,
    name: meta.longName || meta.shortName || symbol.toUpperCase(),
    exchange: exchangeFromTicker(ticker, exchange),
    currency: meta.currency || (ticker.endsWith(".NS") || ticker.endsWith(".BO") ? "INR" : "USD"),
    price: +price.toFixed(2),
    change,
    changePercent,
    open: +(opens[opens.length - 1] ?? price).toFixed(2),
    high: +(meta.regularMarketDayHigh ?? highs[highs.length - 1] ?? price).toFixed(2),
    low: +(meta.regularMarketDayLow ?? lows[lows.length - 1] ?? price).toFixed(2),
    previousClose: +prevClose.toFixed(2),
    volume: meta.regularMarketVolume ?? volumes[volumes.length - 1] ?? 0,
    marketCap: meta.marketCap ?? 0,
    high52: +high52.toFixed(2),
    low52: +low52.toFixed(2),
    pe: null,
    forwardPE: null,
    eps: null,
    dividendYield: null,
    sector: null,
    industry: null,
    rsi,
    movingAvg50: sma50,
    movingAvg200: sma200,
    macd,
    macdSignal: signal,
    bollingerUpper: bb.upper,
    bollingerLower: bb.lower,
    trend,
    trendType,
    bullishSignals,
    strengthScore,
    aiExplanation: `${meta.shortName || symbol} is currently ${trend.toLowerCase()} (${bullishSignals}/4 signals) with RSI ${rsi} and price ${price > sma50 ? "above" : "below"} its 50-day average.`,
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
    "5y": { range: "5y", interval: "1wk" },
  };
  const cfg = rangeMap[period] || rangeMap["1y"];
  const cacheKey = `hist:${ticker}:${period}`;
  const cached = memCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.data as HistoryPayload;

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=${cfg.range}&interval=${cfg.interval}`;
  const json = await yfetch(url);
  const result = json?.chart?.result?.[0];
  if (!result) throw new Error("No history");

  const ts: number[] = result.timestamp || [];
  const q = result.indicators?.quote?.[0] || {};
  const closes: (number | null)[] = q.close || [];
  const opens: (number | null)[] = q.open || [];
  const highs: (number | null)[] = q.high || [];
  const lows: (number | null)[] = q.low || [];
  const volumes: (number | null)[] = q.volume || [];

  const points = ts
    .map((t, i) => ({
      date: new Date(t * 1000).toISOString().slice(0, 10),
      timestamp: t * 1000,
      open: opens[i] ?? closes[i] ?? 0,
      high: highs[i] ?? closes[i] ?? 0,
      low: lows[i] ?? closes[i] ?? 0,
      close: closes[i] as number,
      volume: volumes[i] || 0,
    }))
    .filter((p) => p.close != null);

  const data = { symbol: symbol.toUpperCase(), ticker, period, points, stale: false };
  memCache.set(cacheKey, { ts: Date.now(), data });
  return data;
}

async function searchStocks(query: string) {
  const clean = (query || "").trim();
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

export async function fetchNews(symbol: string, exchange: string) {
  const ticker = buildTicker(symbol, exchange);
  const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(ticker)}&quotesCount=0&newsCount=10`;
  const json = await yfetch(url);
  const news = (json?.news || []) as Array<{
    title: string;
    publisher?: string;
    providerPublishTime?: number;
    link: string;
  }>;
  return {
    items: news.slice(0, 8).map((n) => ({
      title: n.title,
      source: n.publisher || "Yahoo Finance",
      time: n.providerPublishTime ? relativeTime(n.providerPublishTime) : "recent",
      url: n.link,
    })),
  };
}

export function yahooStocksMiddleware() {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith("/api/stocks")) return next();
    res.setHeader("Content-Type", "application/json");
    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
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
        for await (const chunk of req) chunks.push(chunk as Buffer);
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
        result = await withSharedCache(`quote:${buildTicker(symbol, exchange)}`, 60, () =>
          fetchQuote(symbol, exchange)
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
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : "Proxy error" }));
    }
  };
}
