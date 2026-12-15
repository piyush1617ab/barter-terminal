import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sun, Moon, Menu, X } from "lucide-react";
import { BarterLogo } from "@/components/BarterLogo";
import { FeedbackDialog } from "@/components/FeedbackDialog";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { useStocks } from "@/hooks/useStock";
import { formatCurrency } from "@/services/stocks";
import { analyzePortfolioXRay, SAMPLE_PORTFOLIO_HOLDINGS } from "@/services/portfolioXray";

const INDEX_STRIP = [
  { symbol: "^NSEI", label: "NIFTY 50", exchange: "NSE" },
  { symbol: "^BSESN", label: "SENSEX", exchange: "BSE" },
  { symbol: "^NSEBANK", label: "BANK NIFTY", exchange: "NSE" },
];

export default function Landing() {
  const { theme, toggle: toggleTheme } = useTheme();
  const { user } = useAuth();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  const { data: indices } = useStocks(
    INDEX_STRIP.map((i) => ({ symbol: i.symbol, exchange: i.exchange }))
  );

  const sampleXray = useMemo(
    () =>
      analyzePortfolioXRay(
        SAMPLE_PORTFOLIO_HOLDINGS.map((h, i) => ({
          ...h,
          id: `preview-${i}`,
          user_id: "preview",
        }))
      ),
    []
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Independent Horizontal Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-5 lg:px-8">
          <BarterLogo to="/" />

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground">
            <Link to="/explore" className="hover:text-foreground transition">Markets</Link>
            <Link to="/portfolio" className="hover:text-foreground transition">Portfolio</Link>
            <Link to="/plan" className="hover:text-foreground transition">Plan</Link>
            <Link to="/learn" className="hover:text-foreground transition">Learn</Link>
            <button onClick={() => setFeedbackOpen(true)} className="hover:text-foreground transition">
              Feedback
            </button>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="rounded p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {!user ? (
              <Link to="/login" className="text-sm font-medium text-muted-foreground hover:text-foreground px-2">
                Sign in
              </Link>
            ) : null}
            <Link
              to="/home"
              className="inline-flex items-center gap-1.5 rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 transition"
            >
              Open Dashboard
            </Link>
          </div>

          <button
            className="md:hidden rounded p-2 text-foreground hover:bg-accent"
            onClick={() => setMobileMenu((p) => !p)}
            aria-label="Toggle menu"
          >
            {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenu && (
          <div className="md:hidden border-t border-border bg-card px-5 py-4 space-y-3 text-sm">
            <div className="flex flex-col gap-2.5">
              <Link to="/explore" className="font-medium">Explore Markets</Link>
              <Link to="/portfolio" className="font-medium">Portfolio X-Ray</Link>
              <Link to="/plan" className="font-medium">Financial Plan</Link>
              <Link to="/learn" className="font-medium">Learn</Link>
              <button
                onClick={() => {
                  setMobileMenu(false);
                  setFeedbackOpen(true);
                }}
                className="text-left font-medium"
              >
                Beta Feedback
              </button>
            </div>
            <div className="flex items-center gap-3 border-t border-border pt-3">
              <Link
                to="/home"
                className="flex-1 rounded bg-primary py-2 text-center font-medium text-primary-foreground"
              >
                Open Dashboard
              </Link>
              <button
                onClick={toggleTheme}
                className="rounded border border-border p-2"
                aria-label="Toggle theme"
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Asymmetric Editorial Hero */}
        <section className="mx-auto max-w-[1200px] px-5 lg:px-8 pt-12 pb-14 lg:pt-20 lg:pb-20">
          <div className="grid gap-12 lg:grid-cols-12 items-start">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-brass">
                Public Beta · Independent Indian Market Intelligence
              </div>
              <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.4rem] font-medium tracking-tight leading-[1.08] text-foreground">
                See your investments differently.
              </h1>
              <p className="text-base text-muted-foreground leading-relaxed max-w-xl">
                Research Indian companies, measure hidden portfolio concentration risks, and test long-term financial scenarios in one calm, independent workspace — built without brokerage bias or speculative noise.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/explore"
                  className="inline-flex items-center gap-2 rounded bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 transition"
                >
                  Explore Markets <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/portfolio"
                  className="inline-flex items-center gap-2 rounded border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground hover:bg-accent transition"
                >
                  Try Sample Portfolio
                </Link>
              </div>

              {/* Compact Live Market Snapshot */}
              <div className="pt-6 border-t border-border">
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-3">
                  <span className="font-medium uppercase tracking-wider">Indian Benchmarks</span>
                  <span>Delayed / EOD · Yahoo Finance</span>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  {INDEX_STRIP.map((idx) => {
                    const q = indices?.quotes?.find((x) => x.symbol === idx.symbol || x.ticker === idx.symbol);
                    const pos = (q?.changePercent ?? 0) >= 0;
                    return (
                      <div key={idx.symbol} className="space-y-0.5">
                        <div className="text-xs text-muted-foreground">{idx.label}</div>
                        <div className="text-sm font-semibold tabular-nums">
                          {q ? q.price.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : "—"}
                        </div>
                        {q && (
                          <div className={`text-xs tabular-nums ${pos ? "text-gain" : "text-loss"}`}>
                            {pos ? "+" : ""}
                            {q.changePercent.toFixed(2)}%
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Composed Sample Portfolio X-Ray Preview */}
            <div className="lg:col-span-6 rounded-md border border-border bg-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-5 py-3.5 bg-secondary/40">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Sample Portfolio X-Ray
                  </div>
                  <div className="text-sm font-semibold text-foreground mt-0.5">
                    6-Stock Indian Equity Basket
                  </div>
                </div>
                <Link to="/portfolio" className="text-xs font-medium text-primary hover:underline">
                  Inspect full X-Ray →
                </Link>
              </div>

              <div className="grid grid-cols-3 divide-x divide-border border-b border-border text-xs">
                <div className="p-4">
                  <div className="text-muted-foreground">Current Value</div>
                  <div className="mt-1 text-base font-semibold tabular-nums">
                    {formatCurrency(sampleXray.totalCurrent)}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-muted-foreground">Top Sector</div>
                  <div className="mt-1 text-base font-semibold tabular-nums">
                    {sampleXray.sectors[0]?.sector} ({sampleXray.sectors[0]?.weightPct.toFixed(1)}%)
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-muted-foreground">Concentration (HHI)</div>
                  <div className="mt-1 text-base font-semibold tabular-nums">
                    {sampleXray.hhi} · {sampleXray.diversificationLabel}
                  </div>
                </div>
              </div>

              <div className="divide-y divide-border/70">
                {sampleXray.breakdown.slice(0, 4).map((b) => (
                  <div key={b.symbol} className="flex items-center justify-between px-5 py-3 text-sm">
                    <div>
                      <span className="font-semibold text-foreground">{b.symbol}</span>
                      <span className="ml-2 text-xs text-muted-foreground">{b.sector}</span>
                    </div>
                    <div className="flex items-center gap-5 tabular-nums">
                      <span className="text-xs text-muted-foreground">{b.weightPct.toFixed(1)}% weight</span>
                      <span className="font-medium">{formatCurrency(b.current)}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-border bg-muted/40 px-5 py-3 text-xs text-muted-foreground">
                Observation: Top 3 holdings represent <strong className="text-foreground tabular-nums">{sampleXray.top3WeightPct.toFixed(1)}%</strong> of total portfolio value.
              </div>
            </div>
          </div>
        </section>

        {/* Editorial Workflow Breakdown (Asymmetric, Clean Dividers) */}
        <section className="border-t border-border bg-card/50">
          <div className="mx-auto max-w-[1200px] px-5 lg:px-8 py-14 space-y-12">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-editorial text-2xl sm:text-3xl font-medium tracking-tight">
                Clarity for first-time savers and 10-year investors alike.
              </h2>
              <p className="text-sm text-muted-foreground">
                Every workflow starts with plain-English facts and lets experienced researchers drill deeper only when needed.
              </p>
            </div>

            <div className="divide-y divide-border border-t border-b border-border">
              <div className="grid gap-4 py-7 md:grid-cols-12 items-baseline">
                <div className="md:col-span-3 text-xs font-semibold uppercase tracking-wider text-brass">
                  01 / Research
                </div>
                <div className="md:col-span-4 font-editorial text-xl font-medium">
                  Company fundamentals without guesswork
                </div>
                <div className="md:col-span-5 text-sm text-muted-foreground leading-relaxed">
                  Review price history, Market Cap, P/E, P/B, ROE, margins, and company news across NSE, BSE, and global equities. Unavailable metrics display <code className="font-mono">—</code> instead of fabricated estimates.{" "}
                  <Link to="/stock/TCS?ex=NSE" className="text-primary font-medium hover:underline">
                    View TCS research →
                  </Link>
                </div>
              </div>

              <div className="grid gap-4 py-7 md:grid-cols-12 items-baseline">
                <div className="md:col-span-3 text-xs font-semibold uppercase tracking-wider text-brass">
                  02 / Understand
                </div>
                <div className="md:col-span-4 font-editorial text-xl font-medium">
                  Portfolio X-Ray &amp; concentration checks
                </div>
                <div className="md:col-span-5 text-sm text-muted-foreground leading-relaxed">
                  Import holdings via CSV or enter them manually to measure sector exposure, top-holding concentration, HHI diversification, and linear downside shocks — completely independent of your broker.{" "}
                  <Link to="/portfolio" className="text-primary font-medium hover:underline">
                    Try Sample Portfolio →
                  </Link>
                </div>
              </div>

              <div className="grid gap-4 py-7 md:grid-cols-12 items-baseline">
                <div className="md:col-span-3 text-xs font-semibold uppercase tracking-wider text-brass">
                  03 / Plan
                </div>
                <div className="md:col-span-4 font-editorial text-xl font-medium">
                  SIP, goal &amp; adverse-market scenarios
                </div>
                <div className="md:col-span-5 text-sm text-muted-foreground leading-relaxed">
                  Model monthly SIPs, lump-sum compounding, inflation-adjusted purchasing power, and Year-1 market drawdowns. Experienced researchers can also access strategy backtesting and Markowitz optimization inside{" "}
                  <Link to="/quant" className="text-primary font-medium hover:underline">
                    Research Lab →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Trust & Data Transparency */}
        <section className="mx-auto max-w-[1200px] px-5 lg:px-8 py-12">
          <div className="grid gap-6 md:grid-cols-12 items-start">
            <div className="md:col-span-5">
              <h2 className="font-editorial text-2xl font-medium tracking-tight">
                Transparent methodology &amp; zero brokerage conflicts.
              </h2>
            </div>
            <div className="md:col-span-7 space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>
                Barter does not execute trades, accept commissions, or issue buy/sell recommendations. All market quotes and historical bars are sourced from Yahoo Finance and labelled clearly as delayed or end-of-day.
              </p>
              <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium">
                <Link to="/help" className="text-primary hover:underline">Methodology &amp; FAQ</Link>
                <Link to="/disclosures" className="text-primary hover:underline">Risk Disclosures</Link>
                <Link to="/privacy" className="text-primary hover:underline">Privacy Policy</Link>
                <button onClick={() => setFeedbackOpen(true)} className="text-primary hover:underline">
                  Share Beta Feedback
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Complete Professional Footer */}
      <footer className="border-t border-border bg-card/60">
        <div className="mx-auto max-w-[1200px] px-5 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="space-y-1">
            <div className="font-semibold text-foreground">Barter — Independent Investment Research &amp; Portfolio Intelligence</div>
            <div>Not a SEBI-registered investment adviser or brokerage. Educational &amp; research use only.</div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/home" className="hover:text-foreground">Dashboard</Link>
            <Link to="/help" className="hover:text-foreground">Help</Link>
            <Link to="/disclosures" className="hover:text-foreground">Disclosures</Link>
            <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link to="/terms" className="hover:text-foreground">Terms</Link>
            <button onClick={() => setFeedbackOpen(true)} className="hover:text-foreground">
              Feedback
            </button>
          </div>
        </div>
      </footer>

      <FeedbackDialog open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  );
}
