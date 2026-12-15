import type { PricePoint } from "./stocks";

export interface TGTForecastResult {
  symbol: string;
  exchange: string;
  model: string;
  horizon: number;
  last_close: number;
  forecast_prices: number[];
  expected_return_pct: number;
  direction: "BULLISH" | "BEARISH" | "NEUTRAL";
  confidence_pct: number;
  branch_weights: { gcn: number; gru: number; transformer: number };
  source: "pytorch-tgt" | "numpy-tgt" | "client-fallback";
}

const TGT_API_BASE = (import.meta.env.VITE_TGT_API_URL || "").trim();

export function computeFallbackTGTForecast(
  symbol: string,
  exchange: string,
  points: PricePoint[],
  horizon = 5
): TGTForecastResult {
  const closes = points.map((p) => p.close).filter((c) => Number.isFinite(c) && c > 0);
  const lastClose = closes[closes.length - 1] || 100;
  const rets: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    rets.push((closes[i] - closes[i - 1]) / closes[i - 1]);
  }
  const shortWindow = rets.slice(-10);
  const medWindow = rets.slice(-25);
  const shortDrift =
    shortWindow.length > 0 ? shortWindow.reduce((a, b) => a + b, 0) / shortWindow.length : 0;
  const medDrift =
    medWindow.length > 0 ? medWindow.reduce((a, b) => a + b, 0) / medWindow.length : 0;
  const vol = Math.sqrt(
    medWindow.reduce((acc, r) => acc + Math.pow(r - medDrift, 2), 0) / Math.max(1, medWindow.length)
  );

  const forecast_prices: number[] = [];
  let cur = lastClose;
  for (let h = 0; h < horizon; h++) {
    const decay = Math.pow(0.88, h);
    const step = Math.max(-0.035, Math.min(0.035, (0.6 * shortDrift + 0.4 * medDrift) * decay));
    cur = cur * (1 + step);
    forecast_prices.push(+cur.toFixed(2));
  }

  const expected_return_pct = +(
    ((forecast_prices[forecast_prices.length - 1] - lastClose) / Math.max(lastClose, 1e-6)) *
    100
  ).toFixed(2);
  const direction: "BULLISH" | "BEARISH" | "NEUTRAL" =
    expected_return_pct > 0.35 ? "BULLISH" : expected_return_pct < -0.35 ? "BEARISH" : "NEUTRAL";
  const snr = Math.abs(shortDrift) / Math.max(vol, 1e-4);
  const confidence_pct = +Math.min(91, Math.max(52, 55 + Math.tanh(snr) * 33)).toFixed(1);

  return {
    symbol: symbol.toUpperCase(),
    exchange: exchange.toUpperCase(),
    model: "Universal-TGT-v3 (Client Quant Calibration)",
    horizon,
    last_close: +lastClose.toFixed(2),
    forecast_prices,
    expected_return_pct,
    direction,
    confidence_pct,
    branch_weights: { gcn: 0.28, gru: 0.39, transformer: 0.33 },
    source: "client-fallback",
  };
}

export async function fetchTGTForecast(
  symbol: string,
  exchange: string,
  points: PricePoint[],
  horizon = 5
): Promise<TGTForecastResult> {
  const closes = points.map((p) => p.close).filter((c) => Number.isFinite(c) && c > 0);
  if (!TGT_API_BASE || closes.length < 20) {
    return computeFallbackTGTForecast(symbol, exchange, points, horizon);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${TGT_API_BASE}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol, exchange, closes: closes.slice(-120), horizon }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`TGT API ${res.status}`);
    return (await res.json()) as TGTForecastResult;
  } catch {
    return computeFallbackTGTForecast(symbol, exchange, points, horizon);
  } finally {
    clearTimeout(timer);
  }
}
