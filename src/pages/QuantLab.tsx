import { useState, useMemo } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { NextActions } from "@/components/NextActions";
import { useStockHistory } from "@/hooks/useStock";
import { SearchBar } from "@/components/SearchBar";
import { GLOBAL_STOCKS } from "@/data/catalog";
import { currencySymbol, formatCurrency, formatSignedPct } from "@/services/stocks";
import {
  runBacktest,
  runParameterSweep,
  runWalkForwardOptimization,
  StrategyParams,
  BacktestResult,
  SweepRow,
  WalkForwardResult,
} from "@/services/backtester";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  FlaskConical,
  Play,
  RotateCcw,
  TrendingUp,
  TrendingDown,
  ShieldAlert,
  Percent,
  Award,
  Layers,
  ArrowRight,
  Code,
  Copy,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const GLOBAL_SYMBOL_SET = new Set(GLOBAL_STOCKS.map((s) => s.symbol.toUpperCase()));

export default function QuantLab() {
  const [selectedTicker, setSelectedTicker] = useState<string>("RELIANCE");
  const [selectedExchange, setSelectedExchange] = useState<string>("NSE");
  const [tickerInput, setTickerInput] = useState<string>("");
  const [showPythonCode, setShowPythonCode] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const currency =
    selectedExchange === "NASDAQ" ||
    selectedExchange === "NYSE" ||
    GLOBAL_SYMBOL_SET.has(selectedTicker.toUpperCase())
      ? "USD"
      : "INR";
  const curSym = currencySymbol(currency);

  // Strategy Params state
  const [strategyType, setStrategyType] = useState<
    "ma-cross" | "rsi-reversion" | "bb-breakout" | "momentum"
  >("ma-cross");
  const [fastPeriod, setFastPeriod] = useState<number>(20);
  const [slowPeriod, setSlowPeriod] = useState<number>(50);
  const [rsiOversold, setRsiOversold] = useState<number>(30);
  const [rsiOverbought, setRsiOverbought] = useState<number>(70);
  const [stopLossPct, setStopLossPct] = useState<number>(3);
  const [takeProfitPct, setTakeProfitPct] = useState<number>(7);
  const [initialCapital, setInitialCapital] = useState<number>(100000);

  // Fetch 5y history for robust backtesting
  const { data: hist, isLoading: histLoading } = useStockHistory(
    selectedTicker,
    selectedExchange,
    "5y"
  );

  // Run backtest computation
  const backtestResult = useMemo<BacktestResult | null>(() => {
    if (!hist || !hist.points || hist.points.length < 30) return null;

    try {
      const params: StrategyParams = {
        name:
          strategyType === "ma-cross"
            ? `EMA Cross (${fastPeriod}/${slowPeriod})`
            : strategyType === "rsi-reversion"
            ? `RSI Mean Reversion (${rsiOversold}/${rsiOverbought})`
            : strategyType === "bb-breakout"
            ? "Bollinger Band Breakout"
            : "Multi-Factor Momentum",
        type: strategyType,
        fastPeriod,
        slowPeriod,
        rsiOversold,
        rsiOverbought,
        stopLossPct,
        takeProfitPct,
        initialCapital,
      };

      return runBacktest(hist.points, params);
    } catch (err) {
      console.error("Backtest error:", err);
      return null;
    }
  }, [
    hist,
    strategyType,
    fastPeriod,
    slowPeriod,
    rsiOversold,
    rsiOverbought,
    stopLossPct,
    takeProfitPct,
    initialCapital,
  ]);

  const sweepResults = useMemo<SweepRow[]>(() => {
    if (!hist?.points || hist.points.length < 40) return [];
    return runParameterSweep(hist.points, {
      name: strategyType,
      type: strategyType,
      fastPeriod,
      slowPeriod,
      rsiOversold,
      rsiOverbought,
      stopLossPct,
      takeProfitPct,
      initialCapital,
    });
  }, [hist, strategyType, fastPeriod, slowPeriod, rsiOversold, rsiOverbought, stopLossPct, takeProfitPct, initialCapital]);

  const walkForwardResult = useMemo<WalkForwardResult | null>(() => {
    if (!hist?.points || hist.points.length < 160) return null;
    try {
      return runWalkForwardOptimization(hist.points, {
        name: strategyType,
        type: strategyType,
        fastPeriod,
        slowPeriod,
        rsiOversold,
        rsiOverbought,
        stopLossPct,
        takeProfitPct,
        initialCapital,
      });
    } catch {
      return null;
    }
  }, [hist, strategyType, fastPeriod, slowPeriod, rsiOversold, rsiOverbought, stopLossPct, takeProfitPct, initialCapital]);

  const handleTickerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tickerInput.trim()) {
      setSelectedTicker(tickerInput.trim().toUpperCase());
      setTickerInput("");
    }
  };

  const generatedPythonCode = useMemo(() => {
    return `# ========================================================
# Barter Quant Strategy: ${strategyType.toUpperCase()}
# Target Asset: ${selectedTicker}
# ========================================================
import pandas as pd
import numpy as np

# 1. Load Historical OHLCV Data (CSV exported from Barter)
df = pd.read_csv("${selectedTicker}_daily.csv", parse_dates=["date"], index_col="date")

# 2. Compute Strategy Indicators
${
  strategyType === "ma-cross"
    ? `df['fast_ema'] = df['Close'].ewm(span=${fastPeriod}, adjust=False).mean()
df['slow_ema'] = df['Close'].ewm(span=${slowPeriod}, adjust=False).mean()
df['signal'] = np.where(df['fast_ema'] > df['slow_ema'], 1, 0)
df['position'] = df['signal'].diff()`
    : strategyType === "rsi-reversion"
    ? `delta = df['Close'].diff()
gain = delta.where(delta > 0, 0).rolling(14).mean()
loss = (-delta.where(delta < 0, 0)).rolling(14).mean()
rs = gain / (loss + 1e-9)
df['rsi'] = 100 - (100 / (1 + rs))
df['signal'] = np.where(df['rsi'] < ${rsiOversold}, 1, np.where(df['rsi'] > ${rsiOverbought}, -1, 0))`
    : `df['fast_ema'] = df['Close'].ewm(span=20, adjust=False).mean()
df['slow_ema'] = df['Close'].ewm(span=50, adjust=False).mean()
df['signal'] = np.where(df['fast_ema'] > df['slow_ema'], 1, 0)`
}

# 3. Zero-Look-Ahead Next-Bar Open Execution (Signal at close[t] -> Fill at open[t+1])
df['exec_position'] = df['signal'].shift(1).fillna(0)
df['open_to_open_ret'] = df['Open'].shift(-1).pct_change()
df['strategy_return'] = (df['open_to_open_ret'] * df['exec_position']).fillna(0)

# 4. Performance Metrics
total_strategy_return = (1 + df['strategy_return']).cumprod().iloc[-1] - 1
sharpe = (df['strategy_return'].mean() / (df['strategy_return'].std() + 1e-9)) * np.sqrt(252)

print(f"Total Strategy Return: {total_strategy_return * 100:.2f}%")
print(f"Annualized Sharpe Ratio: {sharpe:.2f}")
`;
  }, [strategyType, selectedTicker, fastPeriod, slowPeriod, rsiOversold, rsiOverbought]);

  const copyCode = () => {
    navigator.clipboard.writeText(generatedPythonCode);
    setCopied(true);
    toast.success("Python strategy script copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Navbar />

      <div className="flex-1 mx-auto max-w-7xl w-full px-4 lg:px-6 py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-border">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              Strategy Backtesting &amp; Quant Lab
            </h1>
            <p className="text-xs text-muted-foreground mt-1 max-w-2xl">
              Evaluate algorithmic rules on historical daily bars with transaction costs, slippage, parameter sweeps, and walk-forward validation.
            </p>
            <p className="text-[11px] text-muted-foreground mt-1.5 max-w-2xl">
              In plain English: backtesting checks how a rule would have performed in the past by generating signals at day&apos;s close and filling trades at the next trading day&apos;s open. Historical results never guarantee future profits.
            </p>
          </div>

          {/* Quick Stock Selector */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-muted-foreground font-semibold">Asset:</span>
            {["RELIANCE", "TCS", "HDFCBANK", "INFY", "AAPL", "NVDA"].map((sym) => (
              <button
                key={sym}
                onClick={() => {
                  setSelectedTicker(sym);
                  setSelectedExchange(GLOBAL_SYMBOL_SET.has(sym) ? "NASDAQ" : "NSE");
                }}
                className={`text-xs px-2.5 py-1 rounded-lg font-mono font-medium border transition ${
                  selectedTicker === sym
                    ? "bg-purple-600 text-white border-purple-500"
                    : "bg-card border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {sym}
              </button>
            ))}
          </div>
        </div>

        {/* Workspace Grid */}
        <div className="grid gap-8 lg:grid-cols-12 mt-8">
          {/* Left Column: Strategy Parameter Builder (4 cols) */}
          <div className="lg:col-span-4 min-w-0 space-y-6">
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-card space-y-5">
              <h3 className="font-bold text-sm uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                <Code className="h-4 w-4 text-purple-400" />
                Strategy Configuration
              </h3>

              {/* Ticker Search */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">
                  Target Asset: <span className="font-mono text-foreground">{selectedTicker} ({selectedExchange})</span>
                </label>
                <SearchBar
                  size="compact"
                  placeholder="Search NSE/BSE/US ticker..."
                  onSelect={(r) => {
                    setSelectedTicker(r.symbol);
                    setSelectedExchange(r.exchange);
                  }}
                />
              </div>

              {/* Strategy Template Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">
                  Rule Logic Template:
                </label>
                <select
                  value={strategyType}
                  onChange={(e) => setStrategyType(e.target.value as "ma-cross" | "rsi-reversion" | "bb-breakout" | "momentum")}
                  className="w-full h-9 rounded-lg bg-background border border-border text-xs px-3 text-foreground"
                >
                  <option value="ma-cross">Moving Average Crossover (Trend Following)</option>
                  <option value="rsi-reversion">RSI Mean Reversion (Counter-Trend)</option>
                  <option value="bb-breakout">Bollinger Volatility Breakout</option>
                  <option value="momentum">Multi-Factor Trend & Momentum</option>
                </select>
              </div>

              {/* MA Periods if ma-cross */}
              {strategyType === "ma-cross" && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="text-xs text-muted-foreground">Fast EMA (Days):</label>
                    <Input
                      type="number"
                      value={fastPeriod}
                      onChange={(e) => setFastPeriod(Number(e.target.value))}
                      className="h-8 text-xs mt-1 bg-background"
                      min={3}
                      max={50}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Slow EMA (Days):</label>
                    <Input
                      type="number"
                      value={slowPeriod}
                      onChange={(e) => setSlowPeriod(Number(e.target.value))}
                      className="h-8 text-xs mt-1 bg-background"
                      min={10}
                      max={200}
                    />
                  </div>
                </div>
              )}

              {/* RSI Thresholds if rsi-reversion */}
              {strategyType === "rsi-reversion" && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="text-xs text-muted-foreground">Oversold Buy (&lt;):</label>
                    <Input
                      type="number"
                      value={rsiOversold}
                      onChange={(e) => setRsiOversold(Number(e.target.value))}
                      className="h-8 text-xs mt-1 bg-background"
                      min={15}
                      max={45}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Overbought Exit (&gt;):</label>
                    <Input
                      type="number"
                      value={rsiOverbought}
                      onChange={(e) => setRsiOverbought(Number(e.target.value))}
                      className="h-8 text-xs mt-1 bg-background"
                      min={55}
                      max={85}
                    />
                  </div>
                </div>
              )}

              {/* Risk Management: Stop Loss & Take Profit */}
              <div className="pt-2 border-t border-border space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Risk Management & Position Rules
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-muted-foreground">Stop Loss (%):</label>
                    <Input
                      type="number"
                      value={stopLossPct}
                      onChange={(e) => setStopLossPct(Number(e.target.value))}
                      className="h-8 text-xs mt-1 bg-background"
                      min={1}
                      max={25}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Take Profit (%):</label>
                    <Input
                      type="number"
                      value={takeProfitPct}
                      onChange={(e) => setTakeProfitPct(Number(e.target.value))}
                      className="h-8 text-xs mt-1 bg-background"
                      min={2}
                      max={50}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-muted-foreground">Starting Capital ({curSym}):</label>
                  <Input
                    type="number"
                    value={initialCapital}
                    onChange={(e) => setInitialCapital(Number(e.target.value))}
                    className="h-8 text-xs mt-1 bg-background"
                    step={10000}
                  />
                </div>
              </div>
            </div>

            {/* Python Code Exporter Card */}
            <div className="rounded-2xl border border-border bg-card p-5 shadow-card space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Code className="h-4 w-4 text-purple-400" />
                  <span className="font-bold text-xs uppercase tracking-wider text-foreground">
                    Python Code Exporter
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowPythonCode(!showPythonCode)}
                  className="text-xs h-7"
                >
                  {showPythonCode ? "Hide Python" : "Export Python"}
                </Button>
              </div>

              {showPythonCode && (
                <div className="space-y-2 pt-2 border-t border-border">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Python · pandas</span>
                    <button
                      onClick={copyCode}
                      className="inline-flex items-center gap-1 text-primary hover:underline font-mono text-[11px]"
                    >
                      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copied ? "Copied" : "Copy Code"}
                    </button>
                  </div>
                  <pre className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-56 leading-relaxed">
                    {generatedPythonCode}
                  </pre>
                  <p className="text-[11px] text-muted-foreground">
                    Export for offline research in Jupyter Notebook or Python.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Performance Analytics Dashboard (8 cols) */}
          <div className="lg:col-span-8 min-w-0 space-y-6">
            {histLoading ? (
              <div className="rounded-2xl border border-border bg-card p-12 text-center text-muted-foreground">
                Simulating historical execution on {selectedTicker}...
              </div>
            ) : !backtestResult ? (
              <div className="rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground">
                Unable to simulate strategy. Ensure sufficient historical bars are loaded.
              </div>
            ) : (
              <>
                {/* Sample-size warning & AI Diagnostic Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card px-4 py-2.5 text-xs">
                  <div className="text-muted-foreground">
                    {backtestResult.reliabilityWarning ? (
                      <span className="text-amber-600 dark:text-amber-400 font-medium">
                        {backtestResult.reliabilityWarning}
                      </span>
                    ) : (
                      <span>
                        Evaluated <strong className="text-foreground font-mono">{backtestResult.totalTrades}</strong> closed trades on <strong className="text-foreground font-mono">{selectedTicker}</strong> ({backtestResult.assumptions.elapsedYears}Y · {backtestResult.assumptions.commissionPct}% fee · {backtestResult.assumptions.slippagePct}% slippage).
                      </span>
                    )}
                  </div>
                </div>

                {/* Key Performance Metrics Bar */}
                <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
                  <div className="rounded-xl border border-border bg-card p-4">
                    <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                      Strategy Return
                    </span>
                    <div
                      className={`text-2xl font-bold mt-1 ${
                        backtestResult.totalReturnPct >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {backtestResult.totalReturnPct >= 0 ? "+" : ""}
                      {backtestResult.totalReturnPct}%
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      CAGR: {backtestResult.cagrPct}%
                    </span>
                  </div>

                  <div className="rounded-xl border border-border bg-card p-4">
                    <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                      Benchmark Return
                    </span>
                    <div className="text-2xl font-bold mt-1 text-foreground">
                      {backtestResult.benchmarkReturnPct >= 0 ? "+" : ""}
                      {backtestResult.benchmarkReturnPct}%
                    </div>
                    <span className="text-[11px] text-muted-foreground">Buy & Hold</span>
                  </div>

                  <div className="rounded-xl border border-border bg-card p-4">
                    <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                      Sharpe Ratio
                    </span>
                    <div className="text-2xl font-bold mt-1 text-purple-400">
                      {backtestResult.sharpeRatio}
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      Sortino: {backtestResult.sortinoRatio}
                    </span>
                  </div>

                  <div className="rounded-xl border border-border bg-card p-4">
                    <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                      Max Drawdown
                    </span>
                    <div className="text-2xl font-bold mt-1 text-rose-400">
                      -{backtestResult.maxDrawdownPct}%
                    </div>
                    <span className="text-[11px] text-muted-foreground">Peak-to-Trough</span>
                  </div>
                </div>

                {/* Secondary Metrics Bar */}
                <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
                  <div className="rounded-xl border border-border bg-card/60 p-3 text-center">
                    <span className="text-xs text-muted-foreground">Win Rate %</span>
                    <div className="text-lg font-bold text-foreground">
                      {backtestResult.winRatePct}%
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-card/60 p-3 text-center">
                    <span className="text-xs text-muted-foreground">Profit Factor</span>
                    <div className="text-lg font-bold text-foreground">
                      {backtestResult.profitFactor}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-card/60 p-3 text-center">
                    <span className="text-xs text-muted-foreground">Total Trades</span>
                    <div className="text-lg font-bold text-foreground">
                      {backtestResult.totalTrades} ({backtestResult.winningTrades}W /{" "}
                      {backtestResult.losingTrades}L)
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-card/60 p-3 text-center">
                    <span className="text-xs text-muted-foreground">Avg Return/Trade</span>
                    <div className="text-lg font-bold text-foreground">
                      {backtestResult.avgTradeReturnPct}%
                    </div>
                  </div>
                </div>

                {/* Equity Curve Chart */}
                <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-sm flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-emerald-400" />
                        Equity Growth: Strategy vs Benchmark
                      </h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Historical equity curve compounded from {formatCurrency(initialCapital, currency)} ·{" "}
                        {backtestResult.assumptions.executionModel} ({backtestResult.assumptions.commissionPct}% fee,{" "}
                        {backtestResult.assumptions.slippagePct}% slippage).
                      </p>
                    </div>
                  </div>

                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={backtestResult.equityCurve}
                        margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" opacity={0.6} />
                        <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: 11 }} />
                        <YAxis
                          domain={["auto", "auto"]}
                          stroke="#64748b"
                          tick={{ fontSize: 11 }}
                          tickFormatter={(v) => `${curSym}${(v / 1000).toFixed(0)}k`}
                        />
                        <RechartsTooltip
                          contentStyle={{
                            backgroundColor: "#0f172a",
                            borderColor: "#334155",
                            borderRadius: "12px",
                            fontSize: "12px",
                          }}
                          formatter={(v: number | string) => [formatCurrency(Number(v), currency)]}
                        />
                        <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                        <Line
                          type="monotone"
                          dataKey="strategyValue"
                          name={`${backtestResult.strategyName}`}
                          stroke="#a855f7"
                          strokeWidth={2.5}
                          dot={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="benchmarkValue"
                          name="Buy & Hold Benchmark"
                          stroke="#64748b"
                          strokeWidth={1.5}
                          strokeDasharray="4 4"
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Trade Execution Log */}
                <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-sm">Historical Trade Executions Log</h3>
                    <span className="text-xs text-muted-foreground font-mono">
                      {backtestResult.trades.length} trades recorded
                    </span>
                  </div>

                  {backtestResult.trades.length === 0 ? (
                    <div className="text-xs text-muted-foreground py-4 text-center">
                      No trades triggered under current thresholds.
                    </div>
                  ) : (
                    <div className="overflow-x-auto max-h-72 overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-border bg-background/50 text-muted-foreground font-semibold sticky top-0">
                          <tr>
                            <th className="p-2.5">#</th>
                            <th className="p-2.5">Entry Date</th>
                            <th className="p-2.5">Entry Price</th>
                            <th className="p-2.5">Exit Date</th>
                            <th className="p-2.5">Exit Price</th>
                            <th className="p-2.5">Return %</th>
                            <th className="p-2.5">Exit Reason</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {backtestResult.trades.map((t) => {
                            const isWin = (t.returnPct ?? 0) > 0;
                            return (
                              <tr key={t.id} className="hover:bg-accent/40">
                                <td className="p-2.5 font-mono text-muted-foreground">{t.id}</td>
                                <td className="p-2.5 font-mono">{t.entryDate}</td>
                                <td className="p-2.5 font-mono">{curSym}{t.entryPrice.toFixed(2)}</td>
                                <td className="p-2.5 font-mono">{t.exitDate || "Active"}</td>
                                <td className="p-2.5 font-mono">
                                  {t.exitPrice ? `${curSym}${t.exitPrice.toFixed(2)}` : "—"}
                                </td>
                                <td
                                  className={`p-2.5 font-mono font-bold ${
                                    isWin ? "text-emerald-400" : "text-rose-400"
                                  }`}
                                >
                                  {formatSignedPct(t.returnPct)}
                                </td>
                                <td className="p-2.5">
                                  <span
                                    className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                                      t.reason === "TAKE_PROFIT"
                                        ? "bg-emerald-500/20 text-emerald-400"
                                        : t.reason === "STOP_LOSS"
                                        ? "bg-rose-500/20 text-rose-400"
                                        : "bg-secondary text-secondary-foreground"
                                    }`}
                                  >
                                    {t.reason || t.status}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Parameter Sweep & Walk-Forward Optimization */}
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-card min-w-0">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <h3 className="font-bold text-sm">Strategy Parameter Sweep (Top Combos)</h3>
                        <p className="text-xs text-muted-foreground">Ranked by Sharpe Ratio; click Apply to load parameters.</p>
                      </div>
                      <Badge variant="secondary" className="font-mono text-[10px]">{sweepResults.length} runs</Badge>
                    </div>
                    <div className="overflow-x-auto max-h-64 overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-border text-muted-foreground">
                          <tr>
                            <th className="p-2">Params</th>
                            <th className="p-2">Sharpe</th>
                            <th className="p-2">Return %</th>
                            <th className="p-2">Max DD</th>
                            <th className="p-2 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/50">
                          {sweepResults.slice(0, 8).map((row) => (
                            <tr key={row.label} className="hover:bg-accent/40">
                              <td className="p-2 font-mono font-semibold">{row.label}</td>
                              <td className="p-2 font-mono text-primary">{row.sharpeRatio}</td>
                              <td className={`p-2 font-mono ${row.totalReturnPct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                {row.totalReturnPct >= 0 ? "+" : ""}{row.totalReturnPct}%
                              </td>
                              <td className="p-2 font-mono text-rose-400">-{row.maxDrawdownPct}%</td>
                              <td className="p-2 text-right">
                                <button
                                  onClick={() => {
                                    setFastPeriod(row.fastPeriod);
                                    setSlowPeriod(row.slowPeriod);
                                    setRsiOversold(row.rsiOversold);
                                    setRsiOverbought(row.rsiOverbought);
                                    toast.success(`Applied ${row.label}`);
                                  }}
                                  className="text-[11px] font-semibold text-primary hover:underline"
                                >
                                  Apply
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-card min-w-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
                      <div>
                        <h3 className="font-bold text-sm">Walk-Forward Out-of-Sample Validation</h3>
                        <p className="text-xs text-muted-foreground">Rolling In-Sample optimization → unseen OOS evaluation.</p>
                      </div>
                      {walkForwardResult && (
                        <Badge className="font-mono text-[10px]">
                          Eff. Ratio: {walkForwardResult.efficiencyRatio}
                        </Badge>
                      )}
                    </div>
                    {!walkForwardResult ? (
                      <div className="text-xs text-muted-foreground py-6 text-center">
                        Requires at least 160 bars for walk-forward splits.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="rounded-lg bg-muted/40 p-2">
                            <div className="text-[10px] text-muted-foreground">Avg IS Sharpe</div>
                            <div className="font-mono font-bold text-sm">{walkForwardResult.avgIsSharpe}</div>
                          </div>
                          <div className="rounded-lg bg-muted/40 p-2">
                            <div className="text-[10px] text-muted-foreground">Avg OOS Sharpe</div>
                            <div className="font-mono font-bold text-sm text-primary">{walkForwardResult.avgOosSharpe}</div>
                          </div>
                          <div className="rounded-lg bg-muted/40 p-2">
                            <div className="text-[10px] text-muted-foreground">Cum. OOS Return</div>
                            <div className={`font-mono font-bold text-sm ${walkForwardResult.cumulativeOosReturnPct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                              {walkForwardResult.cumulativeOosReturnPct >= 0 ? "+" : ""}{walkForwardResult.cumulativeOosReturnPct}%
                            </div>
                          </div>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-border text-muted-foreground">
                              <tr>
                                <th className="p-2">Fold</th>
                                <th className="p-2">Best IS</th>
                                <th className="p-2">OOS Return</th>
                                <th className="p-2">OOS Sharpe</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                              {walkForwardResult.folds.map((f) => (
                                <tr key={f.fold}>
                                  <td className="p-2 font-mono">#{f.fold}</td>
                                  <td className="p-2 font-mono">{f.bestParamsLabel}</td>
                                  <td className={`p-2 font-mono ${f.oosReturnPct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                    {f.oosReturnPct >= 0 ? "+" : ""}{f.oosReturnPct}%
                                  </td>
                                  <td className="p-2 font-mono">{f.oosSharpe}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="mt-8">
          <NextActions
            items={[
              {
                label: `Inspect ${selectedTicker} fundamentals`,
                description: "Pair backtest signals with valuation, margins, and balance-sheet health.",
                to: `/stock/${selectedTicker}?ex=${selectedExchange}`,
              },
              {
                label: "Optimize multi-asset weights",
                description: "Combine uncorrelated stocks using Markowitz mean-variance analysis.",
                to: "/advanced",
              },
              {
                label: "Compare with Technical Workbench",
                description: "Inspect EMA, RSI, and Bollinger Bands directly on the price chart.",
                to: `/technicals?ticker=${selectedTicker}`,
              },
            ]}
          />
        </div>
      </div>

      <Footer />
    </div>
  );
}
