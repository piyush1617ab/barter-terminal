import { useState, useMemo, useEffect } from "react";
import { useQueries } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { NextActions } from "@/components/NextActions";
import { SearchBar } from "@/components/SearchBar";
import { currencySymbol, formatSignedPct, stocksApi, type StockHistory } from "@/services/stocks";
import {
  alignPriceSeries,
  optimizePortfolio,
  OptimizationResult,
} from "@/services/portfolioOptimizer";
import {
  fetchTGTForecast,
  TGTForecastResult,
} from "@/services/tgtInference";
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Cell,
  Line,
} from "recharts";
import {
  BrainCircuit,
  PieChart,
  Cpu,
  Code2,
  TrendingUp,
  ShieldCheck,
  Zap,
  Sparkles,
  Layers,
  ArrowRight,
  Check,
  Copy,
  Loader2,
} from "lucide-react";
import { useStockHistory } from "@/hooks/useStock";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function AdvancedPlatform() {
  const [copiedCode, setCopiedCode] = useState(false);
  const [tgtTicker, setTgtTicker] = useState<{ symbol: string; exchange: string }>({
    symbol: "RELIANCE",
    exchange: "NSE",
  });
  const [tgtForecast, setTgtForecast] = useState<TGTForecastResult | null>(null);
  const [tgtLoading, setTgtLoading] = useState<boolean>(false);

  const { data: tgtHist } = useStockHistory(tgtTicker.symbol, tgtTicker.exchange, "6mo");

  useEffect(() => {
    if (!tgtHist?.points || tgtHist.points.length < 20) return;
    let active = true;
    setTgtLoading(true);
    fetchTGTForecast(tgtTicker.symbol, tgtTicker.exchange, tgtHist.points, 5)
      .then((res) => {
        if (active) setTgtForecast(res);
      })
      .finally(() => {
        if (active) setTgtLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tgtHist, tgtTicker]);

  const handleCopyCode = async () => {
    const code = `# Barter Quant Strategy Definition\nimport pandas as pd\nimport numpy as np\n\ndef generate_trade_signals(df: pd.DataFrame) -> pd.Series:\n    df['ema_fast'] = df['Close'].ewm(span=20).mean()\n    df['ema_slow'] = df['Close'].ewm(span=50).mean()\n    delta = df['Close'].diff()\n    gain = (delta.where(delta > 0, 0)).rolling(window=14).mean()\n    loss = (-delta.where(delta < 0, 0)).rolling(window=14).mean()\n    rs = gain / (loss + 1e-9)\n    df['rsi'] = 100 - (100 / (1 + rs))\n    signals = (df['ema_fast'] > df['ema_slow']) & (df['rsi'] < 65)\n    return signals.astype(int)`;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  // Portfolio assets
  const availableAssets = [
    { symbol: "RELIANCE", name: "Reliance Industries", sector: "Energy" },
    { symbol: "TCS", name: "Tata Consultancy Services", sector: "IT" },
    { symbol: "HDFCBANK", name: "HDFC Bank", sector: "Banking" },
    { symbol: "INFY", name: "Infosys", sector: "IT" },
    { symbol: "ITC", name: "ITC Ltd", sector: "FMCG" },
    { symbol: "TATAMOTORS", name: "Tata Motors", sector: "Auto" },
  ];

  const [selectedSymbols, setSelectedSymbols] = useState<string[]>([
    "RELIANCE",
    "TCS",
    "HDFCBANK",
    "INFY",
  ]);

  // Fetch actual 1Y daily historical prices (adjusted close when available) for each selected asset
  const historyQueries = useQueries({
    queries: selectedSymbols.map((sym) => ({
      queryKey: ["stock-history", sym, "NSE", "1y"],
      queryFn: () => stocksApi.history(sym, "NSE", "1y"),
      staleTime: 5 * 60_000,
    })),
  });

  const historyLoading = historyQueries.some((q) => q.isLoading);
  const historyError = historyQueries.find((q) => q.isError)?.error;

  const { optResult, alignedMeta, optError } = useMemo<{
    optResult: OptimizationResult | null;
    alignedMeta: { startDate: string; endDate: string; observations: number } | null;
    optError: string | null;
  }>(() => {
    if (historyLoading) return { optResult: null, alignedMeta: null, optError: null };
    if (historyError) {
      return {
        optResult: null,
        alignedMeta: null,
        optError:
          historyError instanceof Error
            ? historyError.message
            : "Failed to retrieve historical prices for selected equities.",
      };
    }

    const priceMap: Record<string, StockHistory["points"]> = {};
    for (let i = 0; i < selectedSymbols.length; i++) {
      const pts = historyQueries[i]?.data?.points;
      if (!pts || pts.length < 21) {
        return {
          optResult: null,
          alignedMeta: null,
          optError: `Insufficient historical price observations for ${selectedSymbols[i]}.`,
        };
      }
      priceMap[selectedSymbols[i]] = pts;
    }

    try {
      const aligned = alignPriceSeries(selectedSymbols, priceMap);
      const res = optimizePortfolio(selectedSymbols, aligned.returnsMap, {
        riskFreeRate: 0.065,
        simulations: 400,
        seed: 42,
      });
      return {
        optResult: res,
        alignedMeta: {
          startDate: aligned.startDate,
          endDate: aligned.endDate,
          observations: aligned.observations,
        },
        optError: null,
      };
    } catch (err) {
      return {
        optResult: null,
        alignedMeta: null,
        optError: err instanceof Error ? err.message : "Optimization calculation failed.",
      };
    }
  }, [selectedSymbols, historyQueries, historyLoading, historyError]);

  const toggleSymbol = (sym: string) => {
    if (selectedSymbols.includes(sym)) {
      if (selectedSymbols.length > 2) {
        setSelectedSymbols(selectedSymbols.filter((s) => s !== sym));
      }
    } else {
      setSelectedSymbols([...selectedSymbols, sym]);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Navbar />

      <div className="flex-1 mx-auto max-w-7xl w-full px-4 lg:px-6 py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-border">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              Portfolio Optimization &amp; Risk Analytics
            </h1>
            <p className="text-xs text-muted-foreground mt-1 max-w-2xl">
              Markowitz mean-variance efficient frontier approximation, asset correlation matrix, and risk-return allocation across NSE equities.
            </p>
            <p className="text-[11px] text-muted-foreground mt-1.5 max-w-2xl">
              In plain English: this tool uses 1 year of real aligned daily returns to estimate how combining stocks changes portfolio volatility. Concentrated weights can occur when one asset dominated recent historical Sharpe ratios.
            </p>
          </div>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="optimizer" className="mt-8">
          <TabsList className="bg-card border border-border p-1 rounded-xl mb-6 flex flex-wrap h-auto max-w-full">
            <TabsTrigger value="optimizer" className="rounded-lg text-xs font-semibold">
              <PieChart className="h-3.5 w-3.5 mr-1.5" />
              Markowitz Portfolio Optimizer
            </TabsTrigger>
            <TabsTrigger value="sandbox" className="rounded-lg text-xs font-semibold">
              <Code2 className="h-3.5 w-3.5 mr-1.5" />
              Python Strategy Reference
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: PORTFOLIO OPTIMIZER */}
          <TabsContent value="optimizer" className="space-y-6">
            {/* Asset Selection Bar */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Select Portfolio Assets ({selectedSymbols.length} active):
                </span>
                <span className="text-xs text-muted-foreground">
                  Select at least 2 assets to construct the covariance matrix
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {availableAssets.map((asset) => {
                  const isSelected = selectedSymbols.includes(asset.symbol);
                  return (
                    <button
                      key={asset.symbol}
                      onClick={() => toggleSymbol(asset.symbol)}
                      className={`px-3 py-2 rounded-xl text-xs font-medium border flex items-center gap-2 transition ${
                        isSelected
                          ? "bg-primary text-primary-foreground border-primary shadow-sm"
                          : "bg-background border-border text-muted-foreground hover:text-foreground hover:bg-accent"
                      }`}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5" />}
                      <span className="font-mono font-bold">{asset.symbol}</span>
                      <span className="text-[11px] opacity-70 hidden sm:inline">
                        ({asset.sector})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Observation Window & Methodology Banner */}
            {alignedMeta && (
              <div className="rounded-xl border border-border bg-card/60 px-4 py-3 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong className="text-foreground">Empirical Window:</strong>{" "}
                  <span className="font-mono">{alignedMeta.startDate}</span> to{" "}
                  <span className="font-mono">{alignedMeta.endDate}</span> ({alignedMeta.observations} aligned trading days)
                </span>
                <span className="font-mono text-[11px]">
                  Rf: 6.50% · 252d ann. · Long-only (0–100%) · Adjusted close · Sample covariance
                </span>
              </div>
            )}

            {historyLoading ? (
              <div className="rounded-2xl border border-border bg-card p-10 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                Loading and aligning historical daily bars for selected equities...
              </div>
            ) : optError || !optResult ? (
              <div className="rounded-2xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">
                {optError || "Historical optimization data is currently unavailable."}
              </div>
            ) : (
              <>
            {/* Optimal Portfolios Summary Cards */}
            <div className="grid gap-6 md:grid-cols-2">
              {/* Max Sharpe */}
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/15 p-6 shadow-card space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                      <TrendingUp className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-foreground">
                        Maximum Sharpe Ratio Portfolio
                      </h4>
                      <p className="text-[11px] text-muted-foreground">
                        Optimal risk-adjusted tangency portfolio
                      </p>
                    </div>
                  </div>
                  <Badge className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-mono">
                    Sharpe: {optResult.maxSharpePortfolio.sharpeRatio}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div className="rounded-xl bg-background/50 border border-border p-3">
                    <span className="text-xs text-muted-foreground">Historical Return (Ann.)</span>
                    <div className="text-xl font-bold text-emerald-400 mt-0.5">
                      {formatSignedPct(optResult.maxSharpePortfolio.expectedReturnPct)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-background/50 border border-border p-3">
                    <span className="text-xs text-muted-foreground">Annual Volatility</span>
                    <div className="text-xl font-bold text-foreground mt-0.5">
                      {optResult.maxSharpePortfolio.annualVolatilityPct}%
                    </div>
                  </div>
                </div>

                {/* Weights breakdown */}
                <div className="pt-2">
                  <span className="text-xs font-semibold text-muted-foreground block mb-2">
                    Optimal Asset Allocation Weights:
                  </span>
                  <div className="space-y-2">
                    {Object.entries(optResult.maxSharpePortfolio.weights).map(([sym, w]) => (
                      <div key={sym} className="space-y-1">
                        <div className="flex justify-between text-xs font-mono">
                          <span className="font-semibold">{sym}</span>
                          <span className="text-emerald-400 font-bold">{w}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-400 rounded-full"
                            style={{ width: `${w}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Min Volatility */}
              <div className="rounded-2xl border border-sky-500/30 bg-sky-950/15 p-6 shadow-card space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-foreground">
                        Minimum Volatility Portfolio
                      </h4>
                      <p className="text-[11px] text-muted-foreground">
                        Lowest possible variance risk allocation
                      </p>
                    </div>
                  </div>
                  <Badge className="bg-sky-500/20 text-sky-400 border border-sky-500/40 font-mono">
                    Sharpe: {optResult.minVolatilityPortfolio.sharpeRatio}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div className="rounded-xl bg-background/50 border border-border p-3">
                    <span className="text-xs text-muted-foreground">Historical Return (Ann.)</span>
                    <div className="text-xl font-bold text-sky-400 mt-0.5">
                      {formatSignedPct(optResult.minVolatilityPortfolio.expectedReturnPct)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-background/50 border border-border p-3">
                    <span className="text-xs text-muted-foreground">Annual Volatility</span>
                    <div className="text-xl font-bold text-foreground mt-0.5">
                      {optResult.minVolatilityPortfolio.annualVolatilityPct}%
                    </div>
                  </div>
                </div>

                {/* Weights breakdown */}
                <div className="pt-2">
                  <span className="text-xs font-semibold text-muted-foreground block mb-2">
                    Optimal Asset Allocation Weights:
                  </span>
                  <div className="space-y-2">
                    {Object.entries(optResult.minVolatilityPortfolio.weights).map(([sym, w]) => (
                      <div key={sym} className="space-y-1">
                        <div className="flex justify-between text-xs font-mono">
                          <span className="font-semibold">{sym}</span>
                          <span className="text-sky-400 font-bold">{w}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-sky-400 rounded-full"
                            style={{ width: `${w}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Efficient Frontier Scatter Plot */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <Layers className="h-4 w-4 text-primary" />
                    Markowitz Efficient Frontier (Monte Carlo 400 Portfolios)
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    X-axis: Annualized Volatility (Risk) · Y-axis: Historical Mean Return (1Y Daily Bars) · Monte Carlo 400-portfolio approximation (not a future prediction)
                  </p>
                </div>
              </div>

              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 10, right: 10, bottom: 10, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" opacity={0.6} />
                    <XAxis
                      type="number"
                      dataKey="volatilityPct"
                      name="Volatility"
                      unit="%"
                      stroke="#64748b"
                      domain={["auto", "auto"]}
                      tick={{ fontSize: 11 }}
                    />
                    <YAxis
                      type="number"
                      dataKey="returnPct"
                      name="Return"
                      unit="%"
                      stroke="#64748b"
                      domain={["auto", "auto"]}
                      tick={{ fontSize: 11 }}
                    />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "#334155",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                      formatter={(v: number | string, name: string) => [`${v}%`, name]}
                    />
                    <Scatter name="Portfolios" data={optResult.frontierPoints} fill="#8884d8">
                      {optResult.frontierPoints.map((entry, index) => {
                        const isMaxSharpe =
                          entry.sharpe === optResult.maxSharpePortfolio.sharpeRatio;
                        const isMinVol =
                          entry.volatilityPct === optResult.minVolatilityPortfolio.annualVolatilityPct;
                        return (
                          <Cell
                            key={`cell-${index}`}
                            fill={
                              isMaxSharpe ? "#10b981" : isMinVol ? "#38bdf8" : "#818cf8"
                            }
                            r={isMaxSharpe || isMinVol ? 7 : 3}
                          />
                        );
                      })}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>

              <div className="flex items-center justify-center gap-6 mt-4 text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-emerald-400 inline-block"></span>
                  <span className="font-semibold text-foreground">Max Sharpe Ratio</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-sky-400 inline-block"></span>
                  <span className="font-semibold text-foreground">Minimum Volatility</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-indigo-400 inline-block"></span>
                  <span className="text-muted-foreground">Random Asset Weightings</span>
                </div>
              </div>
            </div>
              </>
            )}
          </TabsContent>

          {/* TAB 2: UNIVERSAL TGT DEEP LEARNING */}
          <TabsContent value="ml-engine" className="space-y-6">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-card space-y-6">
              <div>
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <Cpu className="h-5 w-5 text-primary" />
                  Universal TGT Neural Architecture (GCN + GRU + Transformer)
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  The flagship deep learning model integrated from{" "}
                  <code className="text-xs bg-muted px-1.5 py-0.5 rounded text-primary">
                    barter_portfolio_research.py
                  </code>
                  .
                </p>
              </div>

              {/* Architecture Tri-Pillar Breakdown */}
              <div className="grid gap-6 md:grid-cols-3">
                <div className="rounded-xl border border-border bg-background/60 p-5 space-y-2">
                  <span className="text-xs font-mono font-bold text-cyan-400 uppercase">
                    Pillar 1: Graph Neural Network
                  </span>
                  <h4 className="font-bold text-base">GCN Peer Influence</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Automatically computes correlation graphs across sector peers (e.g., RELIANCE ↔ ONGC, TCS ↔ INFY). Captures cross-asset contagion and sector rotation dynamics.
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-background/60 p-5 space-y-2">
                  <span className="text-xs font-mono font-bold text-emerald-400 uppercase">
                    Pillar 2: Recurrent Memory
                  </span>
                  <h4 className="font-bold text-base">Bidirectional GRU</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Processes sequential short-term price momentum, order flow imbalances, and volatility spikes over 30-day lookback windows.
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-background/60 p-5 space-y-2">
                  <span className="text-xs font-mono font-bold text-purple-400 uppercase">
                    Pillar 3: Attention Mechanism
                  </span>
                  <h4 className="font-bold text-base">Self-Attention Transformer</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Multi-head attention captures long-range macroeconomic dependencies, regime switches, and earnings seasonality.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-primary/30 bg-primary/10 p-5 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <div>
                    <h5 className="font-bold text-sm text-primary">
                      Live 5-Day TGT Inference ({tgtTicker.symbol} · {tgtTicker.exchange})
                    </h5>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Connects to FastAPI PyTorch backend (`ml_backend/app.py`) when running, with calibrated client fallback.
                    </p>
                  </div>
                  <div className="w-full sm:w-72">
                    <SearchBar
                      size="compact"
                      placeholder="Pick any NSE / BSE / Global stock..."
                      onSelect={(r) => setTgtTicker({ symbol: r.symbol, exchange: r.exchange })}
                    />
                  </div>
                </div>

                {tgtLoading ? (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground py-3">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    Running TGT forward pass for {tgtTicker.symbol}...
                  </div>
                ) : tgtForecast ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="rounded-lg border border-border bg-background/70 p-3">
                        <div className="text-[10px] text-muted-foreground uppercase">Last Close</div>
                        <div className="text-base font-bold font-mono">{currencySymbol(tgtTicker.exchange === "NASDAQ" || tgtTicker.exchange === "NYSE" ? "USD" : "INR")}{tgtForecast.last_close}</div>
                      </div>
                      <div className="rounded-lg border border-border bg-background/70 p-3">
                        <div className="text-[10px] text-muted-foreground uppercase">5D Expected Return</div>
                        <div className={`text-base font-bold font-mono ${tgtForecast.expected_return_pct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                          {formatSignedPct(tgtForecast.expected_return_pct)}
                        </div>
                      </div>
                      <div className="rounded-lg border border-border bg-background/70 p-3">
                        <div className="text-[10px] text-muted-foreground uppercase">Direction / Confidence</div>
                        <div className="text-base font-bold font-mono">
                          {tgtForecast.direction} ({tgtForecast.confidence_pct}%)
                        </div>
                      </div>
                      <div className="rounded-lg border border-border bg-background/70 p-3">
                        <div className="text-[10px] text-muted-foreground uppercase">Inference Engine</div>
                        <div className="text-xs font-mono text-primary truncate">{tgtForecast.source}</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {tgtForecast.forecast_prices.map((p, idx) => (
                        <div key={idx} className="rounded-lg border border-border bg-card p-2 text-center">
                          <div className="text-[10px] text-muted-foreground font-mono">Day +{idx + 1}</div>
                          <div className="text-xs font-bold font-mono mt-0.5">{currencySymbol(tgtTicker.exchange === "NASDAQ" || tgtTicker.exchange === "NYSE" ? "USD" : "INR")}{p}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="flex justify-end">
                  <Link to={`/stock/${tgtTicker.symbol}?ex=${tgtTicker.exchange}`}>
                    <Button size="sm" className="gradient-primary text-white text-xs">
                      Open Full {tgtTicker.symbol} Terminal <ArrowRight className="h-3.5 w-3.5 ml-1" />
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* TAB 3: CUSTOM PYTHON SANDBOX */}
          <TabsContent value="sandbox" className="space-y-6">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <Code2 className="h-4 w-4 text-primary" />
                    Python Strategy Reference (Read-Only)
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Read-only local vectorbt / pandas strategy template. Remote code execution is disabled.
                  </p>
                </div>
                <Badge variant="outline" className="text-xs font-mono">
                  Local Jupyter Template
                </Badge>
              </div>

              {/* Code Editor Preview */}
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 font-mono text-xs text-slate-200 overflow-x-auto leading-relaxed">
                <span className="text-slate-500"># Barter Quant Strategy Definition</span>
                <br />
                <span className="text-purple-400">import</span> pandas <span className="text-purple-400">as</span> pd
                <br />
                <span className="text-purple-400">import</span> numpy <span className="text-purple-400">as</span> np
                <br />
                <br />
                <span className="text-blue-400">def</span> <span className="text-yellow-300">generate_trade_signals</span>(df: pd.DataFrame) -&gt; pd.Series:
                <br />
                &nbsp;&nbsp;&nbsp;&nbsp;<span className="text-slate-500"># Compute Dual Exponential Moving Averages</span>
                <br />
                &nbsp;&nbsp;&nbsp;&nbsp;df[<span className="text-green-300">'ema_fast'</span>] = df[<span className="text-green-300">'Close'</span>].ewm(span=20).mean()
                <br />
                &nbsp;&nbsp;&nbsp;&nbsp;df[<span className="text-green-300">'ema_slow'</span>] = df[<span className="text-green-300">'Close'</span>].ewm(span=50).mean()
                <br />
                &nbsp;&nbsp;&nbsp;&nbsp;
                <br />
                &nbsp;&nbsp;&nbsp;&nbsp;<span className="text-slate-500"># Compute RSI(14)</span>
                <br />
                &nbsp;&nbsp;&nbsp;&nbsp;delta = df[<span className="text-green-300">'Close'</span>].diff()
                <br />
                &nbsp;&nbsp;&nbsp;&nbsp;gain = (delta.where(delta &gt; 0, 0)).rolling(window=14).mean()
                <br />
                &nbsp;&nbsp;&nbsp;&nbsp;loss = (-delta.where(delta &lt; 0, 0)).rolling(window=14).mean()
                <br />
                &nbsp;&nbsp;&nbsp;&nbsp;rs = gain / (loss + 1e-9)
                <br />
                &nbsp;&nbsp;&nbsp;&nbsp;df[<span className="text-green-300">'rsi'</span>] = 100 - (100 / (1 + rs))
                <br />
                <br />
                &nbsp;&nbsp;&nbsp;&nbsp;<span className="text-slate-500"># Multi-factor Entry Signal</span>
                <br />
                &nbsp;&nbsp;&nbsp;&nbsp;signals = (df[<span className="text-green-300">'ema_fast'</span>] &gt; df[<span className="text-green-300">'ema_slow'</span>]) &amp; (df[<span className="text-green-300">'rsi'</span>] &lt; 65)
                <br />
                &nbsp;&nbsp;&nbsp;&nbsp;<span className="text-purple-400">return</span> signals.astype(int)
              </div>

              {/* Actions Bar */}
              <div className="flex items-center justify-between pt-2 flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={handleCopyCode}
                  className="text-xs h-9 px-4 inline-flex items-center gap-1.5"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" /> Copied Template
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Strategy Template
                    </>
                  )}
                </Button>

                <span className="text-xs text-muted-foreground font-mono">
                  Read-only local reference · Remote Python execution is disabled
                </span>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="mt-8">
          <NextActions
            items={[
              {
                label: "Compare with Portfolio X-Ray",
                description: "Inspect sector exposure, HHI concentration, and stress scenarios on your holdings.",
                to: "/portfolio",
              },
              {
                label: "Backtest individual rules",
                description: "Evaluate entry/exit strategies with next-bar open execution.",
                to: "/quant",
              },
              {
                label: "Learn correlation & Sharpe",
                description: "Review plain-English definitions and historical risk-return trade-offs.",
                to: "/learn",
              },
            ]}
          />
        </div>
      </div>
      <Footer />
    </div>
  );
}
