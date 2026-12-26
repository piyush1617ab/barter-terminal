import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sun, Moon, Menu, X } from "lucide-react";
import { BarterLogo } from "@/components/BarterLogo";
import { ExperienceModeToggle } from "@/components/ExperienceModeToggle";
import { SearchBar } from "@/components/SearchBar";
import { StockAvatar } from "@/components/StockAvatar";
import { FeedbackDialog } from "@/components/FeedbackDialog";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { useStocks } from "@/hooks/useStock";
import { useSamplePortfolio } from "@/hooks/useSamplePortfolio";
import { formatCurrency } from "@/services/stocks";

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

  const { xray: sampleXray } = useSamplePortfolio();

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Clean Horizontal Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-4 px-5 lg:px-8">
          <div className="flex items-center gap-7">
            <BarterLogo to="/" />
            <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-muted-foreground">
              <Link to="/home" className="hover:text-foreground transition">Home</Link>
              <Link to="/explore" className="hover:text-foreground transition">Discover</Link>
              <Link to="/portfolio" className="hover:text-foreground transition">Portfolio</Link>
              <Link to="/plan" className="hover:text-foreground transition">Plan</Link>
              <Link to="/learn" className="hover:text-foreground transition">Learn</Link>
              <Link to="/quant" className="hover:text-foreground transition">Research Lab</Link>
            </nav>
          </div>

          <div className="hidden md:flex items-center gap-3 flex-1 justify-end max-w-lg">
            <div className="w-52 lg:w-60">
              <SearchBar size="compact" placeholder="Search NSE, BSE, US stocks…" />
            </div>
            <ExperienceModeToggle compact />
            <button
              onClick={toggleTheme}
              className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user ? (
              <Link
                to="/home"
                className="rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 transition whitespace-nowrap"
              >
                Dashboard
              </Link>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent transition whitespace-nowrap"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  className="rounded-md bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 transition whitespace-nowrap"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>

          <button
            className="md:hidden rounded-md p-2 text-foreground hover:bg-accent"
            onClick={() => setMobileMenu((p) => !p)}
            aria-label="Toggle menu"
          >
            {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenu && (
          <div className="md:hidden border-t border-border bg-background px-5 py-4 space-y-3 text-sm">
            <SearchBar size="compact" placeholder="Search NSE, BSE, US stocks…" />
            <div className="pt-1">
              <ExperienceModeToggle compact />
            </div>
            <div className="flex flex-col gap-2.5 pt-1">
              <Link to="/home" className="font-medium">Home</Link>
              <Link to="/explore" className="font-medium">Discover</Link>
              <Link to="/portfolio" className="font-medium">Portfolio</Link>
              <Link to="/plan" className="font-medium">Plan</Link>
              <Link to="/learn" className="font-medium">Learn</Link>
              <Link to="/quant" className="font-medium">Research Lab</Link>
            </div>
            <div className="flex items-center gap-2 border-t border-border pt-3">
              <Link
                to="/login"
                className="flex-1 rounded-md border border-border py-2 text-center text-xs font-medium"
              >
                Login
              </Link>
              <Link
                to="/signup"
                className="flex-1 rounded-md bg-primary py-2 text-center text-xs font-semibold text-primary-foreground"
              >
                Sign up
              </Link>
              <button
                onClick={toggleTheme}
                className="rounded-md border border-border p-2"
                aria-label="Toggle theme"
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-[1240px] px-5 lg:px-8 pt-14 pb-16 lg:pt-24 lg:pb-24">
          <div className="grid gap-12 lg:grid-cols-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold tracking-tight leading-[1.06] text-foreground">
                Understand investing. Make informed decisions.
              </h1>
              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-lg">
                Research companies, understand risk and explore how your investments could grow over time.
              </p>

              <div className="flex flex-wrap items-center gap-5 pt-2">
                <Link
                  to="/explore"
                  className="inline-flex items-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90 transition"
                >
                  Discover Markets <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/portfolio?sample=1"
                  className="text-sm font-medium text-muted-foreground hover:text-foreground transition"
                >
                  Try Sample Portfolio →
                </Link>
                {user && (
                  <Link
                    to="/home"
                    className="text-sm font-medium text-muted-foreground hover:text-foreground transition"
                  >
                    Resume Dashboard →
                  </Link>
                )}
              </div>

              {/* Compact Benchmark Strip */}
              <div className="pt-8 border-t border-border">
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
                          <div className={`text-xs tabular-nums font-medium ${pos ? "text-gain" : "text-loss"}`}>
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

            {/* Authentic Product Preview Frame */}
            <div className="lg:col-span-6 rounded-lg border border-border bg-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-foreground/30" />
                  <span className="text-xs font-medium text-muted-foreground">Barter Portfolio X-Ray · Sample</span>
                </div>
                <Link to="/portfolio" className="text-xs font-medium text-foreground hover:underline">
                  Open interactive view →
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border border-b border-border">
                <div className="p-3.5 sm:p-4">
                  <div className="text-[11px] text-muted-foreground">Portfolio Value</div>
                  <div className="mt-1 text-sm sm:text-base font-semibold tabular-nums">
                    {formatCurrency(sampleXray.totalCurrent)}
                  </div>
                </div>
                <div className="p-3.5 sm:p-4">
                  <div className="text-[11px] text-muted-foreground">Top Sector</div>
                  <div className="mt-1 text-sm sm:text-base font-semibold tabular-nums">
                    {sampleXray.sectors[0]?.sector} ({sampleXray.sectors[0]?.weightPct.toFixed(1)}%)
                  </div>
                </div>
                <div className="p-3.5 sm:p-4">
                  <div className="text-[11px] text-muted-foreground">HHI Concentration</div>
                  <div className="mt-1 text-sm sm:text-base font-semibold tabular-nums">
                    {sampleXray.hhi}
                  </div>
                </div>
              </div>

              <div className="divide-y divide-border">
                {sampleXray.breakdown.slice(0, 4).map((b) => (
                  <div key={b.symbol} className="flex items-center justify-between px-5 py-3 text-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <StockAvatar symbol={b.symbol} size={28} />
                      <div className="min-w-0">
                        <div className="font-medium text-foreground truncate">{b.name}</div>
                        <div className="text-xs text-muted-foreground">{b.symbol} · {b.sector}</div>
                      </div>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <div className="font-medium">{formatCurrency(b.current)}</div>
                      <div className="text-xs text-muted-foreground">{b.weightPct.toFixed(1)}%</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Goal-based Starting Point */}
        <section className="border-t border-border bg-secondary/20">
          <div className="mx-auto max-w-[1240px] px-5 lg:px-8 py-12 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">What would you like to do today?</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Start with your goal. Switch between Guided and Advanced modes anytime without losing your place.
                </p>
              </div>
              <ExperienceModeToggle compact />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {[
                {
                  title: "I'm new to investing",
                  desc: "Learn the basics and experiment with a ₹10,000 historical example.",
                  to: "/learn",
                },
                {
                  title: "I want to research a company",
                  desc: "Check business fundamentals, valuation, risks, and price history.",
                  to: "/explore",
                },
                {
                  title: "I want to understand my portfolio",
                  desc: "See sector concentration, risks, and stress tests on sample or personal holdings.",
                  to: "/portfolio?sample=1",
                },
                {
                  title: "I want to plan my financial future",
                  desc: "Model monthly SIPs, target goals, inflation, and market downturns.",
                  to: "/plan",
                },
                {
                  title: "I want advanced research tools",
                  desc: "Run strategy backtests, walk-forward validation, and Markowitz optimization.",
                  to: "/quant",
                },
              ].map((goal) => (
                <Link
                  key={goal.to + goal.title}
                  to={goal.to}
                  className="group rounded-md border border-border bg-card p-4 flex flex-col justify-between gap-3 hover:border-foreground/40 transition"
                >
                  <div className="space-y-1.5">
                    <div className="text-sm font-semibold text-foreground group-hover:underline">
                      {goal.title}
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{goal.desc}</p>
                  </div>
                  <div className="inline-flex items-center gap-1 text-xs font-medium text-foreground">
                    Start <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 5 Dedicated Product Sections */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-[1240px] px-5 lg:px-8 divide-y divide-border">
            <ProductRow
              step="01"
              title="Discover investment opportunities"
              desc="Track major Indian indices, top gainers and losers, most active equities, 52-week ranges, and sector performance in one clean screener."
              ctaLabel="Open Markets"
              ctaTo="/explore"
            />
            <ProductRow
              step="02"
              title="Understand your existing portfolio"
              desc="Import holdings via CSV or explore the guest sample portfolio to inspect sector weights, single-stock concentration, HHI diversification, and downside stress tests."
              ctaLabel="Open Portfolio X-Ray"
              ctaTo="/portfolio"
            />
            <ProductRow
              step="03"
              title="Research companies with clarity"
              desc="Review multi-timeframe price charts, Market Cap, P/E, P/B, ROE, margins, and company news."
              ctaLabel="Inspect TCS Research"
              ctaTo="/stock/TCS?ex=NSE"
            />
            <ProductRow
              step="04"
              title="Plan financial goals"
              desc="Model SIPs, lump-sum compounding, target-corpus required contributions, inflation-adjusted purchasing power, and Year-1 market drawdown scenarios."
              ctaLabel="Open Calculators"
              ctaTo="/plan"
            />
            <ProductRow
              step="05"
              title="Explore advanced research tools"
              desc="Access technical overlays, historical strategy backtesting with transaction costs and slippage, walk-forward validation, and Markowitz portfolio optimization inside Research Lab."
              ctaLabel="Open Research Lab"
              ctaTo="/quant"
            />
          </div>
        </section>

        {/* Data Sources & Transparency */}
        <section className="border-t border-border bg-secondary/40">
          <div className="mx-auto max-w-[1240px] px-5 lg:px-8 py-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl space-y-1.5">
              <h2 className="text-base font-semibold">Independent research. Transparent data.</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Market quotes and historical bars are sourced from public market data feeds and labelled clearly as delayed or end-of-day. Barter is not a brokerage or SEBI-registered investment adviser.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium shrink-0">
              <Link to="/help" className="hover:underline">Methodology &amp; FAQ</Link>
              <Link to="/disclosures" className="hover:underline">Risk Disclosures</Link>
              <button onClick={() => setFeedbackOpen(true)} className="rounded-md border border-border bg-background px-3.5 py-2 hover:bg-accent">
                Share Feedback
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-background">
        <div className="mx-auto max-w-[1240px] px-5 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="space-y-1">
            <div className="font-semibold text-foreground">Barter</div>
            <div>Independent financial research &amp; portfolio intelligence.</div>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/home" className="hover:text-foreground">Dashboard</Link>
            <Link to="/help" className="hover:text-foreground">Help Centre</Link>
            <Link to="/disclosures" className="hover:text-foreground">Disclosures</Link>
            <Link to="/privacy" className="hover:text-foreground">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-foreground">Terms</Link>
            <button onClick={() => setFeedbackOpen(true)} className="hover:text-foreground">Feedback</button>
          </div>
        </div>
      </footer>

      <FeedbackDialog open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  );
}

function ProductRow({
  title,
  desc,
  ctaLabel,
  ctaTo,
}: {
  step?: string;
  title: string;
  desc: string;
  ctaLabel: string;
  ctaTo: string;
}) {
  return (
    <div className="grid gap-4 py-9 md:grid-cols-12 items-center">
      <div className="md:col-span-4 text-xl font-semibold tracking-tight">
        {title}
      </div>
      <div className="md:col-span-6 text-sm text-muted-foreground leading-relaxed">
        {desc}
      </div>
      <div className="md:col-span-2 md:text-right">
        <Link to={ctaTo} className="inline-flex items-center gap-1 text-sm font-medium text-foreground hover:underline">
          {ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
