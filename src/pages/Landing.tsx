import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useStocks } from "@/hooks/useStock";
import { formatCurrency } from "@/services/stocks";
import { readLocalStore, writeLocalStore } from "@/lib/localStore";
import { toast } from "sonner";

const PREVIEW_SYMBOLS = [
  { symbol: "^NSEI", exchange: "NSE" },
  { symbol: "^BSESN", exchange: "BSE" },
  { symbol: "RELIANCE", exchange: "NSE" },
  { symbol: "HDFCBANK", exchange: "NSE" },
];

interface FeedbackEntry {
  id: string;
  submittedAt: string;
  experienceLevel: string;
  researchProblem: string;
  valuableFeatures: string;
  confusingFeatures: string;
  missingFeatures: string;
  wouldUseAgain: string;
  contact: string;
}

export default function Landing() {
  const { data: preview } = useStocks(PREVIEW_SYMBOLS);

  const [experienceLevel, setExperienceLevel] = useState("Experienced (10+ years)");
  const [researchProblem, setResearchProblem] = useState("");
  const [valuableFeatures, setValuableFeatures] = useState("");
  const [confusingFeatures, setConfusingFeatures] = useState("");
  const [missingFeatures, setMissingFeatures] = useState("");
  const [wouldUseAgain, setWouldUseAgain] = useState("Yes");
  const [contact, setContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [deliveredVia, setDeliveredVia] = useState<string>("");

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const entry: FeedbackEntry = {
      id: `fb-${Date.now()}`,
      submittedAt: new Date().toISOString(),
      experienceLevel,
      researchProblem: researchProblem.trim(),
      valuableFeatures: valuableFeatures.trim(),
      confusingFeatures: confusingFeatures.trim(),
      missingFeatures: missingFeatures.trim(),
      wouldUseAgain,
      contact: contact.trim(),
    };
    const prev = readLocalStore<FeedbackEntry[]>("barter_beta_feedback", []);
    writeLocalStore("barter_beta_feedback", [entry, ...prev]);

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry),
      });
      const json = await res.json().catch(() => ({}));
      setDeliveredVia(json.deliveredVia || "saved");
      toast.success("Thank you — your beta feedback has been forwarded.");
    } catch {
      setDeliveredVia("local");
      toast.success("Feedback saved locally.");
    } finally {
      setSubmitting(false);
      setSubmitted(true);
    }
  };

  return (
    <div className="mx-auto max-w-[1160px] space-y-10 py-2">
      {/* Top Overview */}
      <section className="grid gap-8 lg:grid-cols-12 items-start border-b border-border pb-8">
        <div className="lg:col-span-7 space-y-4">
          <div className="inline-flex items-center gap-2 rounded border border-border bg-card px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
            Early-Access Beta · Independent Research &amp; Portfolio Intelligence
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-snug">
            Barter — Understand. Research. Invest with clarity.
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
            An independent investment research and portfolio intelligence platform built for Indian investors — combining plain-English financial education and scenario simulation with institutional-grade portfolio X-ray, screening, and historical backtesting.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
            >
              Explore Barter <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/portfolio"
              className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-4 py-2 text-xs font-medium hover:bg-accent"
            >
              Try Sample Portfolio X-Ray
            </Link>
            <Link
              to="/simulator"
              className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-4 py-2 text-xs font-medium hover:bg-accent"
            >
              Open SIP &amp; Stress Simulator
            </Link>
          </div>
        </div>

        {/* Live Market Preview (real data, not a mockup) */}
        <div className="lg:col-span-5 rounded-md border border-border bg-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <span className="text-xs font-semibold">Live Terminal Snapshot</span>
            <span className="font-mono text-[10px] text-muted-foreground">Delayed / EOD · Yahoo Finance</span>
          </div>
          <div className="divide-y divide-border/70">
            {(preview?.quotes || []).length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">Loading live snapshot...</div>
            ) : (
              preview!.quotes.map((q) => {
                const pos = q.changePercent >= 0;
                return (
                  <Link
                    key={q.symbol}
                    to={`/stock/${q.symbol}?ex=${q.exchange}`}
                    className="flex items-center justify-between px-4 py-2.5 text-xs hover:bg-accent/40 transition"
                  >
                    <div>
                      <div className="font-mono font-semibold">{q.symbol === "^NSEI" ? "NIFTY 50" : q.symbol === "^BSESN" ? "SENSEX" : q.symbol}</div>
                      <div className="text-[11px] text-muted-foreground truncate max-w-[160px]">{q.name}</div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="font-medium">{formatCurrency(q.price, q.currency)}</div>
                      <div className={pos ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>
                        {pos ? "+" : ""}
                        {q.changePercent.toFixed(2)}%
                      </div>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Who It Is For */}
      <section className="grid gap-6 md:grid-cols-2 border-b border-border pb-8">
        <div className="space-y-2">
          <h2 className="text-sm font-semibold">For First-Time &amp; Long-Term Investors</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Understand equities, diversification, SIPs, compounding, and inflation in plain language. Test hypothetical allocations in the Simulator and inspect a sample portfolio before committing real money.
          </p>
        </div>
        <div className="space-y-2">
          <h2 className="text-sm font-semibold">For Experienced &amp; Quantitative Investors</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Audit portfolio concentration with Portfolio X-Ray (HHI, sector weights, stress shocks), screen NSE/US equities by RSI and 52-week range, compare peers, and backtest strategies with realistic fees and slippage.
          </p>
        </div>
      </section>

      {/* Beta Feedback System */}
      <section id="feedback" className="rounded-md border border-border bg-card p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Early-Access Beta Feedback</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Help shape Barter. Share what worked, what felt confusing, and what research workflows you need next.
          </p>
        </div>

        {submitted ? (
          <div className="rounded border border-emerald-500/30 bg-emerald-500/10 p-4 flex items-center gap-3 text-xs">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <div className="font-semibold text-foreground">Feedback recorded</div>
              <div className="text-muted-foreground mt-0.5">
                Thank you for testing Barter Beta{deliveredVia === "resend" || deliveredVia === "formsubmit" ? " — forwarded to the Barter team." : "."}{" "}
                <button onClick={() => setSubmitted(false)} className="text-primary hover:underline">
                  Submit another response
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleFeedbackSubmit} className="grid gap-4 sm:grid-cols-2 text-xs">
            <div>
              <label className="font-medium text-muted-foreground block mb-1">Investment Experience Level</label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              >
                <option>First-time / Beginner</option>
                <option>Intermediate (1–5 years)</option>
                <option>Experienced (10+ years)</option>
                <option>Quantitative / Technical Researcher</option>
              </select>
            </div>

            <div>
              <label className="font-medium text-muted-foreground block mb-1">Would you use Barter again?</label>
              <select
                value={wouldUseAgain}
                onChange={(e) => setWouldUseAgain(e.target.value)}
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              >
                <option>Yes</option>
                <option>Maybe</option>
                <option>No</option>
              </select>
            </div>

            <div>
              <label className="font-medium text-muted-foreground block mb-1">Current investment research problem</label>
              <input
                value={researchProblem}
                onChange={(e) => setResearchProblem(e.target.value)}
                placeholder="e.g., Checking sector concentration across my holdings"
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label className="font-medium text-muted-foreground block mb-1">Features you found valuable</label>
              <input
                value={valuableFeatures}
                onChange={(e) => setValuableFeatures(e.target.value)}
                placeholder="e.g., Portfolio X-Ray, Screener, Backtester"
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label className="font-medium text-muted-foreground block mb-1">Features you found confusing</label>
              <input
                value={confusingFeatures}
                onChange={(e) => setConfusingFeatures(e.target.value)}
                placeholder="Optional"
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label className="font-medium text-muted-foreground block mb-1">Missing functionality</label>
              <input
                value={missingFeatures}
                onChange={(e) => setMissingFeatures(e.target.value)}
                placeholder="e.g., Mutual fund overlap, quarterly P&L"
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
              <input
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Optional email or name for follow-up"
                className="w-full sm:w-72 rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                type="submit"
                disabled={submitting}
                className="rounded bg-primary px-4 py-2 font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
              >
                {submitting ? "Sending..." : "Submit Beta Feedback"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
