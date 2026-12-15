import { useEffect, useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";
import { stocksApi, type NewsItem } from "@/services/stocks";
import { SearchBar } from "@/components/SearchBar";
import { Skeleton } from "@/components/Skeleton";

const WATCH_TICKERS = [
  { symbol: "^NSEI", exchange: "NSE", label: "NIFTY 50" },
  { symbol: "RELIANCE", exchange: "NSE", label: "RELIANCE" },
  { symbol: "TCS", exchange: "NSE", label: "TCS" },
  { symbol: "HDFCBANK", exchange: "NSE", label: "HDFCBANK" },
  { symbol: "INFY", exchange: "NSE", label: "INFY" },
  { symbol: "AAPL", exchange: "NASDAQ", label: "AAPL" },
];

export default function NewsTerminal() {
  const [selected, setSelected] = useState(WATCH_TICKERS[1]);
  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");

  const loadNews = async (sym: string, ex: string) => {
    setLoading(true);
    try {
      const res = await stocksApi.news(sym, ex);
      setItems(res.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadNews(selected.symbol, selected.exchange);
  }, [selected]);

  const filtered = items.filter(
    (n) =>
      !filter.trim() ||
      n.title.toLowerCase().includes(filter.toLowerCase()) ||
      n.source.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-[1200px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Market News Wire</h1>
          <p className="text-xs text-muted-foreground">
            Direct publisher headlines retrieved from Yahoo Finance for {selected.label} ({selected.exchange}).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="w-60">
            <SearchBar
              size="compact"
              placeholder="Load news for any NSE/BSE ticker..."
              onSelect={(r) => setSelected({ symbol: r.symbol, exchange: r.exchange, label: r.symbol })}
            />
          </div>
          <button
            onClick={() => void loadNews(selected.symbol, selected.exchange)}
            className="inline-flex items-center gap-1 rounded border border-border bg-card px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className="h-3 w-3" /> Refresh
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {WATCH_TICKERS.map((t) => (
            <button
              key={t.symbol}
              onClick={() => setSelected(t)}
              className={`rounded border px-2.5 py-1 font-mono text-xs transition ${
                selected.symbol === t.symbol
                  ? "border-primary bg-primary/10 text-primary font-semibold"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter headlines or publisher..."
          className="w-full sm:w-64 rounded border border-border bg-card px-3 py-1.5 text-xs outline-none focus:ring-1 focus:ring-primary"
        />
      </div>

      <div className="rounded-md border border-border bg-card divide-y divide-border">
        {loading ? (
          <div className="p-4">
            <Skeleton height={240} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            No headlines returned for {selected.label}. Try another ticker or refresh.
          </div>
        ) : (
          filtered.map((item, idx) => (
            <div key={idx} className="flex items-center justify-between gap-3 p-4 hover:bg-accent/30 transition">
              <div className="space-y-1 min-w-0">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-foreground hover:text-primary inline-flex items-center gap-1.5"
                >
                  <span>{item.title}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                </a>
                <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                  <span>{item.source}{item.aggregator ? ` · via ${item.aggregator}` : ""}</span>
                  <span>·</span>
                  <span>{item.time}</span>
                  <span>·</span>
                  <span>{selected.label} ({selected.exchange})</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
