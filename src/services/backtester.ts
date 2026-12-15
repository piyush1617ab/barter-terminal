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
}

export interface TradeLog {
  id: number;
  type: "BUY" | "SELL";
  entryDate: string;
  entryPrice: number;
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
        const pnlPct = ((currentPrice - currentTrade.entryPrice) / currentTrade.entryPrice) * 100;

        let exitReason: "STOP_LOSS" | "TAKE_PROFIT" | "SIGNAL_EXIT" | null = null;
        if (params.stopLossPct > 0 && pnlPct <= -params.stopLossPct) {
          exitReason = "STOP_LOSS";
        } else if (params.takeProfitPct > 0 && pnlPct >= params.takeProfitPct) {
          exitReason = "TAKE_PROFIT";
        }

        if (exitReason) {
          cash = shares * currentPrice;
          currentTrade.exitDate = currentDate;
          currentTrade.exitPrice = currentPrice;
          currentTrade.returnPct = pnlPct;
          currentTrade.profitOrLoss = cash - (shares * currentTrade.entryPrice);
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
        cash = shares * currentPrice;
        currentTrade.exitDate = currentDate;
        currentTrade.exitPrice = currentPrice;
        currentTrade.returnPct = ((currentPrice - currentTrade.entryPrice) / currentTrade.entryPrice) * 100;
        currentTrade.profitOrLoss = cash - (shares * currentTrade.entryPrice);
        currentTrade.status = "CLOSED";
        currentTrade.reason = "SIGNAL_EXIT";
        shares = 0;
      }
    }

    // Execute Buy Signal (All-in simple position sizing for demonstration)
    if (buySignal && shares === 0 && cash > 0) {
      shares = cash / currentPrice;
      cash = 0;
      trades.push({
        id: tradeCounter++,
        type: "BUY",
        entryDate: currentDate,
        entryPrice: currentPrice,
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
      cash = shares * lastBar.close;
      currentTrade.exitDate = lastBar.date;
      currentTrade.exitPrice = lastBar.close;
      currentTrade.returnPct = ((lastBar.close - currentTrade.entryPrice) / currentTrade.entryPrice) * 100;
      currentTrade.profitOrLoss = cash - (shares * currentTrade.entryPrice);
      currentTrade.status = "CLOSED";
      currentTrade.reason = "END_OF_DATA";
      shares = 0;
    }
  }

  const finalCapital = equityCurve[equityCurve.length - 1].strategyValue;
  const totalReturnPct = ((finalCapital - params.initialCapital) / params.initialCapital) * 100;
  const benchmarkReturnPct =
    ((equityCurve[equityCurve.length - 1].benchmarkValue - params.initialCapital) / params.initialCapital) * 100;

  // Annualized metrics (assuming 252 trading days/year)
  const years = Math.max(n / 252, 0.2);
  const cagrPct = (Math.pow(finalCapital / params.initialCapital, 1 / years) - 1) * 100;

  // Daily returns for Sharpe & Sortino
  const dailyReturns: number[] = [];
  for (let i = 1; i < equityCurve.length; i++) {
    const prev = equityCurve[i - 1].strategyValue;
    const curr = equityCurve[i].strategyValue;
    dailyReturns.push((curr - prev) / (prev || 1));
  }

  const meanDailyReturn = dailyReturns.reduce((a, b) => a + b, 0) / (dailyReturns.length || 1);
  const stdDailyReturn = Math.sqrt(
    dailyReturns.reduce((acc, r) => acc + Math.pow(r - meanDailyReturn, 2), 0) / (dailyReturns.length || 1)
  );
  const downsideReturns = dailyReturns.filter((r) => r < 0);
  const downsideStd = Math.sqrt(
    downsideReturns.reduce((acc, r) => acc + Math.pow(r, 2), 0) / (downsideReturns.length || 1)
  );

  const riskFreeRateAnnual = 0.05; // 5% risk free
  const riskFreeDaily = riskFreeRateAnnual / 252;
  const sharpeRatio = stdDailyReturn > 0 ? ((meanDailyReturn - riskFreeDaily) / stdDailyReturn) * Math.sqrt(252) : 0;
  const sortinoRatio = downsideStd > 0 ? ((meanDailyReturn - riskFreeDaily) / downsideStd) * Math.sqrt(252) : 0;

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
