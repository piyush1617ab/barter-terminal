import type { PricePoint } from "./stocks.js";

export interface TechnicalIndicators {
  sma20: number[];
  sma50: number[];
  sma200: number[];
  ema9: number[];
  ema21: number[];
  ema50: number[];
  ema200: number[];
  rsi14: number[];
  macd: {
    macdLine: number[];
    signalLine: number[];
    histogram: number[];
  };
  bollingerBands: {
    upper: number[];
    middle: number[];
    lower: number[];
    bandwidth: number[];
  };
  stochastic: {
    k: number[];
    d: number[];
  };
  atr14: number[];
}

export interface DetectedPattern {
  id: string;
  name: string;
  type: "bullish" | "bearish" | "neutral";
  category: "candlestick" | "momentum" | "trend" | "volatility";
  confidence: number; // 0 - 100
  description: string;
  actionableHint: string;
  date: string;
  price: number;
}

// ─────────────────────────────────────────────────────────────
// Calculation Math Helpers
// ─────────────────────────────────────────────────────────────

export function calculateSMA(data: number[], period: number): number[] {
  const result: number[] = new Array(data.length).fill(NaN);
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    sum += data[i];
    if (i >= period) {
      sum -= data[i - period];
    }
    if (i >= period - 1) {
      result[i] = sum / period;
    }
  }
  return result;
}

export function calculateEMA(data: number[], period: number): number[] {
  const result: number[] = new Array(data.length).fill(NaN);
  const k = 2 / (period + 1);
  let ema = 0;

  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      continue;
    }
    if (i === period - 1) {
      let sum = 0;
      for (let j = 0; j < period; j++) sum += data[j];
      ema = sum / period;
      result[i] = ema;
    } else {
      ema = data[i] * k + ema * (1 - k);
      result[i] = ema;
    }
  }
  return result;
}

export function calculateRSI(closes: number[], period = 14): number[] {
  const result: number[] = new Array(closes.length).fill(NaN);
  if (closes.length < period + 1) return result;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  result[period] = 100 - 100 / (1 + (avgGain / (avgLoss || 0.00001)));

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    const rs = avgGain / (avgLoss || 0.00001);
    result[i] = 100 - 100 / (1 + rs);
  }

  return result;
}

export function calculateMACD(
  closes: number[],
  fast = 12,
  slow = 26,
  signalPeriod = 9
) {
  const fastEMA = calculateEMA(closes, fast);
  const slowEMA = calculateEMA(closes, slow);

  const macdLine: number[] = new Array(closes.length).fill(NaN);
  for (let i = 0; i < closes.length; i++) {
    if (!isNaN(fastEMA[i]) && !isNaN(slowEMA[i])) {
      macdLine[i] = fastEMA[i] - slowEMA[i];
    }
  }

  // Filter valid macdLine values for signal calculation
  const validMacdStart = macdLine.findIndex((v) => !isNaN(v));
  const validMacd = macdLine.slice(validMacdStart);
  const signalSlice = calculateEMA(validMacd, signalPeriod);

  const signalLine: number[] = new Array(closes.length).fill(NaN);
  const histogram: number[] = new Array(closes.length).fill(NaN);

  for (let i = 0; i < closes.length; i++) {
    if (i >= validMacdStart) {
      const idx = i - validMacdStart;
      signalLine[i] = signalSlice[idx];
      if (!isNaN(macdLine[i]) && !isNaN(signalLine[i])) {
        histogram[i] = macdLine[i] - signalLine[i];
      }
    }
  }

  return { macdLine, signalLine, histogram };
}

export function calculateBollingerBands(
  closes: number[],
  period = 20,
  stdDevMultiplier = 2
) {
  const sma = calculateSMA(closes, period);
  const upper: number[] = new Array(closes.length).fill(NaN);
  const lower: number[] = new Array(closes.length).fill(NaN);
  const bandwidth: number[] = new Array(closes.length).fill(NaN);

  for (let i = period - 1; i < closes.length; i++) {
    const slice = closes.slice(i - period + 1, i + 1);
    const mean = sma[i];
    const variance =
      slice.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / period;
    const stdDev = Math.sqrt(variance);

    upper[i] = mean + stdDevMultiplier * stdDev;
    lower[i] = mean - stdDevMultiplier * stdDev;
    bandwidth[i] = mean !== 0 ? ((upper[i] - lower[i]) / mean) * 100 : 0;
  }

  return { upper, middle: sma, lower, bandwidth };
}

export function calculateStochastic(
  highs: number[],
  lows: number[],
  closes: number[],
  kPeriod = 14,
  dPeriod = 3
) {
  const rawK: number[] = new Array(closes.length).fill(NaN);

  for (let i = kPeriod - 1; i < closes.length; i++) {
    const highSlice = highs.slice(i - kPeriod + 1, i + 1);
    const lowSlice = lows.slice(i - kPeriod + 1, i + 1);
    const maxHigh = Math.max(...highSlice);
    const minLow = Math.min(...lowSlice);

    const range = maxHigh - minLow;
    rawK[i] = range === 0 ? 50 : ((closes[i] - minLow) / range) * 100;
  }

  const d = calculateSMA(rawK.map((v) => (isNaN(v) ? 0 : v)), dPeriod);

  return { k: rawK, d };
}

export function calculateATR(
  highs: number[],
  lows: number[],
  closes: number[],
  period = 14
): number[] {
  const atr: number[] = new Array(closes.length).fill(NaN);
  if (closes.length < 2) return atr;

  const tr: number[] = [highs[0] - lows[0]];
  for (let i = 1; i < closes.length; i++) {
    const highLow = highs[i] - lows[i];
    const highPrevClose = Math.abs(highs[i] - closes[i - 1]);
    const lowPrevClose = Math.abs(lows[i] - closes[i - 1]);
    tr.push(Math.max(highLow, highPrevClose, lowPrevClose));
  }

  return calculateEMA(tr, period);
}

// ─────────────────────────────────────────────────────────────
// Unified Technical Suite Generator
// ─────────────────────────────────────────────────────────────

export function computeAllIndicators(points: PricePoint[]): TechnicalIndicators {
  const closes = points.map((p) => p.close);
  const highs = points.map((p) => p.high);
  const lows = points.map((p) => p.low);

  return {
    sma20: calculateSMA(closes, 20),
    sma50: calculateSMA(closes, 50),
    sma200: calculateSMA(closes, 200),
    ema9: calculateEMA(closes, 9),
    ema21: calculateEMA(closes, 21),
    ema50: calculateEMA(closes, 50),
    ema200: calculateEMA(closes, 200),
    rsi14: calculateRSI(closes, 14),
    macd: calculateMACD(closes, 12, 26, 9),
    bollingerBands: calculateBollingerBands(closes, 20, 2),
    stochastic: calculateStochastic(highs, lows, closes, 14, 3),
    atr14: calculateATR(highs, lows, closes, 14),
  };
}

// ─────────────────────────────────────────────────────────────
// Pattern Detection Engine
// ─────────────────────────────────────────────────────────────

export function detectTechnicalPatterns(
  points: PricePoint[],
  indicators?: TechnicalIndicators
): DetectedPattern[] {
  if (points.length < 5) return [];

  const ind = indicators ?? computeAllIndicators(points);
  const n = points.length;
  const curr = points[n - 1];
  const prev = points[n - 2];
  const prev2 = points[n - 3];
  const patterns: DetectedPattern[] = [];

  const currBody = Math.abs(curr.close - curr.open);
  const currRange = curr.high - curr.low;
  const prevBody = Math.abs(prev.close - prev.open);

  // 1. Bullish Engulfing
  if (
    prev.close < prev.open && // prev red
    curr.close > curr.open && // curr green
    curr.open <= prev.close &&
    curr.close >= prev.open &&
    currBody > prevBody * 1.1
  ) {
    patterns.push({
      id: "bullish-engulfing",
      name: "Bullish Engulfing",
      type: "bullish",
      category: "candlestick",
      confidence: 85,
      description: "Strong green candle completely enveloped the preceding red candle, signaling buyers taking control.",
      actionableHint: "Look for volume confirmation; often precedes an upward trend reversal.",
      date: curr.date,
      price: curr.close,
    });
  }

  // 2. Bearish Engulfing
  if (
    prev.close > prev.open && // prev green
    curr.close < curr.open && // curr red
    curr.open >= prev.close &&
    curr.close <= prev.open &&
    currBody > prevBody * 1.1
  ) {
    patterns.push({
      id: "bearish-engulfing",
      name: "Bearish Engulfing",
      type: "bearish",
      category: "candlestick",
      confidence: 85,
      description: "Aggressive red candle engulfed the prior green candle, indicating intense selling pressure.",
      actionableHint: "Watch support levels; consider tightening stop losses if long.",
      date: curr.date,
      price: curr.close,
    });
  }

  // 3. Hammer (Bullish Reversal)
  const lowerShadow = Math.min(curr.open, curr.close) - curr.low;
  const upperShadow = curr.high - Math.max(curr.open, curr.close);
  if (
    lowerShadow >= 2 * currBody &&
    upperShadow <= 0.2 * currBody &&
    currRange > 0
  ) {
    patterns.push({
      id: "hammer",
      name: "Hammer Candlestick",
      type: "bullish",
      category: "candlestick",
      confidence: 78,
      description: "Long lower shadow indicates sellers pushed price sharply down but buyers strongly rejected lower levels.",
      actionableHint: "Bullish reversal sign if confirmed by following candle opening higher.",
      date: curr.date,
      price: curr.close,
    });
  }

  // 4. Shooting Star (Bearish Reversal)
  if (
    upperShadow >= 2 * currBody &&
    lowerShadow <= 0.2 * currBody &&
    currRange > 0
  ) {
    patterns.push({
      id: "shooting-star",
      name: "Shooting Star",
      type: "bearish",
      category: "candlestick",
      confidence: 78,
      description: "Long upper wick shows price rallied intraday but suffered rejection into the close.",
      actionableHint: "Bearish signal near resistance zones; caution on long positions.",
      date: curr.date,
      price: curr.close,
    });
  }

  // 5. Doji (Indecision)
  if (currRange > 0 && currBody / currRange < 0.1) {
    patterns.push({
      id: "doji",
      name: "Doji Candlestick",
      type: "neutral",
      category: "candlestick",
      confidence: 70,
      description: "Open and Close prices are nearly identical, showing complete equilibrium between bulls and bears.",
      actionableHint: "Represents impending volatility expansion or trend exhaustion.",
      date: curr.date,
      price: curr.close,
    });
  }

  // 6. Golden Cross / Death Cross
  const ma50Curr = ind.sma50[n - 1];
  const ma50Prev = ind.sma50[n - 2];
  const ma200Curr = ind.sma200[n - 1];
  const ma200Prev = ind.sma200[n - 2];

  if (!isNaN(ma50Curr) && !isNaN(ma200Curr)) {
    if (ma50Prev <= ma200Prev && ma50Curr > ma200Curr) {
      patterns.push({
        id: "golden-cross",
        name: "50/200 Golden Cross",
        type: "bullish",
        category: "trend",
        confidence: 90,
        description: "50-day Moving Average crossed above the 200-day Moving Average — a classic long-term bull market signal.",
        actionableHint: "Historically triggers multi-month institutional inflows.",
        date: curr.date,
        price: curr.close,
      });
    } else if (ma50Prev >= ma200Prev && ma50Curr < ma200Curr) {
      patterns.push({
        id: "death-cross",
        name: "50/200 Death Cross",
        type: "bearish",
        category: "trend",
        confidence: 90,
        description: "50-day Moving Average crossed below the 200-day Moving Average, signaling structural macro weakness.",
        actionableHint: "High probability of sustained downward drift or accumulation period.",
        date: curr.date,
        price: curr.close,
      });
    }
  }

  // 7. MACD Bullish / Bearish Crossover
  const macdCurr = ind.macd.macdLine[n - 1];
  const macdPrev = ind.macd.macdLine[n - 2];
  const sigCurr = ind.macd.signalLine[n - 1];
  const sigPrev = ind.macd.signalLine[n - 2];

  if (!isNaN(macdCurr) && !isNaN(sigCurr)) {
    if (macdPrev <= sigPrev && macdCurr > sigCurr) {
      patterns.push({
        id: "macd-bullish-cross",
        name: "MACD Bullish Crossover",
        type: "bullish",
        category: "momentum",
        confidence: 80,
        description: "MACD line crossed above the signal line, indicating accelerating upward momentum.",
        actionableHint: "Favors momentum-based long entries if confirmed by volume.",
        date: curr.date,
        price: curr.close,
      });
    } else if (macdPrev >= sigPrev && macdCurr < sigCurr) {
      patterns.push({
        id: "macd-bearish-cross",
        name: "MACD Bearish Crossover",
        type: "bearish",
        category: "momentum",
        confidence: 80,
        description: "MACD line crossed below the signal line, showing momentum shifting to bears.",
        actionableHint: "Caution advised; momentum is slowing down.",
        date: curr.date,
        price: curr.close,
      });
    }
  }

  // 8. RSI Extremes
  const rsiCurr = ind.rsi14[n - 1];
  if (!isNaN(rsiCurr)) {
    if (rsiCurr < 30) {
      patterns.push({
        id: "rsi-oversold",
        name: `RSI Oversold (${rsiCurr.toFixed(1)})`,
        type: "bullish",
        category: "momentum",
        confidence: 75,
        description: "RSI is in the deeply oversold zone (< 30), suggesting the asset has been aggressively liquidated.",
        actionableHint: "Potential mean-reversion bounce candidate; wait for price to turn before entry.",
        date: curr.date,
        price: curr.close,
      });
    } else if (rsiCurr > 70) {
      patterns.push({
        id: "rsi-overbought",
        name: `RSI Overbought (${rsiCurr.toFixed(1)})`,
        type: "bearish",
        category: "momentum",
        confidence: 75,
        description: "RSI is extended into overbought territory (> 70), indicating euphoric buying.",
        actionableHint: "High probability of pullback or sideways consolidation.",
        date: curr.date,
        price: curr.close,
      });
    }
  }

  // 9. Bollinger Band Squeeze / Breakout
  const bbCurr = ind.bollingerBands.bandwidth[n - 1];
  const bbUpper = ind.bollingerBands.upper[n - 1];
  const bbLower = ind.bollingerBands.lower[n - 1];
  if (!isNaN(bbCurr)) {
    if (bbCurr < 6.0) {
      patterns.push({
        id: "bb-squeeze",
        name: "Bollinger Band Squeeze",
        type: "neutral",
        category: "volatility",
        confidence: 82,
        description: "Bollinger Bands have narrowed dramatically, indicating historically low volatility.",
        actionableHint: "A massive directional explosive breakout usually follows a band squeeze.",
        date: curr.date,
        price: curr.close,
      });
    } else if (curr.close > bbUpper) {
      patterns.push({
        id: "bb-upper-breakout",
        name: "Bollinger Upper Breakout",
        type: "bullish",
        category: "volatility",
        confidence: 76,
        description: "Price broke through the Upper Bollinger Band on strong momentum.",
        actionableHint: "Can indicate a strong trend initiation (walking the bands).",
        date: curr.date,
        price: curr.close,
      });
    } else if (curr.close < bbLower) {
      patterns.push({
        id: "bb-lower-breakout",
        name: "Bollinger Lower Breakdown",
        type: "bearish",
        category: "volatility",
        confidence: 76,
        description: "Price breached the Lower Bollinger Band.",
        actionableHint: "Extreme downward acceleration; monitor for exhaustion wick.",
        date: curr.date,
        price: curr.close,
      });
    }
  }

  return patterns;
}
