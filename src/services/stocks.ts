import { ALL_INDIAN, GLOBAL_STOCKS } from "@/data/catalog";

async function callStocks(body: Record<string, unknown>) {
  const action = String(body.action || "");
  const useGet =
    action === "quote" ||
    action === "quotes" ||
    action === "history" ||
    action === "search" ||
    action === "news";
  let res: Response;
  if (useGet) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(body)) {
      if (v === undefined || v === null) continue;
      if (k === "symbols" && Array.isArray(v)) {
        const serialized = v
          .map((s: { symbol: string; exchange?: string }) => `${s.symbol}:${s.exchange || "NSE"}`)
          .join(",");
        qs.set("symbols", serialized);
      } else {
        qs.set(k, String(v));
      }
    }
    res = await fetch(`/api/stocks?${qs.toString()}`);
  } else {
    res = await fetch("/api/stocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(errText || `Market API HTTP ${res.status}`);
  }
  return res.json();
}

export interface StockQuote {
  symbol: string;
  ticker: string;
  name: string;
  exchange: string;
  currency: string;
  price: number;
  change: number;
  changePercent: number;
  open: number;
  high: number;
  low: number;
  previousClose: number;
  volume: number;
  avgVolume: number;
  marketCap: number | null;
  pe: number | null;
  forwardPE?: number | null;
  pb?: number | null;
  eps: number | null;
  dividendYield: number | null;
  roe?: number | null;
  profitMargin?: number | null;
  debtToEquity?: number | null;
  revenue?: number | null;
  sector?: string | null;
  industry?: string | null;
  businessSummary?: string | null;
  week52High: number;
  week52Low: number;
  rsi: number;
  movingAvg50: number;
  movingAvg200: number;
  macd: number;
  macdSignal: number;
  bollingerUpper: number;
  bollingerLower: number;
  trend: "Bullish" | "Bearish" | "Neutral";
  trendType: "success" | "danger" | "neutral";
  bullishSignals: number;
  strengthScore: number;
  lastUpdated?: string;
  dataStatus?: "delayed" | "eod" | "cached" | "stale";
  stale: boolean;
}

export interface PricePoint {
  date: string;
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  adjClose?: number;
  volume: number;
}

export interface StockHistory {
  symbol: string;
  ticker: string;
  period: string;
  points: PricePoint[];
  dataStatus?: "historical" | "delayed";
  stale: boolean;
}

export interface SearchResult {
  symbol: string;
  ticker: string;
  name: string;
  exchange: string;
  type: string;
}

export interface NewsItem {
  title: string;
  source: string;
  aggregator?: "Yahoo Finance" | "Google News RSS";
  time: string;
  publishedAt?: string;
  url: string;
}

export function searchLocalCatalog(query: string): SearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const all = [...ALL_INDIAN, ...GLOBAL_STOCKS];
  return all
    .filter((s) => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q))
    .slice(0, 8)
    .map((s) => ({
      symbol: s.symbol,
      ticker: s.exchange === "NSE" ? `${s.symbol}.NS` : s.exchange === "BSE" ? `${s.symbol}.BO` : s.symbol,
      name: s.name,
      exchange: s.exchange,
      type: "EQUITY",
    }));
}

export function resolveDirectTickerOptions(query: string): SearchResult[] {
  const raw = query.trim().toUpperCase().replace(/\s+/g, "");
  if (!raw || raw.length < 2) return [];

  if (raw.endsWith(".NS")) {
    const base = raw.slice(0, -3);
    return [{ symbol: base, ticker: raw, name: `${base} (Direct NSE Ticker)`, exchange: "NSE", type: "EQUITY" }];
  }
  if (raw.endsWith(".BO")) {
    const base = raw.slice(0, -3);
    return [{ symbol: base, ticker: raw, name: `${base} (Direct BSE Ticker)`, exchange: "BSE", type: "EQUITY" }];
  }
  if (/^\d{5,6}$/.test(raw)) {
    return [{ symbol: raw, ticker: `${raw}.BO`, name: `BSE Scrip Code ${raw}`, exchange: "BSE", type: "EQUITY" }];
  }

  return [
    { symbol: raw, ticker: `${raw}.NS`, name: `Load ${raw} directly from NSE`, exchange: "NSE", type: "EQUITY" },
    { symbol: raw, ticker: `${raw}.BO`, name: `Load ${raw} directly from BSE`, exchange: "BSE", type: "EQUITY" },
  ];
}

export const stocksApi = {
  quote: (symbol: string, exchange = "NSE") =>
    callStocks({ action: "quote", symbol, exchange }) as Promise<StockQuote>,
  quotes: (items: { symbol: string; exchange?: string }[]) =>
    callStocks({ action: "quotes", symbols: items }) as Promise<{ quotes: StockQuote[] }>,
  history: (symbol: string, exchange = "NSE", period = "1y") =>
    callStocks({ action: "history", symbol, exchange, period }) as Promise<StockHistory>,
  search: async (query: string): Promise<{ results: SearchResult[] }> => {
    const local = searchLocalCatalog(query);
    let remote: SearchResult[] = [];
    try {
      const res = (await callStocks({ action: "search", query })) as { results?: SearchResult[] };
      remote = res.results || [];
    } catch {
      remote = [];
    }

    const seen = new Set<string>();
    const merged: SearchResult[] = [];
    for (const item of [...remote, ...local]) {
      const key = item.ticker.toUpperCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    }

    for (const direct of resolveDirectTickerOptions(query)) {
      if (!seen.has(direct.ticker.toUpperCase())) {
        seen.add(direct.ticker.toUpperCase());
        merged.push(direct);
      }
    }
    return { results: merged.slice(0, 14) };
  },
  news: (symbol: string, exchange = "NSE") =>
    callStocks({ action: "news", symbol, exchange }) as Promise<{ items: NewsItem[] }>,
};

export function currencySymbol(currency = "INR"): string {
  return currency === "USD" ? "$" : "₹";
}

export function formatSignedPct(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${Math.abs(value).toFixed(decimals)}%`;
}

export function formatCurrency(value: number | null | undefined, currency = "INR"): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  if (currency === "INR") {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);
  }
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
}

export function formatLargeNumber(num: number | null | undefined, currency = "INR"): string {
  if (num === null || num === undefined || !Number.isFinite(num) || num <= 0) return "—";
  if (currency === "INR") {
    if (num >= 1e7) return `₹${(num / 1e7).toFixed(2)} Cr`;
    if (num >= 1e5) return `₹${(num / 1e5).toFixed(2)} L`;
    return `₹${num.toLocaleString("en-IN")}`;
  }
  if (num >= 1e12) return `$${(num / 1e12).toFixed(2)}T`;
  if (num >= 1e9) return `$${(num / 1e9).toFixed(2)}B`;
  if (num >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
  return `$${num.toLocaleString()}`;
}

export function formatVolume(num: number | null | undefined): string {
  if (num === null || num === undefined || !Number.isFinite(num) || num <= 0) return "—";
  if (num >= 1e7) return `${(num / 1e7).toFixed(2)} Cr`;
  if (num >= 1e5) return `${(num / 1e5).toFixed(2)} L`;
  if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K`;
  return num.toString();
}
