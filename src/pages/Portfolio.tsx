import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Plus, Trash2, Pencil, Upload, Download, FlaskConical, X, AlertTriangle } from "lucide-react";
import { SearchBar } from "@/components/SearchBar";
import { StockAvatar } from "@/components/StockAvatar";
import { GlossaryTooltip } from "@/components/GlossaryTooltip";
import { NextActions } from "@/components/NextActions";
import { useAuth } from "@/contexts/AuthContext";
import { useExperienceMode } from "@/contexts/ExperienceModeContext";
import { usePortfolio, type PortfolioHolding } from "@/hooks/usePortfolio";
import { useSamplePortfolio } from "@/hooks/useSamplePortfolio";
import { useStocks } from "@/hooks/useStock";
import { formatCurrency, type SearchResult } from "@/services/stocks";
import {
  analyzePortfolioXRay,
  buildPortfolioNarrative,
  parseValidatedPortfolioCsv,
  SAMPLE_PORTFOLIO_HOLDINGS,
  type CsvParseResult,
} from "@/services/portfolioXray";
import { toast } from "sonner";

export default function Portfolio() {
  const { user } = useAuth();
  const { isGuided } = useExperienceMode();
  const [searchParams] = useSearchParams();
  const forceSample = searchParams.get("sample") === "1";
  const { holdings: savedHoldings, isLoading, add, update, remove } = usePortfolio();
  const { holdings: liveSampleHoldings } = useSamplePortfolio();

  const [sampleOverrides, setSampleOverrides] = useState<PortfolioHolding[] | null>(null);
  const [useSampleMode, setUseSampleMode] = useState(forceSample || !user);
  const [showAdd, setShowAdd] = useState(false);
  const [showCsv, setShowCsv] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"holdings" | "xray">("holdings");

  useEffect(() => {
    if (forceSample) setUseSampleMode(true);
    else if (!user) setUseSampleMode(true);
  }, [user, forceSample]);

  const sampleHoldings = sampleOverrides ?? liveSampleHoldings;
  const setSampleHoldings = (updater: (prev: PortfolioHolding[]) => PortfolioHolding[]) => {
    setSampleOverrides((prev) => updater(prev ?? liveSampleHoldings));
  };

  const holdings = useSampleMode ? sampleHoldings : savedHoldings;

  const savedItems = useMemo(
    () => (useSampleMode ? [] : savedHoldings.map((h) => ({ symbol: h.symbol, exchange: h.exchange }))),
    [useSampleMode, savedHoldings]
  );
  const { data: live } = useStocks(savedItems);

  useEffect(() => {
    if (useSampleMode || !live?.quotes) return;
    savedHoldings.forEach((h) => {
      const q = live.quotes.find((x) => x.symbol === h.symbol);
      if (q && Math.abs(q.price - h.current_price) > 0.01) {
        update({ id: h.id, current_price: q.price });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, useSampleMode]);

  const xray = useMemo(() => analyzePortfolioXRay(holdings), [holdings]);

  const handleSaveHolding = (payload: Omit<PortfolioHolding, "id" | "user_id">) => {
    if (useSampleMode) {
      if (editingId) {
        setSampleHoldings((prev) => prev.map((h) => (h.id === editingId ? { ...h, ...payload } : h)));
        toast.success("Updated sample holding");
      } else {
        setSampleHoldings((prev) => [
          { ...payload, id: `sample-${Date.now()}`, user_id: "sample-guest" },
          ...prev,
        ]);
        toast.success("Added to sample portfolio");
      }
      return;
    }
    if (editingId) update({ id: editingId, ...payload });
    else add(payload);
  };

  const handleDeleteHolding = (id: string) => {
    if (useSampleMode) {
      setSampleHoldings((prev) => prev.filter((h) => h.id !== id));
      toast.success("Removed from sample portfolio");
      return;
    }
    remove(id);
  };

  const handleLoadSampleIntoAccount = () => {
    if (!user) return;
    SAMPLE_PORTFOLIO_HOLDINGS.forEach((h) => add(h));
  };

  const handleExportCsv = () => {
    const header = "symbol,exchange,quantity,avg_price,ltp,current_value,weight_pct,pnl";
    const rows = xray.breakdown.map((b) => {
      const h = holdings.find((x) => x.symbol === b.symbol);
      return [
        b.symbol,
        b.exchange,
        h?.quantity ?? 0,
        h?.avg_price ?? 0,
        h?.current_price ?? 0,
        b.current.toFixed(2),
        b.weightPct.toFixed(2),
        b.pnl.toFixed(2),
      ].join(",");
    });
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `barter-portfolio-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported portfolio report (CSV)");
  };

  return (
    <div className="mx-auto max-w-[1360px] space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold tracking-tight">Portfolio Intelligence</h1>
            <span className="rounded border border-border bg-muted px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
              {useSampleMode ? "Guest Sample Portfolio" : "Manual / Tracked Holdings"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Track holdings, sector concentration, diversification (HHI), and hypothetical stress scenarios independently of your broker.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!user && (
            <Link
              to="/login"
              className="rounded border border-border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
            >
              Sign in to save
            </Link>
          )}
          <button
            onClick={handleExportCsv}
            disabled={holdings.length === 0}
            className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            onClick={() => setShowCsv(true)}
            className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
          >
            <Upload className="h-3.5 w-3.5" /> Import CSV
          </button>
          <button
            onClick={() => {
              setEditingId(null);
              setShowAdd(true);
            }}
            className="inline-flex items-center gap-1.5 rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" /> Add Holding
          </button>
        </div>
      </div>

      {/* Summary Metrics Strip */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <MetricCell label="Invested Capital" value={formatCurrency(xray.totalInvested)} />
        <MetricCell label="Current Value" value={formatCurrency(xray.totalCurrent)} />
        <MetricCell
          label="Unrealized P&L"
          value={`${xray.totalPnl >= 0 ? "+" : ""}${formatCurrency(xray.totalPnl)}`}
          sub={`${xray.totalPnlPct >= 0 ? "+" : ""}${xray.totalPnlPct.toFixed(2)}%`}
          tone={xray.totalPnl >= 0 ? "up" : "down"}
        />
        <MetricCell
          label={<GlossaryTooltip term="HHI">Diversification (HHI)</GlossaryTooltip>}
          value={`${xray.hhi}`}
          sub={`${xray.diversificationLabel} · ${xray.holdingsCount} holdings`}
        />
      </div>

      {/* Plain-English Summary */}
      {holdings.length > 0 && (isGuided || activeTab === "xray") && (
        <div className="rounded-md border border-border bg-card px-4 py-3 space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Plain-English Portfolio Summary
          </div>
          <div className="space-y-1 text-xs text-foreground">
            {buildPortfolioNarrative(xray).map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        </div>
      )}

      {/* Tabs: Holdings vs Portfolio X-Ray */}
      <div className="flex items-center justify-between border-b border-border">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTab("holdings")}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition ${
              activeTab === "holdings"
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Holdings ({holdings.length})
          </button>
          <button
            onClick={() => setActiveTab("xray")}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition ${
              activeTab === "xray"
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Portfolio X-Ray &amp; Stress Test
          </button>
        </div>

        <Link
          to="/simulator"
          className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline pb-1"
        >
          <FlaskConical className="h-3.5 w-3.5" /> Open Simulator →
        </Link>
      </div>

      {!useSampleMode && isLoading ? (
        <div className="rounded-md border border-border bg-card p-8 text-center text-xs text-muted-foreground">
          Loading portfolio holdings...
        </div>
      ) : holdings.length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-card p-10 text-center space-y-3">
          <h3 className="text-sm font-semibold">You haven&apos;t added any investments yet.</h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Add holdings manually, import a broker CSV file, explore the sample 6-stock Indian equity portfolio, or browse Discover to research companies first.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              onClick={() => setShowAdd(true)}
              className="rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
            >
              Add Holding
            </button>
            <button
              onClick={() => setShowCsv(true)}
              className="rounded border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
            >
              Import CSV
            </button>
            <button
              onClick={() => setUseSampleMode(true)}
              className="rounded border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
            >
              Explore Sample Portfolio
            </button>
            <Link
              to="/explore"
              className="rounded border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
            >
              Browse Discover
            </Link>
          </div>
        </div>
      ) : activeTab === "holdings" ? (
        <div className="rounded-md border border-border bg-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-[11px] text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Instrument</th>
                <th className="px-3 py-2.5 font-medium text-right">Qty</th>
                <th className="px-3 py-2.5 font-medium text-right">Avg Price</th>
                <th className="px-3 py-2.5 font-medium text-right">LTP</th>
                <th className="px-3 py-2.5 font-medium text-right">Current Value</th>
                <th className="px-3 py-2.5 font-medium text-right">Weight</th>
                <th className="px-3 py-2.5 font-medium text-right">P&amp;L</th>
                <th className="px-4 py-2.5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {holdings.map((h) => {
                const invested = h.quantity * h.avg_price;
                const current = h.quantity * h.current_price;
                const pnl = current - invested;
                const pnlPct = invested > 0 ? (pnl / invested) * 100 : 0;
                const weight = xray.totalCurrent > 0 ? (current / xray.totalCurrent) * 100 : 0;
                const up = pnl >= 0;
                return (
                  <tr key={h.id} className="hover:bg-accent/40 transition">
                    <td className="px-4 py-2.5">
                      <Link to={`/stock/${h.symbol}?ex=${h.exchange}`} className="flex items-center gap-2.5 hover:text-primary">
                        <StockAvatar symbol={h.symbol} size={28} />
                        <div>
                          <div className="font-mono font-semibold text-foreground">{h.symbol}</div>
                          <div className="text-[11px] text-muted-foreground truncate max-w-[160px]">{h.name}</div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{h.quantity}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatCurrency(h.avg_price)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums font-medium">{formatCurrency(h.current_price)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatCurrency(current)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-muted-foreground">{weight.toFixed(1)}%</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      <div className={up ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-rose-600 dark:text-rose-400 font-semibold"}>
                        {up ? "+" : ""}
                        {formatCurrency(pnl)}
                      </div>
                      <div className={`text-[11px] ${up ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                        {up ? "+" : ""}
                        {pnlPct.toFixed(2)}%
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => {
                            setEditingId(h.id);
                            setShowAdd(true);
                          }}
                          className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                          aria-label="Edit holding"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteHolding(h.id)}
                          className="rounded p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-600"
                          aria-label="Delete holding"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Sector Allocation */}
          <div className="rounded-md border border-border bg-card p-5 space-y-3">
            <h2 className="text-sm font-semibold">Sector Allocation</h2>
            <div className="space-y-2.5">
              {xray.sectors.map((s) => (
                <div key={s.sector} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">
                      {s.sector} <span className="text-muted-foreground">({s.holdingsCount})</span>
                    </span>
                    <span className="font-mono tabular-nums">
                      {s.weightPct.toFixed(1)}% · {formatCurrency(s.value)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-primary" style={{ width: `${Math.min(100, s.weightPct)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* X-Ray Observations & Stress Test */}
          <div className="space-y-4">
            <div className="rounded-md border border-border bg-card p-5 space-y-2.5">
              <h2 className="text-sm font-semibold">Portfolio X-Ray Observations</h2>
              <div className="grid grid-cols-2 gap-2 text-xs pb-2 border-b border-border">
                <div>
                  <span className="text-muted-foreground">Top Holding:</span>{" "}
                  <span className="font-mono font-semibold">
                    {xray.topHoldingSymbol || "—"} ({xray.topHoldingWeightPct.toFixed(1)}%)
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Top 3 Weight:</span>{" "}
                  <span className="font-mono font-semibold">{xray.top3WeightPct.toFixed(1)}%</span>
                </div>
              </div>
              <ul className="space-y-2 text-xs text-muted-foreground">
                {xray.observations.map((obs, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500 mt-0.5" />
                    <span>{obs}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-md border border-border bg-card p-5 space-y-3">
              <div>
                <h2 className="text-sm font-semibold">Hypothetical Market Stress Scenarios</h2>
                <p className="text-[11px] text-muted-foreground">
                  Linear sensitivity assuming 1.0 beta shock across current equity value (hypothetical, not a forecast).
                </p>
              </div>
              <div className="divide-y divide-border text-xs">
                {xray.stressScenarios.map((sc) => (
                  <div key={sc.label} className="flex items-center justify-between py-2">
                    <span>{sc.label}</span>
                    <div className="font-mono tabular-nums text-right">
                      <span className="text-rose-600 dark:text-rose-400 mr-3">
                        {formatCurrency(sc.projectedImpact)}
                      </span>
                      <span className="font-semibold">{formatCurrency(sc.projectedValue)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <NextActions
        items={[
          {
            label: "Model future contributions",
            description: "See how monthly SIPs and inflation affect your long-term goal in Plan.",
            to: "/plan",
          },
          {
            label: "Run Markowitz optimization",
            description: "Compute empirical covariance, min-volatility, and max-Sharpe weights.",
            to: "/advanced",
          },
          {
            label: "Learn diversification & HHI",
            description: "Experiment with a ₹10,000 historical example and read beginner guides.",
            to: "/learn",
          },
        ]}
      />

      {showAdd && (
        <HoldingDialog
          editing={editingId ? holdings.find((h) => h.id === editingId) : undefined}
          onClose={() => {
            setShowAdd(false);
            setEditingId(null);
          }}
          onSave={(payload) => {
            handleSaveHolding(payload);
            setShowAdd(false);
            setEditingId(null);
          }}
        />
      )}

      {showCsv && (
        <CsvImportDialog
          onClose={() => setShowCsv(false)}
          onImport={(rows) => {
            if (useSampleMode) {
              setSampleHoldings((prev) => [
                ...rows.map((r, i) => ({ ...r, id: `csv-${Date.now()}-${i}`, user_id: "sample-guest" })),
                ...prev,
              ]);
            } else {
              rows.forEach((r) => add(r));
            }
            toast.success(`Imported ${rows.length} holding${rows.length === 1 ? "" : "s"}`);
            setShowCsv(false);
          }}
        />
      )}
    </div>
  );
}

function MetricCell({
  label,
  value,
  sub,
  tone,
}: {
  label: ReactNode;
  value: string;
  sub?: string;
  tone?: "up" | "down";
}) {
  return (
    <div className="rounded-md border border-border bg-card px-4 py-3">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div
        className={`mt-1 font-mono text-base font-bold tabular-nums ${
          tone === "up"
            ? "text-emerald-600 dark:text-emerald-400"
            : tone === "down"
              ? "text-rose-600 dark:text-rose-400"
              : "text-foreground"
        }`}
      >
        {value}
      </div>
      {sub && <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

function HoldingDialog({
  editing,
  onClose,
  onSave,
}: {
  editing?: PortfolioHolding;
  onClose: () => void;
  onSave: (h: Omit<PortfolioHolding, "id" | "user_id">) => void;
}) {
  const [picked, setPicked] = useState<{ symbol: string; name: string; exchange: string } | null>(
    editing ? { symbol: editing.symbol, name: editing.name, exchange: editing.exchange } : null
  );
  const [qty, setQty] = useState<string>(editing?.quantity.toString() ?? "");
  const [price, setPrice] = useState<string>(editing?.avg_price.toString() ?? "");
  const [date, setDate] = useState<string>(
    editing?.purchased_at ? editing.purchased_at.slice(0, 10) : new Date().toISOString().slice(0, 10)
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!picked || !qty || !price) return;
    onSave({
      symbol: picked.symbol,
      name: picked.name,
      exchange: picked.exchange,
      quantity: parseFloat(qty),
      avg_price: parseFloat(price),
      current_price: editing?.current_price ?? parseFloat(price),
      purchased_at: new Date(date).toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-md border border-border bg-card p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold">{editing ? "Edit Holding" : "Add Holding"}</h2>
          <button onClick={onClose} className="rounded p-1 hover:bg-accent" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          {!editing && (
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Stock</label>
              {picked ? (
                <div className="flex items-center justify-between rounded border border-border bg-background px-3 py-2">
                  <div className="flex items-center gap-2">
                    <StockAvatar symbol={picked.symbol} size={24} />
                    <div>
                      <div className="font-mono font-semibold text-xs">{picked.symbol}</div>
                      <div className="text-[11px] text-muted-foreground">{picked.name}</div>
                    </div>
                  </div>
                  <button type="button" onClick={() => setPicked(null)} className="text-xs text-muted-foreground hover:text-foreground">
                    Change
                  </button>
                </div>
              ) : (
                <SearchBar
                  size="compact"
                  placeholder="Search NSE/BSE stock..."
                  onSelect={(r: SearchResult) => setPicked({ symbol: r.symbol, name: r.name, exchange: r.exchange })}
                />
              )}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Quantity</label>
              <input
                type="number"
                step="0.0001"
                min="0.0001"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                required
                className="w-full rounded border border-border bg-background px-3 py-1.5 text-xs outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Avg. Price</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
                className="w-full rounded border border-border bg-background px-3 py-1.5 text-xs outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Purchased on</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded border border-border bg-background px-3 py-1.5 text-xs outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <button
            type="submit"
            disabled={!picked || !qty || !price}
            className="w-full rounded bg-primary py-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
          >
            {editing ? "Save Changes" : "Add Holding"}
          </button>
        </form>
      </div>
    </div>
  );
}

function CsvImportDialog({
  onClose,
  onImport,
}: {
  onClose: () => void;
  onImport: (rows: Omit<PortfolioHolding, "id" | "user_id">[]) => void;
}) {
  const [raw, setRaw] = useState("symbol,quantity,avg_price,exchange\nRELIANCE,10,1250,NSE\nTCS,5,3800,NSE");
  const parsed: CsvParseResult = useMemo(() => parseValidatedPortfolioCsv(raw), [raw]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-md border border-border bg-card p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Import Holdings via CSV</h2>
          <button onClick={onClose} className="rounded p-1 hover:bg-accent" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          Columns: <code className="font-mono">symbol,quantity,avg_price,exchange</code> (max 200 rows, formula prefixes sanitized).
        </p>
        <textarea
          rows={5}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          className="w-full rounded border border-border bg-background p-2.5 font-mono text-xs outline-none focus:ring-1 focus:ring-primary"
        />
        {parsed.errors.length > 0 && (
          <div className="rounded border border-rose-500/30 bg-rose-500/10 p-2.5 text-[11px] text-rose-600 dark:text-rose-400 space-y-0.5">
            {parsed.errors.slice(0, 4).map((e, i) => (
              <div key={i}>{e}</div>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between text-xs pt-1">
          <span className="text-muted-foreground">
            Validated rows: <strong className="font-mono text-foreground">{parsed.validRows.length}</strong>
          </span>
          <button
            disabled={parsed.validRows.length === 0}
            onClick={() => onImport(parsed.validRows)}
            className="rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
          >
            Import {parsed.validRows.length} Holdings
          </button>
        </div>
      </div>
    </div>
  );
}
