import { useState, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { NextActions } from "@/components/NextActions";
import { useStock, useStockHistory, useStocks } from "@/hooks/useStock";
import { SearchBar } from "@/components/SearchBar";
import {
  computeAllIndicators,
  detectTechnicalPatterns,
  DetectedPattern,
} from "@/services/technicalAnalysis";
import { ALL_INDIAN } from "@/data/catalog";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import {
  Activity,
  Layers,
  Zap,
  Filter,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Sliders,
  TrendingUp,
  Search,
  BookOpen,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export default function Technicals() {
  const [params] = useSearchParams();
  const initialTicker = params.get("ticker") || "RELIANCE";
  const [selectedTicker, setSelectedTicker] = useState<string>(initialTicker);
  const [tickerInput, setTickerInput] = useState<string>("");
  const [period, setPeriod] = useState<string>("1y");

  // Indicator toggles
  const [showEMA9, setShowEMA9] = useState(true);
  const [showEMA21, setShowEMA21] = useState(true);
  const [showEMA50, setShowEMA50] = useState(true);
  const [showEMA200, setShowEMA200] = useState(false);
  const [showBollinger, setShowBollinger] = useState(true);

  // Screener state
  const [screenerRSIFilter, setScreenerRSIFilter] = useState<string>("all");
  const [screenerTrendFilter, setScreenerTrendFilter] = useState<string>("all");
  const [screenerSectorFilter, setScreenerSectorFilter] = useState<string>("all");

  // Fetch data for selected stock
  const { data: quote, isLoading: qLoading } = useStock(selectedTicker, "NSE");
  const { data: hist, isLoading: histLoading } = useStockHistory(selectedTicker, "NSE", period);

  // Compute indicators & patterns
  const { chartData, patterns, indicators } = useMemo(() => {
    if (!hist || !hist.points || hist.points.length === 0) {
      return { chartData: [], patterns: [], indicators: null };
    }

    const points = hist.points;
    const ind = computeAllIndicators(points);
    const patts = detectTechnicalPatterns(points, ind);

    const merged = points.map((p, i) => ({
      date: p.date,
      close: p.close,
      open: p.open,
      high: p.high,
      low: p.low,
      volume: p.volume,
      ema9: !isNaN(ind.ema9[i]) ? +ind.ema9[i].toFixed(2) : null,
      ema21: !isNaN(ind.ema21[i]) ? +ind.ema21[i].toFixed(2) : null,
      ema50: !isNaN(ind.ema50[i]) ? +ind.ema50[i].toFixed(2) : null,
      ema200: !isNaN(ind.ema200[i]) ? +ind.ema200[i].toFixed(2) : null,
      bbUpper: !isNaN(ind.bollingerBands.upper[i]) ? +ind.bollingerBands.upper[i].toFixed(2) : null,
      bbMiddle: !isNaN(ind.bollingerBands.middle[i]) ? +ind.bollingerBands.middle[i].toFixed(2) : null,
      bbLower: !isNaN(ind.bollingerBands.lower[i]) ? +ind.bollingerBands.lower[i].toFixed(2) : null,
      rsi: !isNaN(ind.rsi14[i]) ? +ind.rsi14[i].toFixed(2) : null,
      macd: !isNaN(ind.macd.macdLine[i]) ? +ind.macd.macdLine[i].toFixed(2) : null,
      signal: !isNaN(ind.macd.signalLine[i]) ? +ind.macd.signalLine[i].toFixed(2) : null,
      hist: !isNaN(ind.macd.histogram[i]) ? +ind.macd.histogram[i].toFixed(2) : null,
    }));

    return { chartData: merged, patterns: patts, indicators: ind };
  }, [hist]);

  // Screener items: fetch batch quotes across NSE sectors
  const popularSymbols = useMemo(
    () => ALL_INDIAN.slice(0, 24).map((s) => ({ symbol: s.symbol, exchange: "NSE" })),
    []
  );
  const { data: batchQuotes } = useStocks(popularSymbols);

  const sectorHeatmap = useMemo(() => {
    if (!batchQuotes?.quotes) return [];
    const groups: Record<string, { changes: number[]; rsis: number[]; bullish: number; total: number }> = {};
    for (const q of batchQuotes.quotes) {
      const meta = ALL_INDIAN.find((p) => p.symbol === q.symbol);
      const sec = meta?.sector || "Other";
      if (!groups[sec]) groups[sec] = { changes: [], rsis: [], bullish: 0, total: 0 };
      groups[sec].changes.push(q.changePercent || 0);
      groups[sec].rsis.push(q.rsi || 50);
      if (q.trend === "Bullish") groups[sec].bullish += 1;
      groups[sec].total += 1;
    }
    return Object.entries(groups)
      .map(([sector, g]) => ({
        sector,
        avgChange: +(g.changes.reduce((a, b) => a + b, 0) / g.total).toFixed(2),
        avgRsi: Math.round(g.rsis.reduce((a, b) => a + b, 0) / g.total),
        bullishPct: Math.round((g.bullish / g.total) * 100),
        count: g.total,
      }))
      .sort((a, b) => b.avgChange - a.avgChange);
  }, [batchQuotes]);

  const screenedStocks = useMemo(() => {
    if (!batchQuotes?.quotes) return [];

    return batchQuotes.quotes.filter((q) => {
      // RSI filter
      if (screenerRSIFilter === "oversold" && q.rsi >= 40) return false;
      if (screenerRSIFilter === "overbought" && q.rsi <= 65) return false;
      if (screenerRSIFilter === "momentum" && (q.rsi < 50 || q.rsi > 70)) return false;

      // Trend filter
      if (screenerTrendFilter === "bullish" && q.trend !== "Bullish") return false;
      if (screenerTrendFilter === "bearish" && q.trend !== "Bearish") return false;

      // Sector filter
      if (screenerSectorFilter !== "all") {
        const meta = ALL_INDIAN.find((p) => p.symbol === q.symbol);
        if (meta?.sector !== screenerSectorFilter) return false;
      }

      return true;
    });
  }, [batchQuotes, screenerRSIFilter, screenerTrendFilter, screenerSectorFilter]);

  const handleCustomSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (tickerInput.trim()) {
      setSelectedTicker(tickerInput.trim().toUpperCase());
      setTickerInput("");
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Navbar />

      <main className="flex-1 mx-auto max-w-7xl w-full px-4 lg:px-6 py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-border">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400 mb-2">
              <Zap className="h-3 w-3" /> Technical Analysis Workbench
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight">
              Technical <span className="gradient-text">Workbench & Screener</span>
            </h1>
            <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
              Real-time multi-indicator overlays, automated candlestick and chart pattern
              detection, and dynamic multi-factor technical screening.
            </p>
            <p className="text-xs text-muted-foreground mt-1.5 max-w-2xl">
              In plain English: indicators like RSI and moving averages summarize past price momentum and trend direction—they help frame context, not predict the future.
            </p>
          </div>

          {/* Quick Stock Selector */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-muted-foreground font-semibold">Quick Select:</span>
            {["RELIANCE", "TCS", "HDFCBANK", "INFY", "TATAMOTORS", "AAPL"].map((sym) => (
              <button
                key={sym}
                onClick={() => setSelectedTicker(sym)}
                className={`text-xs px-2.5 py-1 rounded-lg font-mono font-medium border transition ${
                  selectedTicker === sym
                    ? "bg-primary text-white border-primary"
                    : "bg-card border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {sym}
              </button>
            ))}
          </div>
        </div>

        {/* Main Tabs */}
        <Tabs defaultValue="workbench" className="mt-8">
          <TabsList className="bg-card border border-border p-1 rounded-xl mb-6">
            <TabsTrigger value="workbench" className="rounded-lg text-xs font-semibold">
              <Activity className="h-3.5 w-3.5 mr-1.5" />
              Technical Workbench ({selectedTicker})
            </TabsTrigger>
            <TabsTrigger value="screener" className="rounded-lg text-xs font-semibold">
              <Filter className="h-3.5 w-3.5 mr-1.5" />
              Multi-Factor Technical Screener
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: WORKBENCH */}
          <TabsContent value="workbench" className="space-y-6">
            {/* Control Bar: Custom search + Indicator toggles */}
            <div className="rounded-2xl border border-border bg-card p-4 shadow-card flex flex-wrap items-center justify-between gap-4">
              <div className="w-64">
                <SearchBar
                  size="compact"
                  placeholder="Search ticker (e.g. SBIN, TCS)..."
                  onSelect={(r) => setSelectedTicker(r.symbol)}
                />
              </div>

              {/* Indicator Pills */}
              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="text-muted-foreground font-semibold">Overlays:</span>
                <button
                  onClick={() => setShowEMA9(!showEMA9)}
                  className={`px-2.5 py-1 rounded-md border font-mono transition ${
                    showEMA9 ? "bg-cyan-500/20 text-cyan-400 border-cyan-500/40" : "bg-card/50 text-muted-foreground border-border"
                  }`}
                >
                  EMA 9
                </button>
                <button
                  onClick={() => setShowEMA21(!showEMA21)}
                  className={`px-2.5 py-1 rounded-md border font-mono transition ${
                    showEMA21 ? "bg-amber-500/20 text-amber-400 border-amber-500/40" : "bg-card/50 text-muted-foreground border-border"
                  }`}
                >
                  EMA 21
                </button>
                <button
                  onClick={() => setShowEMA50(!showEMA50)}
                  className={`px-2.5 py-1 rounded-md border font-mono transition ${
                    showEMA50 ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40" : "bg-card/50 text-muted-foreground border-border"
                  }`}
                >
                  EMA 50
                </button>
                <button
                  onClick={() => setShowEMA200(!showEMA200)}
                  className={`px-2.5 py-1 rounded-md border font-mono transition ${
                    showEMA200 ? "bg-purple-500/20 text-purple-400 border-purple-500/40" : "bg-card/50 text-muted-foreground border-border"
                  }`}
                >
                  EMA 200
                </button>
                <button
                  onClick={() => setShowBollinger(!showBollinger)}
                  className={`px-2.5 py-1 rounded-md border font-mono transition ${
                    showBollinger ? "bg-indigo-500/20 text-indigo-400 border-indigo-500/40" : "bg-card/50 text-muted-foreground border-border"
                  }`}
                >
                  Bollinger (20,2)
                </button>
              </div>

              {/* Period */}
              <div className="flex items-center gap-1 border border-border bg-background p-1 rounded-lg text-xs">
                {["1mo", "3mo", "6mo", "1y", "5y"].map((p) => (
                  <button
                    key={p}
                    onClick={() => setPeriod(p)}
                    className={`px-2.5 py-1 rounded-md font-medium uppercase transition ${
                      period === p ? "gradient-primary text-white" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Current Stock Quote Header */}
            {quote && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="text-xs text-muted-foreground">Price & Return</div>
                  <div className="text-2xl font-bold mt-1">{quote.currency === "USD" ? "$" : "₹"}{quote.price.toFixed(2)}</div>
                  <div
                    className={`text-xs font-semibold inline-flex items-center gap-1 mt-1 ${
                      quote.changePercent >= 0 ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {quote.changePercent >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                    {quote.change.toFixed(2)} ({quote.changePercent.toFixed(2)}%)
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="text-xs text-muted-foreground">RSI (14-Day)</div>
                  <div className="text-2xl font-bold mt-1">{quote.rsi}</div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {quote.rsi < 30 ? "Oversold Zone (<30)" : quote.rsi > 70 ? "Overbought Zone (>70)" : "Neutral Momentum"}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="text-xs text-muted-foreground">Moving Averages</div>
                  <div className="text-sm font-semibold mt-1">50 EMA: {quote.currency === "USD" ? "$" : "₹"}{quote.movingAvg50}</div>
                  <div className="text-xs text-muted-foreground mt-1">200 SMA: {quote.currency === "USD" ? "$" : "₹"}{quote.movingAvg200}</div>
                </div>

                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="text-xs text-muted-foreground">4-Factor Trend Regime</div>
                  <div className="text-2xl font-bold mt-1 text-primary">{quote.trend}</div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {quote.bullishSignals}/4 criteria (P&gt;50MA, 50&gt;200MA, MACD&gt;Sig, RSI 45–68)
                  </div>
                </div>
              </div>
            )}

            {/* Main Price & Indicators Chart */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  {selectedTicker}: Price Action & Multi-EMA Ribbon
                </h3>
                <div className="text-xs text-muted-foreground">
                  Showing {chartData.length} daily bars
                </div>
              </div>

              <div className="h-96 w-full">
                {histLoading ? (
                  <div className="h-full flex items-center justify-center text-muted-foreground">
                    Loading historical chart...
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" opacity={0.6} />
                      <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: 11 }} />
                      <YAxis
                        domain={["auto", "auto"]}
                        stroke="#64748b"
                        tick={{ fontSize: 11 }}
                        tickFormatter={(v) => `${quote?.currency === "USD" ? "$" : "₹"}${v}`}
                      />
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "#334155",
                          borderRadius: "12px",
                          fontSize: "12px",
                        }}
                      />
                      {/* Price Line */}
                      <Line
                        type="monotone"
                        dataKey="close"
                        name="Close Price"
                        stroke="#38bdf8"
                        strokeWidth={2}
                        dot={false}
                      />
                      {/* Overlays */}
                      {showEMA9 && (
                        <Line
                          type="monotone"
                          dataKey="ema9"
                          name="EMA 9"
                          stroke="#06b6d4"
                          strokeWidth={1.5}
                          strokeDasharray="4 2"
                          dot={false}
                        />
                      )}
                      {showEMA21 && (
                        <Line
                          type="monotone"
                          dataKey="ema21"
                          name="EMA 21"
                          stroke="#f59e0b"
                          strokeWidth={1.5}
                          dot={false}
                        />
                      )}
                      {showEMA50 && (
                        <Line
                          type="monotone"
                          dataKey="ema50"
                          name="EMA 50"
                          stroke="#10b981"
                          strokeWidth={2}
                          dot={false}
                        />
                      )}
                      {showEMA200 && (
                        <Line
                          type="monotone"
                          dataKey="ema200"
                          name="EMA 200"
                          stroke="#a855f7"
                          strokeWidth={2}
                          dot={false}
                        />
                      )}
                      {showBollinger && (
                        <>
                          <Line
                            type="monotone"
                            dataKey="bbUpper"
                            name="BB Upper"
                            stroke="#6366f1"
                            strokeWidth={1}
                            strokeDasharray="3 3"
                            dot={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="bbLower"
                            name="BB Lower"
                            stroke="#6366f1"
                            strokeWidth={1}
                            strokeDasharray="3 3"
                            dot={false}
                          />
                        </>
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Sub-Charts: RSI & MACD */}
            <div className="grid gap-6 md:grid-cols-2">
              {/* RSI Chart */}
              <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    RSI (14 Period Oscillator)
                  </span>
                  <span className="text-xs font-mono font-semibold text-primary">
                    Current: {chartData[chartData.length - 1]?.rsi ?? "—"}
                  </span>
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="2 2" stroke="#1e293b" />
                      <XAxis dataKey="date" hide />
                      <YAxis domain={[0, 100]} ticks={[30, 50, 70]} stroke="#64748b" tick={{ fontSize: 10 }} />
                      <ReferenceLine y={70} stroke="#f43f5e" strokeDasharray="3 3" label={{ value: "Overbought 70", fill: "#f43f5e", fontSize: 10 }} />
                      <ReferenceLine y={30} stroke="#10b981" strokeDasharray="3 3" label={{ value: "Oversold 30", fill: "#10b981", fontSize: 10 }} />
                      <Line type="monotone" dataKey="rsi" name="RSI 14" stroke="#eab308" strokeWidth={1.5} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* MACD Chart */}
              <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    MACD (12, 26, 9 Momentum)
                  </span>
                  <span className="text-xs font-mono font-semibold text-primary">
                    Hist: {chartData[chartData.length - 1]?.hist ?? "—"}
                  </span>
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="2 2" stroke="#1e293b" />
                      <XAxis dataKey="date" hide />
                      <YAxis stroke="#64748b" tick={{ fontSize: 10 }} />
                      <ReferenceLine y={0} stroke="#64748b" />
                      <Bar dataKey="hist" name="Histogram" fill="#38bdf8" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Automated Pattern Detection Panel */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    Automated Pattern & Signal Detection ({patterns.length} Identified)
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Algorithmic scanning for candlestick formations, moving average crossovers, and momentum divergences.
                  </p>
                </div>
              </div>

              {patterns.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground text-xs">
                  No extreme candlestick or indicator triggers detected on current bar.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {patterns.map((p) => {
                    const isBull = p.type === "bullish";
                    const isBear = p.type === "bearish";
                    return (
                      <div
                        key={p.id}
                        className="rounded-xl border border-border/80 bg-background/50 p-4 flex flex-col justify-between gap-3 hover:border-primary/40 transition"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="font-bold text-sm text-foreground">{p.name}</span>
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                isBull
                                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                  : isBear
                                  ? "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                                  : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                              }`}
                            >
                              {p.type} · {p.confidence}%
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">{p.description}</p>
                        </div>

                        <div className="pt-2 border-t border-border/60">
                          <span className="text-[11px] font-semibold text-primary block mb-0.5">
                            Actionable Takeaway:
                          </span>
                          <span className="text-xs text-foreground/90">{p.actionableHint}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </TabsContent>

          {/* TAB 2: MULTI-FACTOR SCREENER */}
          <TabsContent value="screener" className="space-y-6">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border">
                <div>
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <Sliders className="h-4 w-4 text-primary" />
                    Multi-Factor Technical & Momentum Screener
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Filter Indian and global equities across momentum indicators, trend alignment, and sector buckets.
                  </p>
                </div>

                <div className="text-xs text-muted-foreground font-semibold">
                  Found <span className="text-primary font-bold">{screenedStocks.length}</span> stocks matching criteria
                </div>
              </div>

              {/* Filter Controls Grid */}
              <div className="grid gap-4 sm:grid-cols-3 my-6">
                {/* RSI Filter */}
                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-2">
                    RSI Momentum Filter:
                  </label>
                  <select
                    value={screenerRSIFilter}
                    onChange={(e) => setScreenerRSIFilter(e.target.value)}
                    className="w-full h-9 rounded-lg bg-background border border-border text-xs px-3 text-foreground"
                  >
                    <option value="all">All RSI Ranges</option>
                    <option value="oversold">Oversold (RSI &lt; 40)</option>
                    <option value="momentum">Sweet Spot Momentum (50 - 70)</option>
                    <option value="overbought">Overbought Exhaustion (&gt; 65)</option>
                  </select>
                </div>

                {/* Trend Filter */}
                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-2">
                    Trend Filter:
                  </label>
                  <select
                    value={screenerTrendFilter}
                    onChange={(e) => setScreenerTrendFilter(e.target.value)}
                    className="w-full h-9 rounded-lg bg-background border border-border text-xs px-3 text-foreground"
                  >
                    <option value="all">All Trends</option>
                    <option value="bullish">Bullish (Above 50/200 MAs)</option>
                    <option value="bearish">Bearish (Downtrend)</option>
                  </select>
                </div>

                {/* Sector Filter */}
                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-2">
                    Sector Bucket:
                  </label>
                  <select
                    value={screenerSectorFilter}
                    onChange={(e) => setScreenerSectorFilter(e.target.value)}
                    className="w-full h-9 rounded-lg bg-background border border-border text-xs px-3 text-foreground"
                  >
                    <option value="all">All Sectors</option>
                    <option value="Banking">Banking & Finance</option>
                    <option value="IT">Information Technology</option>
                    <option value="Auto">Automobiles</option>
                    <option value="FMCG">FMCG & Consumer</option>
                    <option value="Energy">Energy & Oil</option>
                  </select>
                </div>
              </div>

              {/* NSE Sector Heatmap */}
              {sectorHeatmap.length > 0 && (
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      NSE Sector Heatmap (Click a sector to filter)
                    </span>
                    {screenerSectorFilter !== "all" && (
                      <button
                        onClick={() => setScreenerSectorFilter("all")}
                        className="text-xs text-primary hover:underline"
                      >
                        Reset sector ({screenerSectorFilter})
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
                    {sectorHeatmap.map((h) => {
                      const pos = h.avgChange >= 0;
                      const active = screenerSectorFilter === h.sector;
                      return (
                        <button
                          key={h.sector}
                          onClick={() => setScreenerSectorFilter(active ? "all" : h.sector)}
                          className={`rounded-xl border p-3 text-left transition ${
                            active
                              ? "ring-2 ring-primary border-primary"
                              : "border-border hover:border-primary/50"
                          } ${pos ? "bg-emerald-500/10" : "bg-rose-500/10"}`}
                        >
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span>{h.sector}</span>
                            <span className={pos ? "text-emerald-400" : "text-rose-400"}>
                              {pos ? "+" : ""}{h.avgChange}%
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground font-mono">
                            <span>RSI {h.avgRsi}</span>
                            <span>{h.bullishPct}% Bull ({h.count})</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Screener Results Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-background/50 text-muted-foreground font-semibold">
                    <tr>
                      <th className="p-3">Ticker / Company</th>
                      <th className="p-3">Price</th>
                      <th className="p-3">24h Change</th>
                      <th className="p-3">RSI (14)</th>
                      <th className="p-3">Trend Signal</th>
                      <th className="p-3">50 EMA Status</th>
                      <th className="p-3">4-Factor Criteria</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {screenedStocks.map((s) => {
                      const pos = s.changePercent >= 0;
                      const above50 = s.price > s.movingAvg50;

                      return (
                        <tr key={s.symbol} className="hover:bg-accent/40 transition">
                          <td className="p-3 font-medium">
                            <div className="font-bold text-foreground">{s.symbol}</div>
                            <div className="text-[11px] text-muted-foreground truncate max-w-[150px]">
                              {s.name}
                            </div>
                          </td>
                          <td className="p-3 font-mono font-semibold">{s.currency === "USD" ? "$" : "₹"}{s.price.toFixed(2)}</td>
                          <td className={`p-3 font-mono font-semibold ${pos ? "text-emerald-400" : "text-rose-400"}`}>
                            {pos ? "+" : ""}
                            {s.changePercent.toFixed(2)}%
                          </td>
                          <td className="p-3 font-mono">
                            <span
                              className={`px-2 py-0.5 rounded-md font-semibold ${
                                s.rsi < 40
                                  ? "bg-emerald-500/15 text-emerald-400"
                                  : s.rsi > 65
                                  ? "bg-rose-500/15 text-rose-400"
                                  : "bg-amber-500/15 text-amber-400"
                              }`}
                            >
                              {s.rsi}
                            </span>
                          </td>
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                s.trend === "Bullish"
                                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                                  : "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                              }`}
                            >
                              {s.trend}
                            </span>
                          </td>
                          <td className="p-3 font-mono">
                            {above50 ? (
                              <span className="text-emerald-400 font-semibold">Above 50 EMA</span>
                            ) : (
                              <span className="text-rose-400 font-semibold">Below 50 EMA</span>
                            )}
                          </td>
                          <td className="p-3 font-mono">{s.bullishSignals}/4</td>
                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => setSelectedTicker(s.symbol)}
                                className="px-2.5 py-1 rounded-md border border-border bg-card hover:bg-accent text-foreground text-[11px]"
                              >
                                View Chart
                              </button>
                              <Link
                                to={`/stock/${s.symbol}`}
                                className="px-2.5 py-1 rounded-md gradient-primary text-white text-[11px]"
                              >
                                Research
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="mt-8">
          <NextActions
            items={[
              {
                label: `Research ${selectedTicker} fundamentals`,
                description: "Check revenue, margins, P/E, and business summary before acting on chart signals.",
                to: `/stock/${selectedTicker}?ex=NSE`,
              },
              {
                label: "Backtest rules in Quant Lab",
                description: "Test whether EMA or RSI rules held up historically after costs.",
                to: `/quant?ticker=${selectedTicker}`,
              },
              {
                label: "Compare side-by-side",
                description: "Evaluate multiple stocks together on valuation and momentum.",
                to: "/compare",
              },
            ]}
          />
        </div>
      </main>

      <Footer />
    </div>
  );
}
