import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpDown, ChevronDown, ChevronUp, RefreshCw, Search } from "lucide-react";
import { ALL_INDIAN, GLOBAL_STOCKS, SECTORS } from "@/data/catalog";
import { useStocks } from "@/hooks/useStock";
import { formatCurrency, formatVolume } from "@/services/stocks";
import { Skeleton } from "@/components/Skeleton";

const UNIVERSE = [...ALL_INDIAN, ...GLOBAL_STOCKS];
const UNIVERSE_ITEMS = UNIVERSE.slice(0, 30).map((s) => ({ symbol: s.symbol, exchange: s.exchange }));
const META_MAP = new Map(UNIVERSE.map((s) => [s.symbol, s]));

const SECTOR_NAMES = ["All", ...Array.from(new Set(UNIVERSE.map((s) => s.sector)))];
type SortKey = "symbol" | "price" | "changePercent" | "rsi" | "volume";

export default function Sectors() {
  const [exchangeFilter, setExchangeFilter] = useState<"ALL" | "NSE" | "NASDAQ">("ALL");
  const [sectorFilter, setSectorFilter] = useState<string>("All");
  const [rsiFilter, setRsiFilter] = useState<"ALL" | "OVERSOLD" | "NEUTRAL" | "OVERBOUGHT">("ALL");
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("changePercent");
  const [sortAsc, setSortAsc] = useState(false);
  const [showSectorNotes, setShowSectorNotes] = useState(false);

  const { data, isLoading, refetch, isFetching } = useStocks(UNIVERSE_ITEMS);
  const quotes = data?.quotes || [];

  const breadth = useMemo(() => {
    let adv = 0;
    let dec = 0;
    let flat = 0;
    for (const q of quotes) {
      if (q.changePercent > 0.05) adv++;
      else if (q.changePercent < -0.05) dec++;
      else flat++;
    }
    return { adv, dec, flat };
  }, [quotes]);

  const filtered = useMemo(() => {
    const qLower = query.trim().toLowerCase();
    return quotes
      .filter((item) => {
        const meta = META_MAP.get(item.symbol);
        if (exchangeFilter !== "ALL" && item.exchange !== exchangeFilter) return false;
        if (sectorFilter !== "All" && meta?.sector !== sectorFilter) return false;
        if (rsiFilter === "OVERSOLD" && item.rsi >= 35) return false;
        if (rsiFilter === "NEUTRAL" && (item.rsi < 35 || item.rsi > 65)) return false;
        if (rsiFilter === "OVERBOUGHT" && item.rsi <= 65) return false;
        if (qLower && !item.symbol.toLowerCase().includes(qLower) && !item.name.toLowerCase().includes(qLower)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        let diff = 0;
        if (sortKey === "symbol") diff = a.symbol.localeCompare(b.symbol);
        else diff = (a[sortKey] ?? 0) - (b[sortKey] ?? 0);
        return sortAsc ? diff : -diff;
      });
  }, [quotes, exchangeFilter, sectorFilter, rsiFilter, query, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(key === "symbol");
    }
  };

  const activeSectorMeta = useMemo(() => {
    if (sectorFilter === "All") return null;
    return SECTORS.find((s) => s.name.toLowerCase().includes(sectorFilter.toLowerCase())) || null;
  }, [sectorFilter]);

  return (
    <div className="mx-auto max-w-[1400px] space-y-4">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Markets &amp; Equity Screener</h1>
          <p className="text-xs text-muted-foreground">
            Curated {UNIVERSE_ITEMS.length}-stock NSE &amp; NASDAQ screening universe · Delayed / EOD quotes
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="hidden sm:flex items-center gap-2 rounded border border-border bg-card px-2.5 py-1 font-mono text-[11px]">
            <span className="text-emerald-600 dark:text-emerald-400">Adv {breadth.adv}</span>
            <span className="text-muted-foreground">·</span>
            <span className="text-rose-600 dark:text-rose-400">Dec {breadth.dec}</span>
            <span className="text-muted-foreground">·</span>
            <span className="text-muted-foreground">Flat {breadth.flat}</span>
          </div>
          <button
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-md border border-border bg-card p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* Exchange Filter */}
            <div className="inline-flex rounded border border-border bg-background p-0.5 text-xs">
              {(["ALL", "NSE", "NASDAQ"] as const).map((ex) => (
                <button
                  key={ex}
                  onClick={() => setExchangeFilter(ex)}
                  className={`rounded px-2.5 py-1 font-medium transition ${
                    exchangeFilter === ex
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {ex === "ALL" ? "All Exchanges" : ex}
                </button>
              ))}
            </div>

            {/* RSI Filter */}
            <select
              value={rsiFilter}
              onChange={(e) => setRsiFilter(e.target.value as typeof rsiFilter)}
              aria-label="Filter by RSI"
              className="rounded border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="ALL">RSI: All</option>
              <option value="OVERSOLD">RSI &lt; 35 (Oversold)</option>
              <option value="NEUTRAL">RSI 35 – 65 (Neutral)</option>
              <option value="OVERBOUGHT">RSI &gt; 65 (Overbought)</option>
            </select>
          </div>

          {/* Search */}
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter ticker or company..."
              className="w-full rounded border border-border bg-background pl-8 pr-3 py-1.5 text-xs outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        {/* Sector Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {SECTOR_NAMES.map((sec) => (
            <button
              key={sec}
              onClick={() => setSectorFilter(sec)}
              className={`rounded border px-2.5 py-1 text-xs transition ${
                sectorFilter === sec
                  ? "border-primary bg-primary/10 text-primary font-medium"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              {sec}
            </button>
          ))}
        </div>

        {/* Expandable Sector Context (collapsed by default) */}
        {activeSectorMeta && (
          <div className="border-t border-border pt-2">
            <button
              onClick={() => setShowSectorNotes((p) => !p)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              {showSectorNotes ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              Sector Notes: {activeSectorMeta.name} ({activeSectorMeta.indexName})
            </button>
            {showSectorNotes && (
              <div className="mt-2 rounded border border-border bg-background/60 p-3 text-xs space-y-2">
                <p className="text-muted-foreground leading-relaxed">{activeSectorMeta.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  {activeSectorMeta.drivers.map((d) => (
                    <span key={d} className="rounded border border-border bg-card px-2 py-0.5 text-[11px]">
                      {d}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Screener Table */}
      <div className="rounded-md border border-border bg-card overflow-hidden">
        {isLoading ? (
          <div className="p-4">
            <Skeleton height={320} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-muted-foreground">
            No instruments match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 text-[11px] text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">
                    <button onClick={() => toggleSort("symbol")} className="inline-flex items-center gap-1 hover:text-foreground">
                      Instrument <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-medium">Exchange</th>
                  <th className="px-3 py-2.5 font-medium">Sector</th>
                  <th className="px-3 py-2.5 font-medium text-right">
                    <button onClick={() => toggleSort("price")} className="inline-flex items-center gap-1 hover:text-foreground">
                      Price <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-medium text-right">
                    <button onClick={() => toggleSort("changePercent")} className="inline-flex items-center gap-1 hover:text-foreground">
                      1D Change <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-medium text-right">
                    <button onClick={() => toggleSort("rsi")} className="inline-flex items-center gap-1 hover:text-foreground">
                      RSI (14) <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-medium text-right hidden md:table-cell">52W Range</th>
                  <th className="px-3 py-2.5 font-medium text-right">
                    <button onClick={() => toggleSort("volume")} className="inline-flex items-center gap-1 hover:text-foreground">
                      Volume <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-2.5 font-medium text-right">Trend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filtered.map((q) => {
                  const pos = q.changePercent >= 0;
                  const meta = META_MAP.get(q.symbol);
                  return (
                    <tr key={`${q.symbol}-${q.exchange}`} className="hover:bg-accent/40 transition">
                      <td className="px-4 py-2.5">
                        <Link to={`/stock/${q.symbol}?ex=${q.exchange}`} className="block hover:text-primary">
                          <div className="font-mono font-semibold text-foreground">{q.symbol}</div>
                          <div className="text-[11px] text-muted-foreground truncate max-w-[180px]">{q.name}</div>
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground">{q.exchange}</td>
                      <td className="px-3 py-2.5 text-[11px] text-muted-foreground">{meta?.sector || "—"}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-medium">
                        {formatCurrency(q.price, q.currency)}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-mono tabular-nums font-medium ${
                          pos ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {pos ? "+" : ""}
                        {q.changePercent.toFixed(2)}%
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{q.rsi.toFixed(1)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[11px] text-muted-foreground hidden md:table-cell">
                        {q.week52Low.toFixed(0)} – {q.week52High.toFixed(0)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                        {formatVolume(q.volume)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                            q.trend === "Bullish"
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : q.trend === "Bearish"
                                ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                                : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {q.trend}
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
    </div>
  );
}
