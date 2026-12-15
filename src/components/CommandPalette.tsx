import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  LayoutDashboard,
  TrendingUp,
  FlaskConical,
  PieChart,
  Newspaper,
  Scale,
  BookOpen,
  Bookmark,
  Briefcase,
  Search,
} from "lucide-react";
import { stocksApi, searchLocalCatalog, resolveDirectTickerOptions, type SearchResult } from "@/services/stocks";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

const ROUTES = [
  { label: "Public Overview", path: "/", icon: LayoutDashboard, group: "Menu" },
  { label: "Home Dashboard", path: "/home", icon: LayoutDashboard, group: "Menu" },
  { label: "Explore Markets & Screener", path: "/explore", icon: TrendingUp, group: "Menu" },
  { label: "Portfolio Intelligence & X-Ray", path: "/portfolio", icon: Briefcase, group: "Menu" },
  { label: "Plan (SIP & Goal Simulator)", path: "/plan", icon: FlaskConical, group: "Menu" },
  { label: "Learn (Barter Learn)", path: "/learn", icon: BookOpen, group: "Menu" },
  { label: "Research Lab (Backtesting)", path: "/quant", icon: FlaskConical, group: "Research Lab" },
  { label: "Watchlist", path: "/watchlist", icon: Bookmark, group: "Research Lab" },
  { label: "News Wire", path: "/news", icon: Newspaper, group: "Research Lab" },
  { label: "Stock Comparison", path: "/compare", icon: Scale, group: "Research Lab" },
  { label: "Technical Analysis", path: "/technicals", icon: TrendingUp, group: "Research Lab" },
  { label: "Portfolio Optimization", path: "/advanced", icon: PieChart, group: "Research Lab" },
  { label: "Help, Methodology & FAQ", path: "/help", icon: BookOpen, group: "Info" },
];

export function CommandPalette({ open, onOpenChange }: Props) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [tickers, setTickers] = useState<SearchResult[]>([]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!query.trim()) {
      setTickers([]);
      return;
    }
    const instant = [...searchLocalCatalog(query), ...resolveDirectTickerOptions(query)].slice(0, 6);
    setTickers(instant);
    const t = setTimeout(async () => {
      try {
        const res = await stocksApi.search(query);
        setTickers(res.results.slice(0, 8));
      } catch {
        // keep instant
      }
    }, 220);
    return () => clearTimeout(t);
  }, [query]);

  const go = (path: string) => {
    onOpenChange(false);
    setQuery("");
    navigate(path);
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder="Jump to workspace or search any NSE/BSE/US ticker..."
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        <CommandEmpty>No matching views or tickers.</CommandEmpty>
        {tickers.length > 0 && (
          <>
            <CommandGroup heading="Instruments (NSE / BSE / Global)">
              {tickers.map((t) => (
                <CommandItem
                  key={t.ticker}
                  value={`${t.symbol} ${t.name} ${t.exchange}`}
                  onSelect={() => go(`/stock/${t.symbol}?ex=${t.exchange}`)}
                  className="flex items-center justify-between"
                >
                  <div className="flex items-center gap-2">
                    <Search className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="font-mono font-semibold">{t.symbol}</span>
                    <span className="text-xs text-muted-foreground truncate max-w-[220px]">{t.name}</span>
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground">{t.exchange}</span>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}
        <CommandGroup heading="Navigation">
          {ROUTES.map((r) => (
            <CommandItem key={r.path} value={r.label} onSelect={() => go(r.path)}>
              <r.icon className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
              <span>{r.label}</span>
              <span className="ml-auto text-[11px] text-muted-foreground">{r.group}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
