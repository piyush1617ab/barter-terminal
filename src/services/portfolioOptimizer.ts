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

export interface AlignedReturnsResult {
  returnsMap: Record<string, number[]>;
  alignedDates: string[];
  observations: number;
  startDate: string;
  endDate: string;
}

export interface OptimizationPortfolioMetrics {
  expectedReturnPct: number;
  annualVolatilityPct: number;
  sharpeRatio: number;
  weights: Record<string, number>;
}

export interface OptimizationResult {
  assets: AssetStats[];
  correlationMatrix: Record<string, Record<string, number>>;
  maxSharpePortfolio: OptimizationPortfolioMetrics;
  minVolatilityPortfolio: OptimizationPortfolioMetrics;
  equalWeightPortfolio: OptimizationPortfolioMetrics;
  frontierPoints: FrontierPoint[];
  observations: number;
  riskFreeRatePct: number;
  methodology: string;
}

const TRADING_DAYS_PER_YEAR = 252;

/**
 * Aligns historical price bars by common trading dates (inner join) and
 * computes daily simple returns using adjusted close when available.
 */
export function alignPriceSeries(
  symbols: string[],
  priceMap: Record<string, Array<{ date: string; close: number; adjClose?: number }>>
): AlignedReturnsResult {
  if (symbols.length < 2) {
    throw new Error("Select at least 2 symbols to align historical prices.");
  }

  const perSymbolMaps = symbols.map((sym) => {
    const m = new Map<string, number>();
    for (const pt of priceMap[sym] || []) {
      const px = pt.adjClose && pt.adjClose > 0 ? pt.adjClose : pt.close;
      if (pt.date && Number.isFinite(px) && px > 0) {
        m.set(pt.date, px);
      }
    }
    return m;
  });

  const commonDates = Array.from(perSymbolMaps[0].keys())
    .filter((d) => perSymbolMaps.every((m) => m.has(d)))
    .sort();

  if (commonDates.length < 21) {
    throw new Error(
      `Insufficient overlapping trading dates (${commonDates.length} found; at least 21 required).`
    );
  }

  const returnsMap: Record<string, number[]> = {};
  symbols.forEach((sym, sIdx) => {
    const m = perSymbolMaps[sIdx];
    const rets: number[] = [];
    for (let i = 1; i < commonDates.length; i++) {
      const prev = m.get(commonDates[i - 1])!;
      const curr = m.get(commonDates[i])!;
      rets.push((curr - prev) / prev);
    }
    returnsMap[sym] = rets;
  });

  return {
    returnsMap,
    alignedDates: commonDates.slice(1),
    observations: commonDates.length - 1,
    startDate: commonDates[0],
    endDate: commonDates[commonDates.length - 1],
  };
}

/** Euclidean projection onto the probability simplex {w >= 0, sum(w) = 1}. */
function projectOntoSimplex(v: number[]): number[] {
  const n = v.length;
  const u = [...v].sort((a, b) => b - a);
  let cssv = 0;
  let rho = -1;
  for (let i = 0; i < n; i++) {
    cssv += u[i];
    const t = (cssv - 1) / (i + 1);
    if (u[i] - t > 0) rho = i;
  }
  const theta =
    rho >= 0
      ? (u.slice(0, rho + 1).reduce((a, b) => a + b, 0) - 1) / (rho + 1)
      : (cssv - 1) / n;
  const proj = v.map((x) => Math.max(0, x - theta));
  const sum = proj.reduce((a, b) => a + b, 0);
  return sum > 0 ? proj.map((x) => x / sum) : v.map(() => 1 / n);
}

/** Deterministic Mulberry32 PRNG for reproducible frontier weight sampling. */
function createSeededRng(seed = 42) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function optimizePortfolio(
  symbols: string[],
  historicalSeries: Record<string, number[]>,
  options?: { riskFreeRate?: number; simulations?: number; seed?: number }
): OptimizationResult {
  const n = symbols.length;
  if (n < 2) {
    throw new Error("At least 2 assets are required for portfolio optimization.");
  }

  const riskFreeRate = options?.riskFreeRate ?? 0.065;
  const obsLengths = symbols.map((sym) => (historicalSeries[sym] || []).length);
  const commonLen = Math.min(...obsLengths);
  if (commonLen < 20) {
    throw new Error(
      `At least 20 aligned daily return observations are required (got ${commonLen}).`
    );
  }

  // Slice to common aligned tail length so covariance is strictly positive semi-definite
  const alignedSeries: number[][] = symbols.map((sym) =>
    (historicalSeries[sym] || []).slice(-commonLen)
  );

  // 1. Empirical annualized mean returns & volatilities (sample std with n - 1)
  const dailyMeans: number[] = [];
  const dailyStds: number[] = [];
  const annMeans: number[] = [];
  const assets: AssetStats[] = [];

  for (let i = 0; i < n; i++) {
    const rets = alignedSeries[i];
    const mean = rets.reduce((a, b) => a + b, 0) / commonLen;
    const variance =
      rets.reduce((acc, r) => acc + Math.pow(r - mean, 2), 0) / (commonLen - 1);
    const std = Math.sqrt(Math.max(0, variance));
    const annRet = mean * TRADING_DAYS_PER_YEAR;
    const annVol = std * Math.sqrt(TRADING_DAYS_PER_YEAR);

    dailyMeans.push(mean);
    dailyStds.push(std);
    annMeans.push(annRet);
    assets.push({
      symbol: symbols[i],
      name: symbols[i],
      annualReturnPct: +(annRet * 100).toFixed(2),
      annualVolatilityPct: +(annVol * 100).toFixed(2),
    });
  }

  // 2. Empirical sample covariance (annualized) and correlation matrix
  const annCov: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
  const correlationMatrix: Record<string, Record<string, number>> = {};

  for (let i = 0; i < n; i++) {
    correlationMatrix[symbols[i]] = {};
    for (let j = 0; j < n; j++) {
      if (i === j) {
        const dailyVar = dailyStds[i] * dailyStds[i];
        annCov[i][j] = dailyVar * TRADING_DAYS_PER_YEAR;
        correlationMatrix[symbols[i]][symbols[j]] = 1.0;
      } else if (j < i) {
        annCov[i][j] = annCov[j][i];
        correlationMatrix[symbols[i]][symbols[j]] = correlationMatrix[symbols[j]][symbols[i]];
      } else {
        let covSum = 0;
        for (let t = 0; t < commonLen; t++) {
          covSum += (alignedSeries[i][t] - dailyMeans[i]) * (alignedSeries[j][t] - dailyMeans[j]);
        }
        const dailyCov = covSum / (commonLen - 1);
        const denom = dailyStds[i] * dailyStds[j];
        const corr = denom > 0 ? Math.max(-1, Math.min(1, dailyCov / denom)) : 0;
        annCov[i][j] = dailyCov * TRADING_DAYS_PER_YEAR;
        correlationMatrix[symbols[i]][symbols[j]] = +corr.toFixed(3);
      }
    }
  }

  function portfolioStats(w: number[]) {
    let ret = 0;
    for (let i = 0; i < n; i++) ret += w[i] * annMeans[i];
    let variance = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        variance += w[i] * w[j] * annCov[i][j];
      }
    }
    const vol = Math.sqrt(Math.max(0, variance));
    const sharpe = vol > 1e-12 ? (ret - riskFreeRate) / vol : 0;
    return { ret, vol, sharpe };
  }

  function formatWeights(w: number[]): Record<string, number> {
    const out: Record<string, number> = {};
    symbols.forEach((sym, i) => {
      out[sym] = +(w[i] * 100).toFixed(1);
    });
    return out;
  }

  function toMetrics(w: number[]): OptimizationPortfolioMetrics {
    const { ret, vol, sharpe } = portfolioStats(w);
    return {
      expectedReturnPct: +(ret * 100).toFixed(2),
      annualVolatilityPct: +(vol * 100).toFixed(2),
      sharpeRatio: +sharpe.toFixed(2),
      weights: formatWeights(w),
    };
  }

  // 3. Equal Weight Portfolio
  const equalVec = new Array(n).fill(1 / n);
  const equalWeightPortfolio = toMetrics(equalVec);

  // 4. Deterministic Constrained Minimum-Variance Portfolio via Projected Gradient Descent
  function solveMinVariance(): number[] {
    const invVars = dailyStds.map((s) => (s > 0 ? 1 / (s * s) : 1));
    const invSum = invVars.reduce((a, b) => a + b, 0);
    let w = invVars.map((v) => v / invSum);
    let bestW = [...w];
    let bestVar = portfolioStats(w).vol ** 2;

    for (let iter = 0; iter < 800; iter++) {
      const grad = new Array(n).fill(0);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) grad[i] += 2 * annCov[i][j] * w[j];
      }
      let step = 0.5;
      while (step > 1e-6) {
        const cand = projectOntoSimplex(w.map((wi, i) => wi - step * grad[i]));
        const candVar = portfolioStats(cand).vol ** 2;
        if (candVar <= bestVar + 1e-12) {
          w = cand;
          if (candVar < bestVar) {
            bestVar = candVar;
            bestW = [...cand];
          }
          break;
        }
        step *= 0.5;
      }
      if (step <= 1e-6) break;
    }
    return bestW;
  }

  // 5. Deterministic Constrained Maximum-Sharpe Portfolio via Multi-Start Projected Gradient Ascent
  function solveMaxSharpe(minVarVec: number[]): number[] {
    const starts: number[][] = [
      equalVec,
      minVarVec,
      ...symbols.map((_, idx) => symbols.map((__, j) => (j === idx ? 1 : 0))),
    ];
    let globalBestW = [...equalVec];
    let globalBestSharpe = portfolioStats(equalVec).sharpe;

    for (const start of starts) {
      let w = [...start];
      let curStats = portfolioStats(w);
      for (let iter = 0; iter < 600; iter++) {
        const excess = curStats.ret - riskFreeRate;
        const vol = Math.max(curStats.vol, 1e-9);
        const covW = new Array(n).fill(0);
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) covW[i] += annCov[i][j] * w[j];
        }
        // d/dw [(w^T mu - rf) / sqrt(w^T Sigma w)]
        const grad = new Array(n).fill(0);
        for (let i = 0; i < n; i++) {
          grad[i] = (annMeans[i] * vol - (excess * covW[i]) / vol) / (vol * vol);
        }
        let step = 0.25;
        let improved = false;
        while (step > 1e-6) {
          const cand = projectOntoSimplex(w.map((wi, i) => wi + step * grad[i]));
          const candStats = portfolioStats(cand);
          if (candStats.sharpe > curStats.sharpe + 1e-10) {
            w = cand;
            curStats = candStats;
            improved = true;
            break;
          }
          step *= 0.5;
        }
        if (!improved) break;
      }
      if (curStats.sharpe > globalBestSharpe) {
        globalBestSharpe = curStats.sharpe;
        globalBestW = [...w];
      }
    }
    return globalBestW;
  }

  const minVolVec = solveMinVariance();
  const maxSharpeVec = solveMaxSharpe(minVolVec);

  // 6. Deterministic Seeded Weight-Space Sampling for Efficient Frontier Cloud
  const NUM_SIMULATIONS = options?.simulations ?? 400;
  const rng = createSeededRng(options?.seed ?? 42);
  const frontierPoints: FrontierPoint[] = [];

  for (let iter = 0; iter < NUM_SIMULATIONS; iter++) {
    // Symmetric Dirichlet(1,...,1) via -ln(U) ensures uniform coverage of the simplex
    const expDraws = Array.from({ length: n }, () => -Math.log(Math.max(1e-9, rng())));
    const sum = expDraws.reduce((a, b) => a + b, 0);
    const w = expDraws.map((x) => x / sum);
    const st = portfolioStats(w);
    frontierPoints.push({
      returnPct: +(st.ret * 100).toFixed(2),
      volatilityPct: +(st.vol * 100).toFixed(2),
      sharpe: +st.sharpe.toFixed(2),
      weights: formatWeights(w),
    });
  }

  // Include exact optimal & equal-weight points on the frontier scatter
  for (const vec of [minVolVec, maxSharpeVec, equalVec]) {
    const st = portfolioStats(vec);
    frontierPoints.push({
      returnPct: +(st.ret * 100).toFixed(2),
      volatilityPct: +(st.vol * 100).toFixed(2),
      sharpe: +st.sharpe.toFixed(2),
      weights: formatWeights(vec),
    });
  }

  return {
    assets,
    correlationMatrix,
    maxSharpePortfolio: toMetrics(maxSharpeVec),
    minVolatilityPortfolio: toMetrics(minVolVec),
    equalWeightPortfolio,
    frontierPoints,
    observations: commonLen,
    riskFreeRatePct: +(riskFreeRate * 100).toFixed(2),
    methodology: `Deterministic constrained Markowitz optimization (0% <= w <= 100%, sum = 100%) on ${commonLen} aligned daily adjusted returns (${TRADING_DAYS_PER_YEAR} trading days/yr, ${(riskFreeRate * 100).toFixed(2)}% risk-free rate).`,
  };
}
