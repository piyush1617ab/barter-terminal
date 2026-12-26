import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { useStocks, useStockHistory } from "@/hooks/useStock";
import { useWatchlist } from "@/hooks/useWatchlist";
import { usePortfolio } from "@/hooks/usePortfolio";
import { useSamplePortfolio } from "@/hooks/useSamplePortfolio";
import { useAuth } from "@/contexts/AuthContext";
import { useExperienceMode } from "@/contexts/ExperienceModeContext";
import { POPULAR_INDIAN, ALL_INDIAN } from "@/data/catalog";
import { stocksApi, formatVolume, formatCurrency, type NewsItem } from "@/services/stocks";
import { analyzePortfolioXRay } from "@/services/portfolioXray";
import { getIndianMarketSession } from "@/config/brand";
import { Skeleton } from "@/components/Skeleton";
import { GlossaryTooltip } from "@/components/GlossaryTooltip";
import { toast } from "sonner";

const INDEX_SYMBOLS = [
  { symbol: "^NSEI", label: "NIFTY 50", exchange: "NSE" },
  { symbol: "^BSESN", label: "SENSEX", exchange: "BSE" },
  { symbol: "^NSEBANK", label: "BANK NIFTY", exchange: "NSE" },
  { symbol: "^GSPC", label: "S&P 500", exchange: "NASDAQ" },
];

export default function Index() {
  const [chartPeriod, setChartPeriod] = useState<"1mo" | "3mo" | "6mo" | "1y">("3mo");
  const [news, setNews] = useState<NewsItem[]>([]);
  const [newsLoading, setNewsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const { user } = useAuth();
  const { isGuided, isAdvanced, setMode } = useExperienceMode();
  const { items: watchlistItems } = useWatchlist();
  const { holdings: savedHoldings } = usePortfolio();
  const { xray: sampleXray } = useSamplePortfolio();

  const portfolioXray = useMemo(() => {
    if (user && savedHoldings.length > 0) {
      return {
        isSample: false,
        ...analyzePortfolioXRay(savedHoldings),
      };
    }
    return {
      isSample: true,
      ...sampleXray,
    };
  }, [user, savedHoldings, sampleXray]);

  const session = getIndianMarketSession();

  const {
    data: indicesData,
    isLoading: indicesLoading,
    refetch: refetchIndices,
  } = useStocks(INDEX_SYMBOLS.map((i) => ({ symbol: i.symbol, exchange: i.exchange })));

  const {
    data: niftyHist,
    isLoading: histLoading,
    refetch: refetchHist,
  } = useStockHistory("^NSEI", "NSE", chartPeriod);

  const tableSymbols = useMemo(() => {
    if (user && watchlistItems.length > 0) {
      return watchlistItems.slice(0, 8).map((w) => ({ symbol: w.symbol, exchange: w.exchange || "NSE" }));
    }
    return POPULAR_INDIAN.slice(0, 8).map((s) => ({ symbol: s.symbol, exchange: s.exchange }));
  }, [user, watchlistItems]);

  const {
    data: tableQuotes,
    isLoading: tableLoading,
    refetch: refetchTable,
  } = useStocks(tableSymbols);

  const { data: sectorData, refetch: refetchSector } = useStocks(
    ALL_INDIAN.slice(0, 16).map((s) => ({ symbol: s.symbol, exchange: "NSE" }))
  );

  const fetchLatestNews = () => {
    setNewsLoading(true);
    return stocksApi
      .news("RELIANCE", "NSE")
      .then((res) => setNews(res.items || []))
      .catch(() => setNews([]))
      .finally(() => setNewsLoading(false));
  };

  useEffect(() => {
    void fetchLatestNews();
  }, []);

  const handleRefreshAll = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refetchIndices(),
        refetchHist(),
        refetchTable(),
        refetchSector(),
        fetchLatestNews(),
      ]);
      toast.success("Market data refreshed");
    } catch {
      toast.error("Failed to refresh market data");
    } finally {
      setRefreshing(false);
    }
  };

  const sectorPerf = useMemo(() => {
    const quotes = sectorData?.quotes || [];
    const map: Record<string, { sum: number; count: number }> = {};
    for (const q of quotes) {
      const meta = ALL_INDIAN.find((s) => s.symbol === q.symbol);
      const sec = meta?.sector || "Other";
      if (!map[sec]) map[sec] = { sum: 0, count: 0 };
      map[sec].sum += q.changePercent || 0;
      map[sec].count += 1;
    }
    return Object.entries(map)
      .map(([sector, v]) => ({ sector, avgChange: +(v.sum / v.count).toFixed(2) }))
      .sort((a, b) => b.avgChange - a.avgChange);
  }, [sectorData]);

  const breadth = useMemo(() => {
    const quotes = sectorData?.quotes || [];
    let adv = 0;
    let dec = 0;
    for (const q of quotes) {
      if (q.changePercent > 0.05) adv++;
      else if (q.changePercent < -0.05) dec++;
    }
    return { adv, dec };
  }, [sectorData]);

  const indexQuotes = indicesData?.quotes || [];
  const isStale = indexQuotes.some((q) => q.stale) || niftyHist?.stale;

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 barter-enter">
      {/* Top Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">
            {isGuided ? "Daily Market & Portfolio Overview" : "Market Overview"}
          </h1>
          <p className="text-xs text-muted-foreground">
            {session.label} · {session.detail}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="rounded border border-border bg-card px-2 py-1 font-mono text-[11px] text-muted-foreground">
            {isGuided ? "Guided View" : "Advanced View"} · {isStale ? "Cached" : "Delayed/EOD"}
          </span>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefreshAll()}
            className="inline-flex items-center gap-1 rounded border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground disabled:opacity-60"
            title="Refresh all market quotes, chart, and news"
          >
            <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {/* Guided Mode Plain-English Orientation */}
      {isGuided && (
        <div className="rounded-md border border-border bg-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5 max-w-2xl">
            <div className="font-semibold text-foreground">
              Guided Mode is active — essential market &amp; portfolio context first
            </div>
            <p className="text-muted-foreground">
              Technical columns (RSI, regime signals) and quant shortcuts are tucked away so you can focus on market direction, your holdings, and company research.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link to="/learn" className="rounded border border-border bg-background px-2.5 py-1 font-medium hover:bg-accent">
              Try ₹10,000 Experiment
            </Link>
            <button
              type="button"
              onClick={() => setMode("advanced")}
              className="rounded border border-border bg-background px-2.5 py-1 font-medium hover:bg-accent"
            >
              Switch to Advanced
            </button>
          </div>
        </div>
      )}

      {/* Factual Daily Market Briefing */}
      {!indicesLoading && indexQuotes.length > 0 && (
        <div className="rounded-md border border-border bg-card px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="text-muted-foreground">
            <span className="font-semibold text-foreground mr-1.5">Daily Briefing:</span>
            {(() => {
              const nifty = indexQuotes.find((q) => q.symbol === "^NSEI");
              const topSec = sectorPerf[0];
              const parts: string[] = [];
              if (nifty) {
                parts.push(
                  `NIFTY 50 at ${nifty.price.toLocaleString("en-IN", { maximumFractionDigits: 2 })} (${nifty.changePercent >= 0 ? "+" : ""}${nifty.changePercent.toFixed(2)}% 1D)`
                );
              }
              if (breadth.adv + breadth.dec > 0) {
                parts.push(`Breadth: ${breadth.adv} advancing, ${breadth.dec} declining`);
              }
              if (topSec) {
                parts.push(
                  `Leading tracked sector: ${topSec.sector} (${topSec.avgChange >= 0 ? "+" : ""}${topSec.avgChange.toFixed(2)}%)`
                );
              }
              return parts.join(" · ");
            })()}
          </div>
          <div className="flex items-center gap-3 font-medium">
            <Link to="/portfolio" className="text-primary hover:underline">
              Portfolio X-Ray →
            </Link>
            <Link to="/plan" className="text-primary hover:underline">
              Plan &amp; SIP →
            </Link>
            <Link to="/help" className="text-muted-foreground hover:text-foreground">
              Methodology
            </Link>
          </div>
        </div>
      )}

      {/* Portfolio Intelligence Summary Strip */}
      <section className="rounded-md border border-border bg-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {portfolioXray.isSample ? "Sample Portfolio Summary" : "Your Portfolio Summary"}
            </span>
            <span className="text-[11px] text-muted-foreground">
              · {portfolioXray.holdingsCount} holdings ·{" "}
              <GlossaryTooltip term="HHI">HHI</GlossaryTooltip> {portfolioXray.hhi} ({portfolioXray.diversificationLabel})
            </span>
          </div>
          <div className="flex flex-wrap items-baseline gap-4 text-sm tabular-nums pt-0.5">
            <span>
              Value: <strong>{formatCurrency(portfolioXray.totalCurrent)}</strong>
            </span>
            <span className={portfolioXray.totalPnl >= 0 ? "text-gain font-medium" : "text-loss font-medium"}>
              P&amp;L: {portfolioXray.totalPnl >= 0 ? "+" : ""}
              {formatCurrency(portfolioXray.totalPnl)} ({portfolioXray.totalPnlPct >= 0 ? "+" : ""}
              {portfolioXray.totalPnlPct.toFixed(2)}%)
            </span>
            {portfolioXray.sectors[0] && (
              <span className="text-xs text-muted-foreground">
                Top sector: {portfolioXray.sectors[0].sector} ({portfolioXray.sectors[0].weightPct.toFixed(1)}%)
              </span>
            )}
          </div>
        </div>
        <Link
          to="/portfolio"
          className="rounded border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
        >
          Open Portfolio X-Ray →
        </Link>
      </section>

      {/* Benchmark Indices Grid */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {indicesLoading
          ? INDEX_SYMBOLS.map((idx) => <Skeleton key={idx.symbol} height={82} />)
          : INDEX_SYMBOLS.map((meta) => {
              const q = indexQuotes.find(
                (item) => item.symbol === meta.symbol || item.ticker === meta.symbol
              );
              const pos = (q?.changePercent ?? 0) >= 0;
              return (
                <div
                  key={meta.symbol}
                  className="rounded-md border border-border bg-card px-4 py-3"
                >
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="font-medium tracking-wide">{meta.label}</span>
                    <span className="font-mono">{meta.exchange}</span>
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <span className="font-mono text-lg font-semibold tabular-nums">
                      {q ? q.price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—"}
                    </span>
                    {q && (
                      <span
                        className={`font-mono text-xs font-medium tabular-nums ${
                          pos ? "text-gain" : "text-loss"
                        }`}
                      >
                        {pos ? "+" : ""}
                        {q.changePercent.toFixed(2)}%
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
      </section>

      {/* Main Chart + Sector Performance */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-md border border-border bg-card p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">NIFTY 50 Performance</h2>
              <p className="text-[11px] text-muted-foreground font-mono">
                ^NSEI · {niftyHist?.points?.length || 0} bars ({chartPeriod.toUpperCase()})
              </p>
            </div>
            <div className="flex items-center gap-1 rounded border border-border bg-background p-0.5">
              {(["1mo", "3mo", "6mo", "1y"] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setChartPeriod(p)}
                  className={`rounded px-2 py-0.5 font-mono text-[11px] transition ${
                    chartPeriod === p
                      ? "bg-accent font-semibold text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {p.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="h-60 w-full">
            {histLoading || !niftyHist?.points?.length ? (
              <Skeleton height={240} />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={niftyHist.points} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="niftyFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(152 69% 44%)" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="hsl(152 69% 44%)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={28}
                  />
                  <YAxis
                    domain={["auto", "auto"]}
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    tickLine={false}
                    axisLine={false}
                    width={58}
                    tickFormatter={(v: number) => v.toLocaleString("en-IN")}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      borderColor: "hsl(var(--border))",
                      borderRadius: "6px",
                      fontSize: "11px",
                    }}
                    formatter={(v: number) => [v.toLocaleString("en-IN", { maximumFractionDigits: 2 }), "Close"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="close"
                    stroke="hsl(152 69% 44%)"
                    strokeWidth={1.75}
                    fill="url(#niftyFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Sector Performance + Quick Workbench */}
        <div className="rounded-md border border-border bg-card p-4 flex flex-col justify-between gap-4">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Tracked Watchlist Breadth (16 NSE)</h2>
              <Link to="/technicals" className="text-[11px] text-primary hover:underline">
                Heatmap
              </Link>
            </div>
            <div className="space-y-2">
              {sectorPerf.length === 0 ? (
                <Skeleton height={160} />
              ) : (
                sectorPerf.map((s) => {
                  const pos = s.avgChange >= 0;
                  return (
                    <div
                      key={s.sector}
                      className="flex items-center justify-between border-b border-border/60 pb-1.5 text-xs last:border-0"
                    >
                      <span className="text-foreground">{s.sector}</span>
                      <span className={`font-mono tabular-nums font-medium ${pos ? "text-gain" : "text-loss"}`}>
                        {pos ? "+" : ""}
                        {s.avgChange.toFixed(2)}%
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {isAdvanced ? (
            <div className="border-t border-border pt-3 flex flex-wrap gap-2">
              <Link
                to="/quant"
                className="flex-1 rounded border border-border bg-background px-2.5 py-1.5 text-center text-xs font-medium hover:bg-accent"
              >
                Quant Lab
              </Link>
              <Link
                to="/advanced"
                className="flex-1 rounded border border-border bg-background px-2.5 py-1.5 text-center text-xs font-medium hover:bg-accent"
              >
                Portfolio Opt
              </Link>
            </div>
          ) : (
            <div className="border-t border-border pt-3 flex flex-wrap gap-2">
              <Link
                to="/explore"
                className="flex-1 rounded border border-border bg-background px-2.5 py-1.5 text-center text-xs font-medium hover:bg-accent"
              >
                Discover Stocks
              </Link>
              <Link
                to="/plan"
                className="flex-1 rounded border border-border bg-background px-2.5 py-1.5 text-center text-xs font-medium hover:bg-accent"
              >
                Plan Goals
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Watchlist / Core Equities Table + Live News */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-md border border-border bg-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold">
              {user && watchlistItems.length > 0 ? "Your Watchlist" : "Core NSE Equities"}
            </h2>
            <Link to="/watchlist" className="text-[11px] text-primary hover:underline">
              Manage
            </Link>
          </div>

          {tableLoading ? (
            <div className="p-4">
              <Skeleton height={220} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 text-[11px] text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Ticker</th>
                    <th className="px-3 py-2 font-medium text-right">Price</th>
                    <th className="px-3 py-2 font-medium text-right">1D Change</th>
                    {isAdvanced && (
                      <th className="px-3 py-2 font-medium text-right">
                        <GlossaryTooltip term="RSI">RSI (14)</GlossaryTooltip>
                      </th>
                    )}
                    <th className="px-3 py-2 font-medium text-right">Volume</th>
                    <th className="px-4 py-2 font-medium text-right">{isAdvanced ? "Signal" : "Research"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {(tableQuotes?.quotes || []).map((q) => {
                    const pos = q.changePercent >= 0;
                    const cur = q.currency === "INR" ? "₹" : "$";
                    return (
                      <tr key={q.ticker} className="hover:bg-accent/40 transition">
                        <td className="px-4 py-2.5">
                          <Link
                            to={`/stock/${q.symbol}?ex=${q.exchange}`}
                            className="font-mono font-semibold text-foreground hover:text-primary"
                          >
                            {q.symbol}
                          </Link>
                          <div className="text-[11px] text-muted-foreground truncate max-w-[180px]">
                            {q.name}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-medium">
                          {cur}
                          {q.price.toFixed(2)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono tabular-nums font-medium ${
                            pos ? "text-gain" : "text-loss"
                          }`}
                        >
                          {pos ? "+" : ""}
                          {q.changePercent.toFixed(2)}%
                        </td>
                        {isAdvanced && (
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                            {q.rsi}
                          </td>
                        )}
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                          {formatVolume(q.volume)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {isAdvanced ? (
                            <span className="rounded border border-border px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                              {q.trend}
                            </span>
                          ) : (
                            <Link
                              to={`/stock/${q.symbol}?ex=${q.exchange}`}
                              className="text-[11px] font-medium text-foreground hover:underline"
                            >
                              Inspect →
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Live Financial News */}
        <div className="rounded-md border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Market News Wire</h2>
            <Link to="/news" className="text-[11px] text-primary hover:underline">
              All news
            </Link>
          </div>
          {newsLoading ? (
            <Skeleton height={220} />
          ) : news.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6">No recent headlines available.</p>
          ) : (
            <div className="space-y-3">
              {news.slice(0, 5).map((item, i) => (
                <a
                  key={i}
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block border-b border-border/60 pb-2.5 last:border-0 hover:text-primary transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-medium leading-snug line-clamp-2">{item.title}</p>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground mt-0.5" />
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-muted-foreground">
                    {item.source} · {item.time}
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
