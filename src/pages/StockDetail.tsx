import { useState } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { ArrowUpRight, ArrowDownRight, ExternalLink, ArrowLeft } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { Skeleton } from "@/components/Skeleton";
import { StockAvatar } from "@/components/StockAvatar";
import { WatchlistButton } from "@/components/WatchlistButton";
import { PriceAlertButton } from "@/components/PriceAlertButton";
import { GlossaryTooltip } from "@/components/GlossaryTooltip";
import { NextActions } from "@/components/NextActions";
import { useExperienceMode } from "@/contexts/ExperienceModeContext";
import { useStock, useStockHistory, useStockNews } from "@/hooks/useStock";
import { formatCurrency, formatLargeNumber, formatVolume } from "@/services/stocks";

const PERIODS = [
  { key: "1w", label: "1W" },
  { key: "1mo", label: "1M" },
  { key: "3mo", label: "3M" },
  { key: "6mo", label: "6M" },
  { key: "1y", label: "1Y" },
  { key: "5y", label: "5Y" },
];

type TabKey = "overview" | "fundamentals" | "technicals" | "news" | "history";

export default function StockDetail() {
  const { symbol } = useParams<{ symbol: string }>();
  const [params] = useSearchParams();
  const exchange = params.get("ex") || "NSE";
  const [period, setPeriod] = useState("1y");
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const { isGuided, setMode } = useExperienceMode();

  const { data: q, isLoading: qLoading, error } = useStock(symbol, exchange);
  const { data: hist, isLoading: histLoading } = useStockHistory(symbol, exchange, period);
  const { data: news } = useStockNews(symbol, exchange);

  if (error) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center space-y-3">
        <h1 className="text-lg font-semibold">Unable to load {symbol}</h1>
        <p className="text-xs text-muted-foreground">
          The upstream market data provider did not return a valid instrument for {symbol} ({exchange}).
        </p>
        <Link to="/" className="inline-block text-xs font-medium text-primary hover:underline">
          ← Back to Market Overview
        </Link>
      </div>
    );
  }

  const positive = (q?.changePercent ?? 0) >= 0;
  const range52Span = q && q.week52High > q.week52Low ? q.week52High - q.week52Low : 1;
  const range52Pos = q
    ? Math.max(0, Math.min(100, ((q.price - q.week52Low) / range52Span) * 100))
    : 50;

  return (
    <div className="mx-auto max-w-[1280px] space-y-4">
      <div className="flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Markets
        </Link>
        {q?.lastUpdated && (
          <span className="font-mono text-[11px] text-muted-foreground">
            Delayed / EOD · {new Date(q.lastUpdated).toLocaleString()}
          </span>
        )}
      </div>

      {/* Instrument Header */}
      {qLoading || !q ? (
        <Skeleton height={110} />
      ) : (
        <div className="rounded-md border border-border bg-card p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <StockAvatar symbol={q.symbol} size={48} />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg font-semibold tracking-tight">{q.symbol}</h1>
                  <span className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium">
                    {q.exchange}
                  </span>
                  <span className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                    {q.currency}
                  </span>
                  {q.stale && (
                    <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-600 dark:text-amber-400">
                      Cached
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground truncate mt-0.5">{q.name}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <WatchlistButton symbol={q.symbol} exchange={q.exchange} />
              <PriceAlertButton symbol={q.symbol} exchange={q.exchange} currentPrice={q.price} currency={q.currency} />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-4 border-t border-border pt-4">
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="text-2xl font-bold font-mono tabular-nums">
                {formatCurrency(q.price, q.currency)}
              </span>
              <span
                className={`inline-flex items-center gap-1 font-mono text-xs font-medium tabular-nums ${
                  positive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {positive ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                {positive ? "+" : ""}
                {q.change.toFixed(2)} ({positive ? "+" : ""}
                {q.changePercent.toFixed(2)}%) 1D
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <Link
                to={`/technicals?ticker=${q.symbol}`}
                className="rounded border border-border bg-background px-2.5 py-1 font-medium hover:bg-accent"
              >
                Technical Workbench
              </Link>
              <Link
                to={`/quant?ticker=${q.symbol}`}
                className="rounded border border-border bg-background px-2.5 py-1 font-medium hover:bg-accent"
              >
                Backtest Strategy
              </Link>
              <Link
                to={`/compare`}
                className="rounded border border-border bg-background px-2.5 py-1 font-medium hover:bg-accent"
              >
                Compare
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-border overflow-x-auto">
        {(
          [
            { key: "overview", label: "Overview" },
            { key: "fundamentals", label: "Fundamentals" },
            { key: "technicals", label: "Technicals" },
            { key: "news", label: "News" },
            { key: "history", label: "Historical Data" },
          ] as { key: TabKey; label: string }[]
        ).map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition whitespace-nowrap ${
              activeTab === t.key
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          {isGuided && q && (
            <div className="rounded-md border border-border bg-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h2 className="text-sm font-semibold">Guided Company Breakdown</h2>
                  <p className="text-xs text-muted-foreground">
                    Organized around the core questions long-term investors ask. Tap any underlined metric to learn what it means.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMode("advanced")}
                  className="rounded border border-border bg-background px-2.5 py-1 text-[11px] font-medium hover:bg-accent"
                >
                  Switch to Advanced Mode
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold text-foreground">A. What does this company do?</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {q.businessSummary
                      ? q.businessSummary
                      : `${q.name} (${q.symbol}) trades on ${q.exchange}${q.sector ? ` in the ${q.sector} sector` : ""}${q.industry ? ` (${q.industry})` : ""}. Detailed business summary is unavailable from the current market feed.`}
                  </p>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-foreground">B &amp; C. Growth &amp; financial health</h3>
                  <div className="grid grid-cols-2 gap-2">
                    <Stat label="Total Revenue (TTM)" value={formatLargeNumber(q.revenue, q.currency)} />
                    <Stat
                      label={<GlossaryTooltip term="Profit Margins">Profit Margin</GlossaryTooltip>}
                      value={q.profitMargin != null && Number.isFinite(q.profitMargin) ? `${q.profitMargin.toFixed(2)}%` : "—"}
                    />
                    <Stat
                      label={<GlossaryTooltip term="ROE" />}
                      value={q.roe != null && Number.isFinite(q.roe) ? `${q.roe.toFixed(2)}%` : "—"}
                    />
                    <Stat
                      label={<GlossaryTooltip term="Debt-to-Equity" />}
                      value={q.debtToEquity != null && Number.isFinite(q.debtToEquity) ? `${q.debtToEquity.toFixed(2)}%` : "—"}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-foreground">D. How is the company valued?</h3>
                  <div className="grid grid-cols-2 gap-2">
                    <Stat
                      label={<GlossaryTooltip term="P/E Ratio" />}
                      value={q.pe != null && Number.isFinite(q.pe) ? q.pe.toFixed(2) : "—"}
                    />
                    <Stat
                      label={<GlossaryTooltip term="P/B" />}
                      value={q.pb != null && Number.isFinite(q.pb) ? q.pb.toFixed(2) : "—"}
                    />
                    <Stat
                      label={<GlossaryTooltip term="Market Cap" />}
                      value={formatLargeNumber(q.marketCap, q.currency)}
                    />
                    <Stat
                      label={<GlossaryTooltip term="Dividend Yield" />}
                      value={q.dividendYield != null && Number.isFinite(q.dividendYield) ? `${q.dividendYield.toFixed(2)}%` : "—"}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold text-foreground">E. What risks should I understand?</h3>
                  <ul className="space-y-1 text-xs text-muted-foreground list-disc pl-4">
                    <li>
                      52-week position: trading at {range52Pos.toFixed(0)}% of its annual range ({formatCurrency(q.week52Low, q.currency)} to {formatCurrency(q.week52High, q.currency)}).
                    </li>
                    {q.debtToEquity != null && Number.isFinite(q.debtToEquity) && (
                      <li>
                        Reported Debt-to-Equity is {q.debtToEquity.toFixed(1)}%
                        {q.debtToEquity > 100 ? " (elevated leverage compared with equity)." : " (moderate or low leverage)."}
                      </li>
                    )}
                    <li>
                      Unavailable metrics display honestly as — rather than estimated figures; compare peers before deciding.
                    </li>
                  </ul>
                </div>
              </div>

              {news && news.items.length > 0 && (
                <div className="border-t border-border pt-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-foreground">F. What has happened recently?</h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab("news")}
                      className="text-[11px] font-medium text-foreground hover:underline"
                    >
                      View all {news.items.length} headlines →
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {news.items.slice(0, 3).map((n, idx) => (
                      <a
                        key={idx}
                        href={n.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded border border-border bg-background/60 p-2.5 text-xs hover:bg-accent/50 transition space-y-1"
                      >
                        <div className="font-medium line-clamp-2">{n.title}</div>
                        <div className="font-mono text-[10px] text-muted-foreground">
                          {n.source} · {n.time}
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="rounded-md border border-border bg-card p-5">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <h2 className="text-sm font-semibold">Price History ({period.toUpperCase()})</h2>
              <div className="inline-flex rounded border border-border bg-background p-0.5">
                {PERIODS.map((p) => (
                  <button
                    key={p.key}
                    onClick={() => setPeriod(p.key)}
                    className={`px-2.5 py-1 text-[11px] font-mono font-medium rounded transition ${
                      period === p.key
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {histLoading || !hist ? (
              <Skeleton height={300} />
            ) : (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={hist.points}>
                    <defs>
                      <linearGradient id="stockDetailFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={positive ? "#10b981" : "#f43f5e"} stopOpacity={0.22} />
                        <stop offset="100%" stopColor={positive ? "#10b981" : "#f43f5e"} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={30}
                    />
                    <YAxis
                      domain={["auto", "auto"]}
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      axisLine={false}
                      tickLine={false}
                      width={60}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "6px",
                        fontSize: "12px",
                      }}
                      formatter={(val: number) => [formatCurrency(val, q?.currency || "INR"), "Close"]}
                    />
                    <Area
                      type="monotone"
                      dataKey="close"
                      stroke={positive ? "#10b981" : "#f43f5e"}
                      strokeWidth={1.75}
                      fill="url(#stockDetailFill)"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {q && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-md border border-border bg-card p-5 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Session Summary</h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <Stat label="Previous Close" value={formatCurrency(q.previousClose, q.currency)} />
                  <Stat label="Open" value={formatCurrency(q.open, q.currency)} />
                  <Stat label="Day High" value={formatCurrency(q.high, q.currency)} />
                  <Stat label="Day Low" value={formatCurrency(q.low, q.currency)} />
                  <Stat label="Volume" value={formatVolume(q.volume)} />
                  <Stat label="20D Avg Volume" value={formatVolume(q.avgVolume)} />
                </div>
              </div>

              <div className="rounded-md border border-border bg-card p-5 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">52-Week Price Range</h3>
                <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                  <span>{formatCurrency(q.week52Low, q.currency)}</span>
                  <span className="text-muted-foreground">Current: {formatCurrency(q.price, q.currency)}</span>
                  <span>{formatCurrency(q.week52High, q.currency)}</span>
                </div>
                <div className="relative h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="absolute top-0 bottom-0 w-2 rounded-full bg-primary"
                    style={{ left: `calc(${range52Pos}% - 4px)` }}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Trading at {range52Pos.toFixed(1)}% of its 52-week range.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "fundamentals" && q && (
        <div className="rounded-md border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-sm font-semibold">Key Valuation &amp; Fundamental Metrics</h2>
            <span className="text-[11px] text-muted-foreground">
              {q.sector ? `${q.sector}${q.industry ? ` · ${q.industry}` : ""}` : "Fundamental Metrics"}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <Stat label={<GlossaryTooltip term="Market Cap" />} value={formatLargeNumber(q.marketCap, q.currency)} />
            <Stat label={<GlossaryTooltip term="P/E Ratio" />} value={q.pe != null && Number.isFinite(q.pe) ? q.pe.toFixed(2) : "—"} />
            <Stat label="Forward P/E" value={q.forwardPE != null && Number.isFinite(q.forwardPE) ? q.forwardPE.toFixed(2) : "—"} />
            <Stat label="Price / Book (P/B)" value={q.pb != null && Number.isFinite(q.pb) ? q.pb.toFixed(2) : "—"} />
            <Stat label={<GlossaryTooltip term="EPS" />} value={q.eps != null && Number.isFinite(q.eps) ? formatCurrency(q.eps, q.currency) : "—"} />
            <Stat label="Dividend Yield" value={q.dividendYield != null && Number.isFinite(q.dividendYield) ? `${q.dividendYield.toFixed(2)}%` : "—"} />
            <Stat label="Return on Equity (ROE)" value={q.roe != null && Number.isFinite(q.roe) ? `${q.roe.toFixed(2)}%` : "—"} />
            <Stat label="Profit Margin" value={q.profitMargin != null && Number.isFinite(q.profitMargin) ? `${q.profitMargin.toFixed(2)}%` : "—"} />
            <Stat label="Debt / Equity (%)" value={q.debtToEquity != null && Number.isFinite(q.debtToEquity) ? `${q.debtToEquity.toFixed(2)}%` : "—"} />
            <Stat label="Total Revenue (TTM)" value={formatLargeNumber(q.revenue, q.currency)} />
            <Stat label="52W High" value={formatCurrency(q.week52High, q.currency)} />
            <Stat label="52W Low" value={formatCurrency(q.week52Low, q.currency)} />
          </div>
          {q.businessSummary && (
            <div className="border-t border-border pt-3 space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Business Overview</div>
              <p className="text-xs text-muted-foreground leading-relaxed">{q.businessSummary}</p>
            </div>
          )}
        </div>
      )}

      {activeTab === "technicals" && q && (
        <div className="rounded-md border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-sm font-semibold">Technical Indicators (1Y Daily Bars)</h2>
            <Link to={`/technicals?ticker=${q.symbol}`} className="text-xs font-medium text-primary hover:underline">
              Open Full Technical Workbench →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <Stat label={<GlossaryTooltip term="RSI" />} value={`${q.rsi.toFixed(2)}`} />
            <Stat label="50D SMA" value={formatCurrency(q.movingAvg50, q.currency)} />
            <Stat label="200D SMA" value={formatCurrency(q.movingAvg200, q.currency)} />
            <Stat label={<GlossaryTooltip term="MACD" />} value={`${q.macd.toFixed(3)} / ${q.macdSignal.toFixed(3)}`} />
            <Stat label="Bollinger Upper (20,2)" value={formatCurrency(q.bollingerUpper, q.currency)} />
            <Stat label="Bollinger Lower (20,2)" value={formatCurrency(q.bollingerLower, q.currency)} />
            <Stat label="Regime Signal Count" value={`${q.bullishSignals} / 4 (${q.trend})`} />
          </div>
          <p className="text-[11px] text-muted-foreground border-t border-border pt-3">
            Technical indicators are backward-looking mathematical transformations of price and volume. They are not investment advice.
          </p>
        </div>
      )}

      {activeTab === "news" && (
        <div className="rounded-md border border-border bg-card divide-y divide-border">
          {!news ? (
            <div className="p-4"><Skeleton height={180} /></div>
          ) : news.items.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              No recent publisher headlines returned for {symbol}.
            </div>
          ) : (
            news.items.map((n, i) => (
              <div key={i} className="flex items-center justify-between gap-3 p-4 hover:bg-accent/30 transition">
                <div className="min-w-0 space-y-1">
                  <a
                    href={n.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium hover:text-primary inline-flex items-center gap-1.5"
                  >
                    <span>{n.title}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  </a>
                  <div className="font-mono text-[11px] text-muted-foreground">
                    {n.source} · {n.time}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "history" && (
        <div className="rounded-md border border-border bg-card overflow-x-auto">
          {histLoading || !hist ? (
            <div className="p-4"><Skeleton height={220} /></div>
          ) : (
            <table className="w-full text-xs">
              <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">Date</th>
                  <th className="px-4 py-2.5 text-right font-medium">Open</th>
                  <th className="px-4 py-2.5 text-right font-medium">High</th>
                  <th className="px-4 py-2.5 text-right font-medium">Low</th>
                  <th className="px-4 py-2.5 text-right font-medium">Close</th>
                  <th className="px-4 py-2.5 text-right font-medium">Volume</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono tabular-nums">
                {[...hist.points].reverse().slice(0, 40).map((pt) => (
                  <tr key={pt.date} className="hover:bg-accent/30">
                    <td className="px-4 py-2 text-left">{pt.date}</td>
                    <td className="px-4 py-2 text-right">{pt.open.toFixed(2)}</td>
                    <td className="px-4 py-2 text-right">{pt.high.toFixed(2)}</td>
                    <td className="px-4 py-2 text-right">{pt.low.toFixed(2)}</td>
                    <td className="px-4 py-2 text-right font-semibold">{pt.close.toFixed(2)}</td>
                    <td className="px-4 py-2 text-right text-muted-foreground">{formatVolume(pt.volume)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {q && (
        <NextActions
          items={[
            {
              label: `Compare ${q.symbol} with peers`,
              description: "View side-by-side price performance and valuation metrics.",
              to: "/compare",
            },
            {
              label: "Inspect Technical Workbench",
              description: "Overlay RSI, MACD, and moving averages on daily bars.",
              to: `/technicals?ticker=${q.symbol}`,
            },
            {
              label: "Backtest a historical rule",
              description: "Test how systematic rules performed with realistic costs.",
              to: `/quant?ticker=${q.symbol}`,
            },
          ]}
        />
      )}
    </div>
  );
}

function Stat({ label, value }: { label: React.ReactNode; value: string }) {
  return (
    <div className="rounded border border-border bg-background/50 px-3 py-2.5">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums">{value}</div>
    </div>
  );
}
