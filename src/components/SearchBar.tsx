import { useEffect, useRef, useState } from "react";
import { Search, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { stocksApi, searchLocalCatalog, resolveDirectTickerOptions, type SearchResult } from "@/services/stocks";

const DEFAULT_SUGGESTIONS: SearchResult[] = [
  { symbol: "RELIANCE", ticker: "RELIANCE.NS", name: "Reliance Industries", exchange: "NSE", type: "EQUITY" },
  { symbol: "TCS", ticker: "TCS.NS", name: "Tata Consultancy Services", exchange: "NSE", type: "EQUITY" },
  { symbol: "HDFCBANK", ticker: "HDFCBANK.NS", name: "HDFC Bank", exchange: "NSE", type: "EQUITY" },
  { symbol: "INFY", ticker: "INFY.NS", name: "Infosys", exchange: "NSE", type: "EQUITY" },
  { symbol: "ICICIBANK", ticker: "ICICIBANK.NS", name: "ICICI Bank", exchange: "NSE", type: "EQUITY" },
  { symbol: "^NSEI", ticker: "^NSEI", name: "NIFTY 50 Index", exchange: "NSE", type: "INDEX" },
  { symbol: "AAPL", ticker: "AAPL", name: "Apple Inc", exchange: "NASDAQ", type: "EQUITY" },
];

interface Props {
  placeholder?: string;
  size?: "compact" | "large";
  onSelect?: (result: SearchResult) => void;
  autoFocus?: boolean;
}

export function SearchBar({ placeholder = "Search stocks (e.g. RELIANCE, AAPL, INFY)…", size = "large", onSelect, autoFocus }: Props) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const navigate = useNavigate();
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!q || q.length < 1) {
      setResults([]);
      return;
    }
    const instant = [...searchLocalCatalog(q), ...resolveDirectTickerOptions(q)].slice(0, 8);
    setResults(instant);

    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const { results: merged } = await stocksApi.search(q);
        setResults(merged);
      } catch {
        setResults(instant);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const displayed = q.length > 0 ? results : DEFAULT_SUGGESTIONS;

  const handleSelect = (r: SearchResult) => {
    setOpen(false);
    setQ("");
    setResults([]);
    if (onSelect) onSelect(r);
    else navigate(`/stock/${r.symbol}?ex=${r.exchange}`);
  };

  const inputClass =
    size === "large"
      ? "w-full rounded-md border border-border bg-card pl-11 pr-4 py-3 text-sm focus:ring-1 focus:ring-primary outline-none transition"
      : "w-full rounded border border-border bg-card pl-8 pr-3 py-1.5 text-xs focus:ring-1 focus:ring-primary outline-none";

  return (
    <div ref={wrapRef} className="relative w-full">
      <Search className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted-foreground ${size === "large" ? "left-3.5 h-4 w-4" : "left-2.5 h-3.5 w-3.5"}`} />
      <input
        autoFocus={autoFocus}
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActiveIdx(-1); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActiveIdx((i) => Math.min(displayed.length - 1, i + 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActiveIdx((i) => Math.max(0, i - 1)); }
          else if (e.key === "Enter") {
            e.preventDefault();
            const target = displayed[activeIdx] || displayed[0];
            if (target) handleSelect(target);
          }
          else if (e.key === "Escape") setOpen(false);
        }}
        placeholder={placeholder}
        className={inputClass}
      />
      {loading && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 animate-spin text-muted-foreground" />}
      {open && (
        <div className="absolute z-50 mt-1.5 max-h-80 w-full min-w-[260px] overflow-y-auto rounded-md border border-border bg-popover shadow-md">
          <div className="border-b border-border px-3 py-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {q.length > 0 ? "Matching Instruments" : "Popular Instruments"}
          </div>
          {displayed.length === 0 && !loading && (
            <div className="p-3 text-xs text-muted-foreground">No matches. Try RELIANCE, TCS, or AAPL.</div>
          )}
          {displayed.map((r, i) => (
            <button
              key={r.ticker}
              type="button"
              onMouseEnter={() => setActiveIdx(i)}
              onClick={() => handleSelect(r)}
              className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition ${i === activeIdx ? "bg-accent" : "hover:bg-accent/60"}`}
            >
              <div className="min-w-0 flex-1">
                <div className="font-mono font-semibold truncate">{r.symbol}</div>
                <div className="text-[11px] text-muted-foreground truncate">{r.name}</div>
              </div>
              <span className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-medium text-secondary-foreground">{r.exchange}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
