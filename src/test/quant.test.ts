import { describe, it, expect } from "vitest";
import type { PricePoint } from "@/services/stocks";
import {
  calculateSMA,
  calculateEMA,
  calculateRSI,
  calculateBollingerBands,
  computeAllIndicators,
} from "@/services/technicalAnalysis";
import {
  runBacktest,
  runParameterSweep,
  runWalkForwardOptimization,
} from "@/services/backtester";
import { optimizePortfolio, alignPriceSeries } from "@/services/portfolioOptimizer";
import { searchLocalCatalog, resolveDirectTickerOptions, formatCurrency, formatLargeNumber, formatSignedPct, currencySymbol } from "@/services/stocks";
import { analyzePortfolioXRay, buildPortfolioNarrative, parseValidatedPortfolioCsv, SAMPLE_PORTFOLIO_HOLDINGS } from "@/services/portfolioXray";
import { GLOSSARY_LIBRARY } from "@/data/glossary";
import { EXPERIENCE_MODE_STORAGE_KEY, getStoredExperienceMode, setStoredExperienceMode } from "@/contexts/ExperienceModeContext";
import { simulateScenarios, computeRequiredMonthlySip } from "@/pages/Simulator";
import { computeFallbackTGTForecast } from "@/services/tgtInference";
import { checkRateLimit } from "@/server/scaleUtils";

function buildSyntheticBars(count: number, startPrice = 100): PricePoint[] {
  const bars: PricePoint[] = [];
  let price = startPrice;
  const baseTs = Date.UTC(2025, 0, 1);
  for (let i = 0; i < count; i++) {
    // Deterministic oscillating upward drift so both crossovers and reversions trigger
    const delta = Math.sin(i * 0.35) * 2.5 + 0.25;
    const open = price;
    const close = Math.max(10, +(price + delta).toFixed(2));
    const high = +(Math.max(open, close) + 1.2).toFixed(2);
    const low = +(Math.min(open, close) - 1.1).toFixed(2);
    const d = new Date(baseTs + i * 86400 * 1000);
    bars.push({
      date: d.toISOString().slice(0, 10),
      timestamp: d.getTime(),
      open,
      high,
      low,
      close,
      volume: 1_000_000 + i * 5000,
    });
    price = close;
  }
  return bars;
}

describe("Technical Analysis Engine", () => {
  it("computes SMA and EMA with accurate warm-up lengths", () => {
    const data = [10, 12, 14, 16, 18, 20];
    const sma3 = calculateSMA(data, 3);
    expect(Number.isNaN(sma3[0])).toBe(true);
    expect(Number.isNaN(sma3[1])).toBe(true);
    expect(sma3[2]).toBeCloseTo(12, 5);
    expect(sma3[5]).toBeCloseTo(18, 5);

    const ema3 = calculateEMA(data, 3);
    expect(ema3).toHaveLength(data.length);
    expect(ema3[ema3.length - 1]).toBeGreaterThan(16);
  });

  it("keeps RSI bounded in [0, 100] and Bollinger upper >= middle >= lower", () => {
    const bars = buildSyntheticBars(80);
    const closes = bars.map((b) => b.close);
    const rsi = calculateRSI(closes, 14);
    const validRsi = rsi.filter((v) => !Number.isNaN(v));
    expect(validRsi.length).toBeGreaterThan(40);
    for (const val of validRsi) {
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThanOrEqual(100);
    }

    const bb = calculateBollingerBands(closes, 20, 2);
    for (let i = 19; i < closes.length; i++) {
      expect(bb.upper[i]).toBeGreaterThanOrEqual(bb.middle[i]);
      expect(bb.middle[i]).toBeGreaterThanOrEqual(bb.lower[i]);
    }

    const all = computeAllIndicators(bars);
    expect(all.sma20).toHaveLength(bars.length);
    expect(all.macd.macdLine).toHaveLength(bars.length);
    expect(all.atr14).toHaveLength(bars.length);
  });
});

describe("Backtesting Engine", () => {
  it("rejects datasets shorter than 30 bars", () => {
    const shortBars = buildSyntheticBars(20);
    expect(() =>
      runBacktest(shortBars, {
        name: "MA Cross",
        type: "ma-cross",
        fastPeriod: 9,
        slowPeriod: 21,
        rsiOversold: 30,
        rsiOverbought: 70,
        stopLossPct: 3,
        takeProfitPct: 6,
        initialCapital: 100000,
      })
    ).toThrow(/30/);
  });

  it("produces consistent equity curve, drawdown, and risk metrics across strategy types", () => {
    const bars = buildSyntheticBars(160);
    for (const type of ["ma-cross", "rsi-reversion", "bb-breakout", "momentum"] as const) {
      const res = runBacktest(bars, {
        name: `Test ${type}`,
        type,
        fastPeriod: 9,
        slowPeriod: 21,
        rsiOversold: 35,
        rsiOverbought: 65,
        stopLossPct: 4,
        takeProfitPct: 8,
        initialCapital: 100000,
      });

      expect(res.equityCurve).toHaveLength(bars.length);
      expect(Number.isFinite(res.sharpeRatio)).toBe(true);
      expect(Number.isFinite(res.sortinoRatio)).toBe(true);
      expect(res.maxDrawdownPct).toBeGreaterThanOrEqual(0);
      expect(res.maxDrawdownPct).toBeLessThanOrEqual(100);
      expect(res.winningTrades + res.losingTrades).toBe(res.totalTrades);
    }
  });
});

describe("Markowitz Portfolio Optimizer", () => {
  it("computes normalized weights summing to 1 and generates efficient frontier points", () => {
    const symbols = ["RELIANCE.NS", "TCS.NS", "HDFCBANK.NS"];
    const series: Record<string, number[]> = {
      "RELIANCE.NS": Array.from({ length: 100 }, (_, i) => 0.001 + Math.sin(i * 0.2) * 0.015),
      "TCS.NS": Array.from({ length: 100 }, (_, i) => 0.0008 + Math.cos(i * 0.25) * 0.012),
      "HDFCBANK.NS": Array.from({ length: 100 }, (_, i) => 0.0006 + Math.sin(i * 0.4 + 1) * 0.014),
    };

    const opt = optimizePortfolio(symbols, series);
    expect(opt.assets).toHaveLength(3);
    expect(opt.frontierPoints.length).toBeGreaterThan(50);

    const sumWeights = (w: Record<string, number>) =>
      Object.values(w).reduce((acc, v) => acc + v, 0);

    for (const w of [
      opt.maxSharpePortfolio.weights,
      opt.minVolatilityPortfolio.weights,
      opt.equalWeightPortfolio.weights,
    ]) {
      const total = sumWeights(w);
      expect(total).toBeGreaterThanOrEqual(98);
      expect(total).toBeLessThanOrEqual(102);
    }
    expect(opt.minVolatilityPortfolio.annualVolatilityPct).toBeLessThanOrEqual(
      opt.maxSharpePortfolio.annualVolatilityPct + 1e-6
    );
  });

  it("matches Python NumPy/pandas/SciPy SLSQP reference values and is reproducible", () => {
    const symbols = ["RELIANCE.NS", "TCS.NS", "HDFCBANK.NS"];
    const series: Record<string, number[]> = {
      "RELIANCE.NS": Array.from({ length: 100 }, (_, i) => 0.001 + Math.sin(i * 0.2) * 0.015),
      "TCS.NS": Array.from({ length: 100 }, (_, i) => 0.0008 + Math.cos(i * 0.25) * 0.012),
      "HDFCBANK.NS": Array.from({ length: 100 }, (_, i) => 0.0006 + Math.sin(i * 0.4 + 1) * 0.014),
    };

    const run1 = optimizePortfolio(symbols, series, { riskFreeRate: 0.065, seed: 42 });
    const run2 = optimizePortfolio(symbols, series, { riskFreeRate: 0.065, seed: 42 });

    // Reproducibility
    expect(run1.minVolatilityPortfolio).toEqual(run2.minVolatilityPortfolio);
    expect(run1.maxSharpePortfolio).toEqual(run2.maxSharpePortfolio);

    // Cross-checked against Python pandas corr & scipy.optimize.minimize (SLSQP)
    expect(run1.correlationMatrix["RELIANCE.NS"]["TCS.NS"]).toBeCloseTo(-0.144, 2);
    expect(run1.minVolatilityPortfolio.annualVolatilityPct).toBeCloseTo(8.74, 1);
    expect(run1.minVolatilityPortfolio.expectedReturnPct).toBeCloseTo(26.52, 1);
    expect(run1.minVolatilityPortfolio.weights["TCS.NS"]).toBeCloseTo(43.7, 0);

    expect(run1.maxSharpePortfolio.sharpeRatio).toBeCloseTo(2.42, 1);
    expect(run1.maxSharpePortfolio.annualVolatilityPct).toBeCloseTo(9.22, 1);
    expect(run1.maxSharpePortfolio.weights["RELIANCE.NS"]).toBeCloseTo(40.9, 0);
  });

  it("aligns price series by common trading dates and rejects insufficient data", () => {
    const datesA = Array.from({ length: 25 }, (_, i) => `2025-01-${String(i + 1).padStart(2, "0")}`);
    const datesB = datesA.filter((_, i) => i !== 5 && i !== 10); // 23 overlapping dates -> 22 returns
    const aligned = alignPriceSeries(["A", "B"], {
      A: datesA.map((d, i) => ({ date: d, close: 100 + i })),
      B: datesB.map((d, i) => ({ date: d, close: 200 + i * 2 })),
    });
    expect(aligned.observations).toBe(22);
    expect(aligned.alignedDates).toHaveLength(22);
    expect(() => optimizePortfolio(["A", "B"], { A: [0.01, 0.02], B: [0.01, -0.01] })).toThrow(/20/);
  });
});

describe("Parameter Sweep, Walk-Forward, NSE/BSE Search & TGT Inference", () => {
  it("runs ranked parameter sweep and 4-fold walk-forward validation", () => {
    const bars = buildSyntheticBars(240);
    const base = {
      name: "EMA Cross",
      type: "ma-cross" as const,
      fastPeriod: 9,
      slowPeriod: 21,
      rsiOversold: 30,
      rsiOverbought: 70,
      stopLossPct: 3,
      takeProfitPct: 7,
      initialCapital: 100000,
    };

    const sweep = runParameterSweep(bars, base);
    expect(sweep.length).toBeGreaterThan(8);
    expect(sweep[0].sharpeRatio).toBeGreaterThanOrEqual(sweep[sweep.length - 1].sharpeRatio);

    const wf = runWalkForwardOptimization(bars, base, 4);
    expect(wf.folds).toHaveLength(4);
    expect(Number.isFinite(wf.avgOosSharpe)).toBe(true);
    expect(Number.isFinite(wf.cumulativeOosReturnPct)).toBe(true);
  });

  it("resolves NSE/BSE tickers including 6-digit BSE scrip codes and direct suffixes", () => {
    const localRel = searchLocalCatalog("RELIANCE");
    expect(localRel.some((r) => r.ticker === "RELIANCE.NS")).toBe(true);

    const directBseCode = resolveDirectTickerOptions("500325");
    expect(directBseCode[0]).toMatchObject({ ticker: "500325.BO", exchange: "BSE" });

    const directCustom = resolveDirectTickerOptions("SUZLON");
    expect(directCustom.map((d) => d.ticker)).toEqual(["SUZLON.NS", "SUZLON.BO"]);
  });

  it("produces calibrated 5-day TGT forecast trajectory", () => {
    const bars = buildSyntheticBars(60);
    const tgt = computeFallbackTGTForecast("RELIANCE", "NSE", bars, 5);
    expect(tgt.forecast_prices).toHaveLength(5);
    expect(tgt.confidence_pct).toBeGreaterThanOrEqual(52);
    expect(tgt.confidence_pct).toBeLessThanOrEqual(91);
  });

  it("enforces per-IP rate limits cleanly", () => {
    const key = `test-ip-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);
  });

  it("computes elapsed-year CAGR and deducts commission & slippage", () => {
    const bars = buildSyntheticBars(260);
    // Stretch dates across 5 years (weekly step) to verify CAGR uses elapsed calendar years, not n/252
    const weeklyBars = bars.map((b, idx) => ({
      ...b,
      date: new Date(Date.UTC(2020, 0, 1 + idx * 7)).toISOString().slice(0, 10),
    }));
    const lowFee = runBacktest(weeklyBars, {
      name: "FeeTest0",
      type: "ma-cross",
      fastPeriod: 10,
      slowPeriod: 30,
      rsiOversold: 30,
      rsiOverbought: 70,
      stopLossPct: 5,
      takeProfitPct: 12,
      initialCapital: 100_000,
      commissionPct: 0,
      slippagePct: 0,
    });
    const withFee = runBacktest(weeklyBars, {
      name: "FeeTest1",
      type: "ma-cross",
      fastPeriod: 10,
      slowPeriod: 30,
      rsiOversold: 30,
      rsiOverbought: 70,
      stopLossPct: 5,
      takeProfitPct: 12,
      initialCapital: 100_000,
      commissionPct: 0.2,
      slippagePct: 0.1,
    });
    expect(lowFee.assumptions.barsPerYear).toBe(52);
    expect(lowFee.assumptions.elapsedYears).toBeGreaterThan(4.5);
    expect(withFee.finalCapital).toBeLessThanOrEqual(lowFee.finalCapital);
  });

  it("guards currency and large number formatters against NaN and Infinity", () => {
    expect(formatCurrency(NaN, "INR")).toBe("—");
    expect(formatCurrency(Infinity, "USD")).toBe("—");
    expect(formatCurrency(null, "INR")).toBe("—");
    expect(formatLargeNumber(0, "INR")).toBe("—");
    expect(formatLargeNumber(NaN, "USD")).toBe("—");
  });

  it("computes Portfolio X-Ray weights, HHI, and stress scenarios accurately", () => {
    const sample = SAMPLE_PORTFOLIO_HOLDINGS.map((h, i) => ({
      ...h,
      id: `s-${i}`,
      user_id: "test",
    }));
    const xray = analyzePortfolioXRay(sample);
    expect(xray.holdingsCount).toBe(6);
    expect(xray.totalCurrent).toBeGreaterThan(0);
    const totalWeight = xray.breakdown.reduce((acc, b) => acc + b.weightPct, 0);
    expect(Math.round(totalWeight)).toBe(100);
    expect(xray.hhi).toBeGreaterThan(1000);
    expect(xray.hhi).toBeLessThanOrEqual(10000);
    expect(xray.stressScenarios).toHaveLength(3);
  });

  it("sanitizes CSV formula injection and rejects invalid rows", () => {
    const csv = "symbol,quantity,avg_price,exchange\n=RELIANCE,10,1250,NSE\nBAD,-5,100,NSE\nTCS,5,3800,NSE";
    const parsed = parseValidatedPortfolioCsv(csv);
    expect(parsed.validRows).toHaveLength(2);
    expect(parsed.validRows[0].symbol).toBe("RELIANCE");
    expect(parsed.errors).toHaveLength(1);
  });

  it("matches known analytical values for Portfolio X-Ray equal-weight 2-stock basket", () => {
    const xray = analyzePortfolioXRay([
      {
        id: "1",
        user_id: "u",
        symbol: "TCS",
        name: "TCS",
        exchange: "NSE",
        quantity: 10,
        avg_price: 100,
        current_price: 150,
        purchased_at: "2024-01-01T00:00:00Z",
      },
      {
        id: "2",
        user_id: "u",
        symbol: "RELIANCE",
        name: "Reliance",
        exchange: "NSE",
        quantity: 10,
        avg_price: 100,
        current_price: 150,
        purchased_at: "2024-01-01T00:00:00Z",
      },
    ]);
    expect(xray.totalInvested).toBe(2000);
    expect(xray.totalCurrent).toBe(3000);
    expect(xray.totalPnl).toBe(1000);
    expect(xray.totalPnlPct).toBe(50);
    expect(xray.hhi).toBe(5000);
    expect(xray.diversificationLabel).toBe("Concentrated");
  });

  it("includes expanded Nifty 500 constituents in local catalog search", () => {
    const hal = searchLocalCatalog("HAL");
    const dixon = searchLocalCatalog("DIXON");
    const trent = searchLocalCatalog("TRENT");
    expect(hal.some((r) => r.symbol === "HAL")).toBe(true);
    expect(dixon.some((r) => r.symbol === "DIXON")).toBe(true);
    expect(trent.some((r) => r.symbol === "TRENT")).toBe(true);
  });

  it("formats signed percentages and multi-currency symbols without +- bugs", () => {
    expect(formatSignedPct(-13.33)).toBe("-13.33%");
    expect(formatSignedPct(12.3)).toBe("+12.30%");
    expect(formatSignedPct(0)).toBe("0.00%");
    expect(formatSignedPct(null)).toBe("—");
    expect(currencySymbol("USD")).toBe("$");
    expect(currencySymbol("INR")).toBe("₹");
  });

  it("preserves default simulator corpus and computes exact effective -18% Year-1 shock", () => {
    const defaultSeries = simulateScenarios(100_000, 15_000, 10, 12, 6, 18, 8);
    const last = defaultSeries[defaultSeries.length - 1];
    expect(last.invested).toBe(1_900_000);
    expect(last.baseNominal).toBe(3_815_125);
    expect(last.baseReal).toBe(2_130_346);
    expect(computeRequiredMonthlySip(5_000_000, 100_000, 10, 12)).toBe(20_100);

    const shockOnly = simulateScenarios(100_000, 0, 1, 12, 6, 18, 8);
    expect(shockOnly[0].adverseNominal).toBe(82_000);
  });

  it("reports Insufficient Data for empty portfolio and Single-Stock for 1 holding", () => {
    const empty = analyzePortfolioXRay([]);
    expect(empty.diversificationLabel).toBe("Insufficient Data");
    expect(empty.hhi).toBe(0);

    const single = analyzePortfolioXRay([
      {
        id: "1",
        user_id: "u",
        symbol: "TCS",
        name: "TCS",
        exchange: "NSE",
        quantity: 10,
        avg_price: 3000,
        current_price: 3500,
        purchased_at: "2024-01-01T00:00:00Z",
      },
    ]);
    expect(single.diversificationLabel).toBe("Single-Stock");
    expect(single.hhi).toBe(10000);
  });

  it("eliminates backtest look-ahead bias (fills at next-bar open and honors conservative SL tie-break)", () => {
    // Craft 40 bars: flat/rising then sharp crossover, with distinct Open vs Close on entry bar
    const bars: PricePoint[] = [];
    const baseTs = Date.UTC(2025, 0, 1);
    for (let i = 0; i < 45; i++) {
      const d = new Date(baseTs + i * 86400 * 1000).toISOString().slice(0, 10);
      // Warmup steady decline to i=28, then sharp rally at i=29 close triggers crossover for i=30 open
      const close = i < 29 ? 100 - i * 0.2 : 100 + (i - 28) * 3;
      const open = i === 30 ? close + 5 : close - 0.5;
      // On i=31, both high (+15%) and low (-15%) breach SL/TP inside same candle -> conservative SL must win
      const high = i === 31 ? open * 1.2 : close + 0.5;
      const low = i === 31 ? open * 0.8 : close - 0.5;
      bars.push({
        date: d,
        timestamp: Date.parse(d),
        open,
        high,
        low,
        close,
        volume: 100_000,
      });
    }

    const res = runBacktest(bars, {
      name: "No Lookahead Check",
      type: "ma-cross",
      fastPeriod: 5,
      slowPeriod: 15,
      rsiOversold: 30,
      rsiOverbought: 70,
      stopLossPct: 3,
      takeProfitPct: 6,
      initialCapital: 100_000,
      commissionPct: 0,
      slippagePct: 0,
    });

    expect(res.assumptions.executionModel).toMatch(/Next-bar open/);
    if (res.trades.length > 0) {
      const first = res.trades[0];
      const entryBar = bars.find((b) => b.date === first.entryDate)!;
      // Entry price must match bar's OPEN (never same-bar close)
      expect(first.entryPrice).toBeCloseTo(entryBar.open, 1);
      // If a trade hits both SL and TP on bar 31, conservative policy picks STOP_LOSS
      const tieTrade = res.trades.find((t) => t.exitDate === bars[31].date);
      if (tieTrade) {
        expect(tieTrade.reason).toBe("STOP_LOSS");
      }
    }
  });

  it("provides complete structured explanations for all core financial metrics", () => {
    const required = [
      "P/E",
      "P/B",
      "EPS",
      "ROE",
      "ROCE",
      "Market Cap",
      "Debt-to-Equity",
      "Revenue Growth",
      "Profit Margins",
      "Dividend Yield",
      "CAGR",
      "Volatility",
      "Beta",
      "Sharpe Ratio",
      "Sortino Ratio",
      "Max Drawdown",
      "RSI",
      "MACD",
      "Moving Averages",
      "HHI",
      "Correlation",
      "Covariance",
      "Alpha",
      "Portfolio Weights",
    ];
    for (const term of required) {
      const entry = GLOSSARY_LIBRARY[term];
      expect(entry, `Missing glossary entry for ${term}`).toBeDefined();
      expect(entry.summary.length).toBeGreaterThan(10);
      expect(entry.formula.length).toBeGreaterThan(2);
      expect(entry.whyItMatters.length).toBeGreaterThan(10);
      expect(entry.limitations.length).toBeGreaterThan(10);
      expect(entry.nextStep.length).toBeGreaterThan(10);
    }
  });

  it("generates accurate plain-English portfolio narratives for empty and sample portfolios", () => {
    const emptyXray = analyzePortfolioXRay([]);
    const emptyNarrative = buildPortfolioNarrative(emptyXray);
    expect(emptyNarrative[0]).toContain("haven't added any investments yet");

    const sample = SAMPLE_PORTFOLIO_HOLDINGS.map((h, i) => ({
      ...h,
      id: `s-${i}`,
      user_id: "test",
    }));
    const sampleXray = analyzePortfolioXRay(sample);
    const sampleNarrative = buildPortfolioNarrative(sampleXray);
    expect(sampleNarrative.some((line) => line.includes("6 companies"))).toBe(true);
    expect(sampleNarrative.some((line) => line.includes("of every ₹100 invested"))).toBe(true);
  });

  it("defaults ExperienceMode to guided and persists mode switches safely", () => {
    expect(getStoredExperienceMode()).toBe("guided");
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
    };
    try {
      expect(getStoredExperienceMode()).toBe("guided");
      setStoredExperienceMode("advanced");
      expect(store.get(EXPERIENCE_MODE_STORAGE_KEY)).toBe("advanced");
      expect(getStoredExperienceMode()).toBe("advanced");
      setStoredExperienceMode("guided");
      expect(getStoredExperienceMode()).toBe("guided");
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
});
