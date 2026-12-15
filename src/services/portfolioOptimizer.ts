export interface AssetStats {
  symbol: string;
  name: string;
  annualReturnPct: number;
  annualVolatilityPct: number;
}

export interface FrontierPoint {
  returnPct: number;
  volatilityPct: number;
  sharpe: number;
  weights: Record<string, number>;
}

export interface OptimizationResult {
  assets: AssetStats[];
  correlationMatrix: Record<string, Record<string, number>>;
  maxSharpePortfolio: {
    expectedReturnPct: number;
    annualVolatilityPct: number;
    sharpeRatio: number;
    weights: Record<string, number>;
  };
  minVolatilityPortfolio: {
    expectedReturnPct: number;
    annualVolatilityPct: number;
    sharpeRatio: number;
    weights: Record<string, number>;
  };
  equalWeightPortfolio: {
    expectedReturnPct: number;
    annualVolatilityPct: number;
    sharpeRatio: number;
    weights: Record<string, number>;
  };
  frontierPoints: FrontierPoint[];
  methodology: string;
}

export function optimizePortfolio(
  symbols: string[],
  historicalSeries: Record<string, number[]>, // Daily returns for each symbol
  options?: { riskFreeRate?: number; simulations?: number }
): OptimizationResult {
  const n = symbols.length;
  const riskFreeRate = options?.riskFreeRate ?? 0.05;

  // 1. Calculate annualized returns and volatilities
  const assets: AssetStats[] = [];
  const meanReturns: Record<string, number> = {};
  const stdDevs: Record<string, number> = {};

  symbols.forEach((sym) => {
    const rets = historicalSeries[sym] || [];
    const mean = rets.length > 0 ? rets.reduce((a, b) => a + b, 0) / rets.length : 0.0005;
    const variance =
      rets.length > 1
        ? rets.reduce((acc, r) => acc + Math.pow(r - mean, 2), 0) / (rets.length - 1)
        : 0.0002;
    const std = Math.sqrt(variance);

    const annualReturn = mean * 252;
    const annualVol = std * Math.sqrt(252);

    meanReturns[sym] = annualReturn;
    stdDevs[sym] = annualVol;

    assets.push({
      symbol: sym,
      name: sym,
      annualReturnPct: +(annualReturn * 100).toFixed(2),
      annualVolatilityPct: +(annualVol * 100).toFixed(2),
    });
  });

  // 2. Correlation & Covariance Matrix
  const correlationMatrix: Record<string, Record<string, number>> = {};
  const covMatrix: Record<string, Record<string, number>> = {};

  for (const s1 of symbols) {
    correlationMatrix[s1] = {};
    covMatrix[s1] = {};
    const r1 = historicalSeries[s1] || [];
    const mean1 = meanReturns[s1] / 252;

    for (const s2 of symbols) {
      if (s1 === s2) {
        correlationMatrix[s1][s2] = 1.0;
        covMatrix[s1][s2] = Math.pow(stdDevs[s1] / Math.sqrt(252), 2);
      } else {
        const r2 = historicalSeries[s2] || [];
        const mean2 = meanReturns[s2] / 252;
        const len = Math.min(r1.length, r2.length);
        const s1Slice = r1.slice(-len);
        const s2Slice = r2.slice(-len);

        if (len > 1) {
          let covSum = 0;
          for (let i = 0; i < len; i++) {
            covSum += (s1Slice[i] - mean1) * (s2Slice[i] - mean2);
          }
          const dailyCov = covSum / (len - 1);
          const dailyCorr =
            dailyCov / ((stdDevs[s1] / Math.sqrt(252)) * (stdDevs[s2] / Math.sqrt(252)) || 0.0001);

          correlationMatrix[s1][s2] = +(Math.max(-1, Math.min(1, dailyCorr))).toFixed(2);
          covMatrix[s1][s2] = dailyCov;
        } else {
          correlationMatrix[s1][s2] = 0.35; // sector peer default
          covMatrix[s1][s2] = 0.35 * (stdDevs[s1] / Math.sqrt(252)) * (stdDevs[s2] / Math.sqrt(252));
        }
      }
    }
  }

  // 3. Portfolio calculations helper
  function evaluateWeights(weightsMap: Record<string, number>) {
    let portReturn = 0;
    for (const sym of symbols) {
      portReturn += (weightsMap[sym] || 0) * meanReturns[sym];
    }

    let portVariance = 0;
    for (const s1 of symbols) {
      for (const s2 of symbols) {
        const w1 = weightsMap[s1] || 0;
        const w2 = weightsMap[s2] || 0;
        portVariance += w1 * w2 * (covMatrix[s1][s2] * 252);
      }
    }

    const portVol = Math.sqrt(Math.max(0, portVariance));
    const sharpe = portVol > 0 ? (portReturn - riskFreeRate) / portVol : 0;

    return {
      expectedReturnPct: +(portReturn * 100).toFixed(2),
      annualVolatilityPct: +(portVol * 100).toFixed(2),
      sharpeRatio: +sharpe.toFixed(2),
      weights: Object.fromEntries(
        Object.entries(weightsMap).map(([k, v]) => [k, Math.round(v * 100)])
      ),
    };
  }

  // 4. Equal Weight Portfolio
  const equalW: Record<string, number> = {};
  symbols.forEach((sym) => (equalW[sym] = 1 / n));
  const equalWeightPortfolio = evaluateWeights(equalW);

  // 5. Monte Carlo Simulation for Efficient Frontier
  const frontierPoints: FrontierPoint[] = [];
  let bestSharpe = -Infinity;
  let bestSharpeWeights = equalW;

  let minVol = Infinity;
  let minVolWeights = equalW;

  const NUM_SIMULATIONS = options?.simulations ?? 400;

  for (let iter = 0; iter < NUM_SIMULATIONS; iter++) {
    // Generate random weights summing to 1
    const rawWeights = symbols.map(() => Math.random());
    const totalW = rawWeights.reduce((a, b) => a + b, 0);
    const normalizedW: Record<string, number> = {};
    symbols.forEach((sym, idx) => {
      normalizedW[sym] = rawWeights[idx] / totalW;
    });

    const evaluated = evaluateWeights(normalizedW);

    frontierPoints.push({
      returnPct: evaluated.expectedReturnPct,
      volatilityPct: evaluated.annualVolatilityPct,
      sharpe: evaluated.sharpeRatio,
      weights: evaluated.weights,
    });

    if (evaluated.sharpeRatio > bestSharpe) {
      bestSharpe = evaluated.sharpeRatio;
      bestSharpeWeights = normalizedW;
    }

    if (evaluated.annualVolatilityPct < minVol) {
      minVol = evaluated.annualVolatilityPct;
      minVolWeights = normalizedW;
    }
  }

  // Add the 3 key portfolio points to frontier
  const maxSharpePortfolio = evaluateWeights(bestSharpeWeights);
  const minVolatilityPortfolio = evaluateWeights(minVolWeights);

  // Sort frontier points by volatility for clean curve display
  frontierPoints.sort((a, b) => a.volatilityPct - b.volatilityPct);

  return {
    assets,
    correlationMatrix,
    maxSharpePortfolio,
    minVolatilityPortfolio,
    equalWeightPortfolio,
    frontierPoints,
    methodology: `Monte Carlo frontier approximation (${NUM_SIMULATIONS} simulated long-only portfolios, Rf=${(riskFreeRate * 100).toFixed(1)}%, 252 trading days/yr). Historical estimates do not guarantee future returns.`,
  };
}
