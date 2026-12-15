import type { PricePoint } from "./stocks.js";
import { calculateEMA, calculateSMA, calculateRSI, calculateBollingerBands } from "./technicalAnalysis.js";

export interface StrategyParams {
  name: string;
  type: "ma-cross" | "rsi-reversion" | "bb-breakout" | "momentum";
  fastPeriod: number;
  slowPeriod: number;
  rsiOversold: number;
  rsiOverbought: number;
  stopLossPct: number; // e.g. 3 for 3%
  takeProfitPct: number; // e.g. 6 for 6%
  initialCapital: number;
  commissionPct?: number; // e.g. 0.1 for 0.10% per side
  slippagePct?: number; // e.g. 0.05 for 0.05% per side
  positionSizePct?: number; // e.g. 100 for 100% of available capital
}

export interface TradeLog {
  id: number;
  type: "BUY" | "SELL";
  entryDate: string;
  entryPrice: number;
  entryCostBasis?: number;
  exitDate?: string;
  exitPrice?: number;
  returnPct?: number;
  profitOrLoss?: number;
  status: "OPEN" | "CLOSED";
  reason?: "TAKE_PROFIT" | "STOP_LOSS" | "SIGNAL_EXIT" | "END_OF_DATA";
}

export interface EquityPoint {
  date: string;
  strategyValue: number;
  benchmarkValue: number;
  cash: number;
  stockHoldingsValue: number;
  drawdownPct: number;
}

export interface BacktestResult {
  strategyName: string;
  initialCapital: number;
  finalCapital: number;
  totalReturnPct: number;
  benchmarkReturnPct: number;
  cagrPct: number;
  sharpeRatio: number;
  sortinoRatio: number;
  maxDrawdownPct: number;
  winRatePct: number;
  profitFactor: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  avgTradeReturnPct: number;
  reliabilityWarning: string | null;
  assumptions: {
    commissionPct: number;
    slippagePct: number;
    positionSizePct: number;
    barsPerYear: number;
    elapsedYears: number;
  };
  equityCurve: EquityPoint[];
  trades: TradeLog[];
}

export function runBacktest(
  points: PricePoint[],
  params: StrategyParams
): BacktestResult {
  if (points.length < 30) {
    throw new Error("Insufficient data for backtesting (requires at least 30 historical bars).");
  }

  const closes = points.map((p) => p.close);
  const dates = points.map((p) => p.date);
  const n = points.length;

  // Pre-calculate indicators
  const fastMA = calculateEMA(closes, params.fastPeriod);
  const slowMA = calculateEMA(closes, params.slowPeriod);
  const rsi = calculateRSI(closes, 14);
  const bb = calculateBollingerBands(closes, 20, 2);

  const commissionRate = Math.max(0, (params.commissionPct ?? 0.1) / 100);
  const slippageRate = Math.max(0, (params.slippagePct ?? 0.05) / 100);
  const positionFraction = Math.min(1, Math.max(0.05, (params.positionSizePct ?? 100) / 100));

  let cash = params.initialCapital;
  let shares = 0;
  let peakCapital = params.initialCapital;
  let maxDrawdown = 0;

  const trades: TradeLog[] = [];
  const equityCurve: EquityPoint[] = [];

  const benchmarkStartPrice = closes[0];
  let tradeCounter = 1;

  for (let i = 0; i < n; i++) {
    const currentPrice = closes[i];
    const currentDate = dates[i];

    // Check open trade for Stop Loss or Take Profit
    if (shares > 0 && trades.length > 0) {
      const currentTrade = trades[trades.length - 1];
      if (currentTrade.status === "OPEN") {
        const grossPnlPct = ((currentPrice - currentTrade.entryPrice) / currentTrade.entryPrice) * 100;

        let exitReason: "STOP_LOSS" | "TAKE_PROFIT" | "SIGNAL_EXIT" | null = null;
        if (params.stopLossPct > 0 && grossPnlPct <= -params.stopLossPct) {
          exitReason = "STOP_LOSS";
        } else if (params.takeProfitPct > 0 && grossPnlPct >= params.takeProfitPct) {
          exitReason = "TAKE_PROFIT";
        }

        if (exitReason) {
          const execExitPrice = currentPrice * (1 - slippageRate);
          const netProceeds = shares * execExitPrice * (1 - commissionRate);
          const costBasis = currentTrade.entryCostBasis ?? shares * currentTrade.entryPrice;
          cash += netProceeds;
          currentTrade.exitDate = currentDate;
          currentTrade.exitPrice = +execExitPrice.toFixed(2);
          currentTrade.profitOrLoss = +(netProceeds - costBasis).toFixed(2);
          currentTrade.returnPct = costBasis > 0 ? +(((netProceeds - costBasis) / costBasis) * 100).toFixed(2) : 0;
          currentTrade.status = "CLOSED";
          currentTrade.reason = exitReason;
          shares = 0;
        }
      }
    }

    // Determine Buy / Sell Signals based on Strategy Type
    let buySignal = false;
    let sellSignal = false;

    if (i >= Math.max(params.fastPeriod, params.slowPeriod, 25)) {
      if (params.type === "ma-cross") {
        // Fast crosses above slow
        if (fastMA[i - 1] <= slowMA[i - 1] && fastMA[i] > slowMA[i]) {
          buySignal = true;
        } else if (fastMA[i - 1] >= slowMA[i - 1] && fastMA[i] < slowMA[i]) {
          sellSignal = true;
        }
      } else if (params.type === "rsi-reversion") {
        // Buy oversold recovery, sell overbought
        if (rsi[i - 1] < params.rsiOversold && rsi[i] >= params.rsiOversold) {
          buySignal = true;
        } else if (rsi[i] > params.rsiOverbought) {
          sellSignal = true;
        }
      } else if (params.type === "bb-breakout") {
        // Buy when breaking upper band, sell when closing below middle
        if (closes[i - 1] <= bb.upper[i - 1] && closes[i] > bb.upper[i]) {
          buySignal = true;
        } else if (closes[i] < bb.middle[i]) {
          sellSignal = true;
        }
      } else {
        // Momentum trend
        if (fastMA[i] > slowMA[i] && rsi[i] > 50 && rsi[i] < 68) {
          buySignal = true;
        } else if (rsi[i] < 45 || fastMA[i] < slowMA[i]) {
          sellSignal = true;
        }
      }
    }

    // Execute Sell Signal
    if (sellSignal && shares > 0) {
      const currentTrade = trades[trades.length - 1];
      if (currentTrade && currentTrade.status === "OPEN") {
        const execExitPrice = currentPrice * (1 - slippageRate);
        const netProceeds = shares * execExitPrice * (1 - commissionRate);
        const costBasis = currentTrade.entryCostBasis ?? shares * currentTrade.entryPrice;
        cash += netProceeds;
        currentTrade.exitDate = currentDate;
        currentTrade.exitPrice = +execExitPrice.toFixed(2);
        currentTrade.profitOrLoss = +(netProceeds - costBasis).toFixed(2);
        currentTrade.returnPct = costBasis > 0 ? +(((netProceeds - costBasis) / costBasis) * 100).toFixed(2) : 0;
        currentTrade.status = "CLOSED";
        currentTrade.reason = "SIGNAL_EXIT";
        shares = 0;
      }
    }

    // Execute Buy Signal (configurable position sizing with commission & slippage)
    if (buySignal && shares === 0 && cash > 0) {
      const alloc = cash * positionFraction;
      const execEntryPrice = currentPrice * (1 + slippageRate);
      const netInvested = alloc / (1 + commissionRate);
      shares = netInvested / execEntryPrice;
      cash -= alloc;
      trades.push({
        id: tradeCounter++,
        type: "BUY",
        entryDate: currentDate,
        entryPrice: +execEntryPrice.toFixed(2),
        entryCostBasis: alloc,
        status: "OPEN",
      });
    }

    // Portfolio Valuation on day i
    const totalVal = cash + (shares * currentPrice);
    if (totalVal > peakCapital) {
      peakCapital = totalVal;
    }
    const currentDrawdown = peakCapital > 0 ? ((peakCapital - totalVal) / peakCapital) * 100 : 0;
    if (currentDrawdown > maxDrawdown) {
      maxDrawdown = currentDrawdown;
    }

    const benchmarkVal = params.initialCapital * (currentPrice / benchmarkStartPrice);

    equityCurve.push({
      date: currentDate,
      strategyValue: Math.round(totalVal),
      benchmarkValue: Math.round(benchmarkVal),
      cash: Math.round(cash),
      stockHoldingsValue: Math.round(shares * currentPrice),
      drawdownPct: +currentDrawdown.toFixed(2),
    });
  }

  // Close any open trade on the last bar
  if (shares > 0 && trades.length > 0) {
    const lastBar = points[n - 1];
    const currentTrade = trades[trades.length - 1];
    if (currentTrade.status === "OPEN") {
      const execExitPrice = lastBar.close * (1 - slippageRate);
      const netProceeds = shares * execExitPrice * (1 - commissionRate);
      const costBasis = currentTrade.entryCostBasis ?? shares * currentTrade.entryPrice;
      cash += netProceeds;
      currentTrade.exitDate = lastBar.date;
      currentTrade.exitPrice = +execExitPrice.toFixed(2);
      currentTrade.profitOrLoss = +(netProceeds - costBasis).toFixed(2);
      currentTrade.returnPct = costBasis > 0 ? +(((netProceeds - costBasis) / costBasis) * 100).toFixed(2) : 0;
      currentTrade.status = "CLOSED";
      currentTrade.reason = "END_OF_DATA";
      shares = 0;
    }
  }

  const finalCapital = equityCurve[equityCurve.length - 1].strategyValue;
  const totalReturnPct = ((finalCapital - params.initialCapital) / params.initialCapital) * 100;
  const benchmarkReturnPct =
    ((equityCurve[equityCurve.length - 1].benchmarkValue - params.initialCapital) / params.initialCapital) * 100;

  // Actual elapsed calendar years from timestamps/dates for accurate CAGR
  const startMs = new Date(points[0].date).getTime();
  const endMs = new Date(points[n - 1].date).getTime();
  const elapsedDays = Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs
    ? (endMs - startMs) / (1000 * 60 * 60 * 24)
    : (n / 252) * 365.25;
  const years = Math.max(elapsedDays / 365.25, 1 / 52);
  const cagrPct =
    finalCapital > 0 && params.initialCapital > 0
      ? (Math.pow(finalCapital / params.initialCapital, 1 / years) - 1) * 100
      : -100;

  // Detect bar frequency for annualization (daily ~252 vs weekly ~52)
  const avgCalendarStep = n > 1 ? elapsedDays / (n - 1) : 1.45;
  const barsPerYear = avgCalendarStep >= 5 ? 52 : 252;

  // Bar returns for Sharpe & Sortino
  const dailyReturns: number[] = [];
  for (let i = 1; i < equityCurve.length; i++) {
    const prev = equityCurve[i - 1].strategyValue;
    const curr = equityCurve[i].strategyValue;
    dailyReturns.push((curr - prev) / (prev || 1));
  }

  const meanDailyReturn = dailyReturns.reduce((a, b) => a + b, 0) / (dailyReturns.length || 1);
  const stdDailyReturn = Math.sqrt(
    dailyReturns.reduce((acc, r) => acc + Math.pow(r - meanDailyReturn, 2), 0) / Math.max(1, dailyReturns.length - 1)
  );
  const downsideReturns = dailyReturns.filter((r) => r < 0);
  const downsideStd = Math.sqrt(
    downsideReturns.reduce((acc, r) => acc + Math.pow(r, 2), 0) / Math.max(1, dailyReturns.length)
  );

  const riskFreeRateAnnual = 0.05; // 5% risk free
  const riskFreePerBar = riskFreeRateAnnual / barsPerYear;
  const sharpeRatio = stdDailyReturn > 0 ? ((meanDailyReturn - riskFreePerBar) / stdDailyReturn) * Math.sqrt(barsPerYear) : 0;
  const sortinoRatio = downsideStd > 0 ? ((meanDailyReturn - riskFreePerBar) / downsideStd) * Math.sqrt(barsPerYear) : 0;

  const closedTrades = trades.filter((t) => t.status === "CLOSED" && t.returnPct !== undefined);
  const winningTrades = closedTrades.filter((t) => (t.returnPct ?? 0) > 0);
  const losingTrades = closedTrades.filter((t) => (t.returnPct ?? 0) <= 0);
  const winRatePct = closedTrades.length > 0 ? (winningTrades.length / closedTrades.length) * 100 : 0;

  const grossProfit = winningTrades.reduce((acc, t) => acc + (t.profitOrLoss ?? 0), 0);
  const grossLoss = Math.abs(losingTrades.reduce((acc, t) => acc + (t.profitOrLoss ?? 0), 0));
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99 : 0;

  const avgTradeReturnPct =
    closedTrades.length > 0
      ? closedTrades.reduce((acc, t) => acc + (t.returnPct ?? 0), 0) / closedTrades.length
      : 0;

  const reliabilityWarning =
    closedTrades.length < 5
      ? `Low statistical reliability: only ${closedTrades.length} closed trade${closedTrades.length === 1 ? "" : "s"} in sample.`
      : closedTrades.length < 10
        ? `Small sample size (${closedTrades.length} trades). Interpret Sharpe and win rate with caution.`
        : null;

  return {
    strategyName: params.name,
    initialCapital: params.initialCapital,
    finalCapital,
    totalReturnPct: +totalReturnPct.toFixed(2),
    benchmarkReturnPct: +benchmarkReturnPct.toFixed(2),
    cagrPct: +cagrPct.toFixed(2),
    sharpeRatio: +sharpeRatio.toFixed(2),
    sortinoRatio: +sortinoRatio.toFixed(2),
    maxDrawdownPct: +maxDrawdown.toFixed(2),
    winRatePct: +winRatePct.toFixed(1),
    profitFactor: +profitFactor.toFixed(2),
    totalTrades: closedTrades.length,
    winningTrades: winningTrades.length,
    losingTrades: losingTrades.length,
    avgTradeReturnPct: +avgTradeReturnPct.toFixed(2),
    reliabilityWarning,
    assumptions: {
      commissionPct: +(commissionRate * 100).toFixed(3),
      slippagePct: +(slippageRate * 100).toFixed(3),
      positionSizePct: +(positionFraction * 100).toFixed(0),
      barsPerYear,
      elapsedYears: +years.toFixed(2),
    },
    equityCurve,
    trades,
  };
}

export interface SweepRow {
  label: string;
  fastPeriod: number;
  slowPeriod: number;
  rsiOversold: number;
  rsiOverbought: number;
  totalReturnPct: number;
  cagrPct: number;
  sharpeRatio: number;
  maxDrawdownPct: number;
  winRatePct: number;
  totalTrades: number;
}

export interface WalkForwardFold {
  fold: number;
  inSampleRange: string;
  outSampleRange: string;
  bestParamsLabel: string;
  isSharpe: number;
  oosReturnPct: number;
  oosSharpe: number;
  oosMaxDrawdownPct: number;
  oosTrades: number;
}

export interface WalkForwardResult {
  folds: WalkForwardFold[];
  avgIsSharpe: number;
  avgOosSharpe: number;
  cumulativeOosReturnPct: number;
  efficiencyRatio: number;
}

export function runParameterSweep(
  points: PricePoint[],
  baseParams: StrategyParams
): SweepRow[] {
  if (points.length < 40) return [];
  const rows: SweepRow[] = [];

  if (baseParams.type === "rsi-reversion") {
    const oversoldGrid = [25, 30, 35, 40];
    const overboughtGrid = [65, 70, 75, 80];
    for (const os of oversoldGrid) {
      for (const ob of overboughtGrid) {
        const res = runBacktest(points, {
          ...baseParams,
          rsiOversold: os,
          rsiOverbought: ob,
          name: `RSI ${os}/${ob}`,
        });
        rows.push({
          label: `RSI ${os} / ${ob}`,
          fastPeriod: baseParams.fastPeriod,
          slowPeriod: baseParams.slowPeriod,
          rsiOversold: os,
          rsiOverbought: ob,
          totalReturnPct: res.totalReturnPct,
          cagrPct: res.cagrPct,
          sharpeRatio: res.sharpeRatio,
          maxDrawdownPct: res.maxDrawdownPct,
          winRatePct: res.winRatePct,
          totalTrades: res.totalTrades,
        });
      }
    }
  } else {
    const fastGrid = [5, 9, 12, 15];
    const slowGrid = [21, 34, 50, 89];
    for (const fast of fastGrid) {
      for (const slow of slowGrid) {
        if (fast >= slow) continue;
        const res = runBacktest(points, {
          ...baseParams,
          fastPeriod: fast,
          slowPeriod: slow,
          name: `EMA ${fast}/${slow}`,
        });
        rows.push({
          label: `EMA ${fast} / ${slow}`,
          fastPeriod: fast,
          slowPeriod: slow,
          rsiOversold: baseParams.rsiOversold,
          rsiOverbought: baseParams.rsiOverbought,
          totalReturnPct: res.totalReturnPct,
          cagrPct: res.cagrPct,
          sharpeRatio: res.sharpeRatio,
          maxDrawdownPct: res.maxDrawdownPct,
          winRatePct: res.winRatePct,
          totalTrades: res.totalTrades,
        });
      }
    }
  }

  return rows.sort((a, b) => b.sharpeRatio - a.sharpeRatio);
}

export function runWalkForwardOptimization(
  points: PricePoint[],
  baseParams: StrategyParams,
  numFolds = 4
): WalkForwardResult {
  if (points.length < 160) {
    throw new Error("Walk-forward optimization requires at least 160 historical bars.");
  }

  const foldSize = Math.floor(points.length / (numFolds + 1));
  const isWindow = Math.max(80, foldSize * 2);
  const oosWindow = Math.max(35, foldSize);

  const folds: WalkForwardFold[] = [];
  let compoundedOos = 1;

  for (let f = 0; f < numFolds; f++) {
    const isStart = f * Math.floor((points.length - isWindow - oosWindow) / Math.max(1, numFolds - 1));
    const isEnd = isStart + isWindow;
    const oosStart = isEnd;
    const oosEnd = Math.min(points.length, oosStart + oosWindow);
    if (oosEnd - oosStart < 30) break;

    const isSlice = points.slice(isStart, isEnd);
    const oosSlice = points.slice(oosStart, oosEnd);

    const sweep = runParameterSweep(isSlice, baseParams);
    const best = sweep[0];
    if (!best) continue;

    const oosRes = runBacktest(oosSlice, {
      ...baseParams,
      fastPeriod: best.fastPeriod,
      slowPeriod: best.slowPeriod,
      rsiOversold: best.rsiOversold,
      rsiOverbought: best.rsiOverbought,
      name: best.label,
    });

    compoundedOos *= 1 + oosRes.totalReturnPct / 100;
    folds.push({
      fold: f + 1,
      inSampleRange: `${isSlice[0].date} → ${isSlice[isSlice.length - 1].date}`,
      outSampleRange: `${oosSlice[0].date} → ${oosSlice[oosSlice.length - 1].date}`,
      bestParamsLabel: best.label,
      isSharpe: best.sharpeRatio,
      oosReturnPct: oosRes.totalReturnPct,
      oosSharpe: oosRes.sharpeRatio,
      oosMaxDrawdownPct: oosRes.maxDrawdownPct,
      oosTrades: oosRes.totalTrades,
    });
  }

  const avgIsSharpe =
    folds.length > 0 ? +(folds.reduce((a, f) => a + f.isSharpe, 0) / folds.length).toFixed(2) : 0;
  const avgOosSharpe =
    folds.length > 0 ? +(folds.reduce((a, f) => a + f.oosSharpe, 0) / folds.length).toFixed(2) : 0;
  const cumulativeOosReturnPct = +((compoundedOos - 1) * 100).toFixed(2);
  const efficiencyRatio =
    avgIsSharpe > 0 ? +Math.max(0, avgOosSharpe / avgIsSharpe).toFixed(2) : 0;

  return {
    folds,
    avgIsSharpe,
    avgOosSharpe,
    cumulativeOosReturnPct,
    efficiencyRatio,
  };
}
