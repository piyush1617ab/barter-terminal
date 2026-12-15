import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpDown, RefreshCw, Search } from "lucide-react";
import { ALL_INDIAN, GLOBAL_STOCKS } from "@/data/catalog";
import { useStocks } from "@/hooks/useStock";
import { formatCurrency, formatVolume } from "@/services/stocks";
import { StockAvatar } from "@/components/StockAvatar";
import { Skeleton } from "@/components/Skeleton";

const UNIVERSE = [...ALL_INDIAN, ...GLOBAL_STOCKS];
const UNIVERSE_BATCH_1 = UNIVERSE.slice(0, 45).map((s) => ({ symbol: s.symbol, exchange: s.exchange }));
const UNIVERSE_BATCH_2 = UNIVERSE.slice(45, 90).map((s) => ({ symbol: s.symbol, exchange: s.exchange }));
const UNIVERSE_BATCH_3 = UNIVERSE.slice(90, 135).map((s) => ({ symbol: s.symbol, exchange: s.exchange }));
const META_MAP = new Map(UNIVERSE.map((s) => [s.symbol, s]));

const INDEX_ITEMS = [
  { symbol: "^NSEI", label: "NIFTY 50", exchange: "NSE" },
  { symbol: "^BSESN", label: "SENSEX", exchange: "BSE" },
  { symbol: "^NSEBANK", label: "BANK NIFTY", exchange: "NSE" },
  { symbol: "^CNXIT", label: "NIFTY IT", exchange: "NSE" },
];

const SECTOR_NAMES = ["All", ...Array.from(new Set(UNIVERSE.map((s) => s.sector)))];
type SortKey = "symbol" | "price" | "changePercent" | "rsi" | "volume";
type DiscoveryView = "all" | "gainers" | "losers" | "active";

export default function Sectors() {
  const [view, setView] = useState<DiscoveryView>("all");
  const [exchangeFilter, setExchangeFilter] = useState<"ALL" | "NSE" | "NASDAQ">("ALL");
  const [sectorFilter, setSectorFilter] = useState<string>("All");
  const [showTechnicals, setShowTechnicals] = useState(false);
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("changePercent");
  const [sortAsc, setSortAsc] = useState(false);

  const { data: idxData, isLoading: idxLoading } = useStocks(
    INDEX_ITEMS.map((i) => ({ symbol: i.symbol, exchange: i.exchange }))
  );
  const { data: data1, isLoading: loading1, refetch: refetch1, isFetching: fetching1 } = useStocks(UNIVERSE_BATCH_1);
  const { data: data2, isLoading: loading2, refetch: refetch2, isFetching: fetching2 } = useStocks(UNIVERSE_BATCH_2);
  const { data: data3, isLoading: loading3, refetch: refetch3, isFetching: fetching3 } = useStocks(UNIVERSE_BATCH_3);
  const isLoading = loading1 && loading2 && loading3;
  const isFetching = fetching1 || fetching2 || fetching3;
  const refetch = () => Promise.all([refetch1(), refetch2(), refetch3()]);
  const quotes = useMemo(
    () => [...(data1?.quotes || []), ...(data2?.quotes || []), ...(data3?.quotes || [])],
    [data1, data2, data3]
  );

  const filtered = useMemo(() => {
    const qLower = query.trim().toLowerCase();
    const list = quotes.filter((item) => {
      const meta = META_MAP.get(item.symbol);
      if (exchangeFilter !== "ALL" && item.exchange !== exchangeFilter) return false;
      if (sectorFilter !== "All" && meta?.sector !== sectorFilter) return false;
      if (view === "gainers" && item.changePercent <= 0) return false;
      if (view === "losers" && item.changePercent >= 0) return false;
      if (qLower && !item.symbol.toLowerCase().includes(qLower) && !item.name.toLowerCase().includes(qLower)) {
        return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (view === "gainers") return b.changePercent - a.changePercent;
      if (view === "losers") return a.changePercent - b.changePercent;
      if (view === "active") return b.volume - a.volume;
      let diff = 0;
      if (sortKey === "symbol") diff = a.symbol.localeCompare(b.symbol);
      else diff = (a[sortKey] ?? 0) - (b[sortKey] ?? 0);
      return sortAsc ? diff : -diff;
    });
  }, [quotes, exchangeFilter, sectorFilter, view, query, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    setView("all");
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(key === "symbol");
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Explore Markets</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Major Indian indices and curated {UNIVERSE.length}-stock screening universe · Delayed / EOD quotes
          </p>
        </div>

        <button
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Major Indian Indices */}
      <section className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {idxLoading
          ? INDEX_ITEMS.map((i) => <Skeleton key={i.symbol} height={74} />)
          : INDEX_ITEMS.map((idx) => {
              const q = idxData?.quotes?.find((x) => x.symbol === idx.symbol || x.ticker === idx.symbol);
              const pos = (q?.changePercent ?? 0) >= 0;
              return (
                <div key={idx.symbol} className="rounded-lg border border-border bg-card px-4 py-3">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-medium">{idx.label}</span>
                    <span>{idx.exchange}</span>
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2 tabular-nums">
                    <span className="text-base font-semibold">
                      {q ? q.price.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : "—"}
                    </span>
                    {q && (
                      <span className={`text-xs font-medium ${pos ? "text-gain" : "text-loss"}`}>
                        {pos ? "+" : ""}
                        {q.changePercent.toFixed(2)}%
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
      </section>

      {/* Discovery Views & Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: "all", label: "All Equities" },
                { key: "gainers", label: "Top Gainers" },
                { key: "losers", label: "Top Losers" },
                { key: "active", label: "Most Traded" },
              ] as { key: DiscoveryView; label: string }[]
            ).map((tab) => (
              <button
                key={tab.key}
                onClick={() => setView(tab.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  view === tab.key
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={exchangeFilter}
              onChange={(e) => setExchangeFilter(e.target.value as typeof exchangeFilter)}
              aria-label="Filter by exchange"
              className="rounded-md border border-border bg-card px-2.5 py-1.5 text-xs outline-none"
            >
              <option value="ALL">All Exchanges</option>
              <option value="NSE">NSE</option>
              <option value="NASDAQ">NASDAQ</option>
            </select>

            <button
              type="button"
              onClick={() => setShowTechnicals((p) => !p)}
              className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                showTechnicals ? "border-foreground text-foreground" : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {showTechnicals ? "Hide Technicals" : "Show RSI & Trend"}
            </button>

            <div className="relative w-52 sm:w-60">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter stocks…"
                className="w-full rounded-md border border-border bg-card pl-8 pr-3 py-1.5 text-xs outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {SECTOR_NAMES.map((sec) => (
            <button
              key={sec}
              onClick={() => setSectorFilter(sec)}
              className={`rounded-md border px-2.5 py-1 text-xs transition ${
                sectorFilter === sec
                  ? "border-foreground bg-accent font-medium text-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {sec}
            </button>
          ))}
        </div>
      </div>

      {/* Equities Table */}
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {isLoading ? (
          <div className="p-4">
            <Skeleton height={320} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            No stocks match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">
                    <button onClick={() => toggleSort("symbol")} className="inline-flex items-center gap-1 hover:text-foreground">
                      Company <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-medium hidden sm:table-cell">Sector</th>
                  <th className="px-3 py-3 font-medium text-right">
                    <button onClick={() => toggleSort("price")} className="inline-flex items-center gap-1 hover:text-foreground">
                      Price <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-medium text-right">
                    <button onClick={() => toggleSort("changePercent")} className="inline-flex items-center gap-1 hover:text-foreground">
                      1D Change <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-medium text-right hidden md:table-cell">52W Range</th>
                  <th className="px-3 py-3 font-medium text-right">
                    <button onClick={() => toggleSort("volume")} className="inline-flex items-center gap-1 hover:text-foreground">
                      Volume <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  {showTechnicals && (
                    <>
                      <th className="px-3 py-3 font-medium text-right">RSI (14)</th>
                      <th className="px-4 py-3 font-medium text-right">Trend</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filtered.map((q) => {
                  const pos = q.changePercent >= 0;
                  const meta = META_MAP.get(q.symbol);
                  return (
                    <tr key={`${q.symbol}-${q.exchange}`} className="hover:bg-accent/40 transition">
                      <td className="px-4 py-3">
                        <Link to={`/stock/${q.symbol}?ex=${q.exchange}`} className="flex items-center gap-3">
                          <StockAvatar symbol={q.symbol} size={30} />
                          <div className="min-w-0">
                            <div className="font-medium text-foreground truncate max-w-[200px]">{q.name}</div>
                            <div className="text-xs text-muted-foreground">{q.symbol} · {q.exchange}</div>
                          </div>
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-xs text-muted-foreground hidden sm:table-cell">{meta?.sector || "—"}</td>
                      <td className="px-3 py-3 text-right tabular-nums font-medium">
                        {formatCurrency(q.price, q.currency)}
                      </td>
                      <td
                        className={`px-3 py-3 text-right tabular-nums font-medium ${
                          pos ? "text-gain" : "text-loss"
                        }`}
                      >
                        {pos ? "+" : ""}
                        {q.changePercent.toFixed(2)}%
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-xs text-muted-foreground hidden md:table-cell">
                        {q.week52Low.toFixed(0)} – {q.week52High.toFixed(0)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-xs text-muted-foreground">
                        {formatVolume(q.volume)}
                      </td>
                      {showTechnicals && (
                        <>
                          <td className="px-3 py-3 text-right tabular-nums text-xs">{q.rsi.toFixed(1)}</td>
                          <td className="px-4 py-3 text-right text-xs text-muted-foreground">{q.trend}</td>
                        </>
                      )}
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
