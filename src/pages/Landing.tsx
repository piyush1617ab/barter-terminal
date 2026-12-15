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
  goal: string;
  didHelp: string;
  confusingParts: string;
  requestedFeatures: string;
  contact: string;
}

export default function Landing() {
  const { data: preview } = useStocks(PREVIEW_SYMBOLS);

  // Never preselect positive answers or experience levels
  const [goal, setGoal] = useState("");
  const [didHelp, setDidHelp] = useState("");
  const [confusingParts, setConfusingParts] = useState("");
  const [requestedFeatures, setRequestedFeatures] = useState("");
  const [contact, setContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal.trim() && !confusingParts.trim() && !requestedFeatures.trim()) {
      toast.error("Please share at least one note before submitting.");
      return;
    }
    setSubmitting(true);
    const entry: FeedbackEntry = {
      id: `fb-${Date.now()}`,
      submittedAt: new Date().toISOString(),
      goal: goal.trim(),
      didHelp: didHelp || "Not specified",
      confusingParts: confusingParts.trim(),
      requestedFeatures: requestedFeatures.trim(),
      contact: contact.trim(),
    };
    const prev = readLocalStore<FeedbackEntry[]>("barter_beta_feedback", []);
    writeLocalStore("barter_beta_feedback", [entry, ...prev]);

    try {
      await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          experienceLevel: `Goal: ${entry.goal || "—"}`,
          wouldUseAgain: entry.didHelp,
          researchProblem: entry.goal,
          valuableFeatures: entry.didHelp,
          confusingFeatures: entry.confusingParts,
          missingFeatures: entry.requestedFeatures,
          contact: entry.contact,
        }),
      });
      toast.success("Thank you — your feedback has been forwarded.");
    } catch {
      toast.success("Feedback saved locally.");
    } finally {
      setSubmitting(false);
      setSubmitted(true);
    }
  };

  return (
    <div className="mx-auto max-w-[1160px] space-y-10 py-3">
      {/* Hero + Genuine Live Market Preview */}
      <section className="grid gap-8 lg:grid-cols-12 items-start border-b border-border pb-8">
        <div className="lg:col-span-7 space-y-4">
          <div className="inline-flex items-center gap-2 rounded border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground">
            Public Beta · Independent Investment Research &amp; Portfolio Intelligence
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight text-foreground">
            Invest with understanding.
          </h1>
          <p className="text-[15px] text-muted-foreground leading-relaxed max-w-2xl">
            Research companies, understand portfolio risks and explore investment scenarios in one independent platform. Built for Indian investors — from first-time savers to experienced researchers.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to="/explore"
              className="inline-flex items-center gap-1.5 rounded bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Explore Markets <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/portfolio"
              className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-4 py-2.5 text-sm font-medium hover:bg-accent"
            >
              Try Sample Portfolio
            </Link>
            <Link
              to="/home"
              className="inline-flex items-center gap-1.5 px-2 py-2 text-sm font-medium text-primary hover:underline"
            >
              Open Dashboard →
            </Link>
          </div>
        </div>

        {/* Genuine Live Application Preview */}
        <div className="lg:col-span-5 rounded-md border border-border bg-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <span className="text-xs font-semibold">Live Market Preview</span>
            <span className="text-[11px] text-muted-foreground">Delayed / EOD · Yahoo Finance</span>
          </div>
          <div className="divide-y divide-border/70">
            {(preview?.quotes || []).length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">Loading live market quotes...</div>
            ) : (
              preview!.quotes.map((q) => {
                const pos = q.changePercent >= 0;
                const displaySym = q.symbol === "^NSEI" ? "NIFTY 50" : q.symbol === "^BSESN" ? "SENSEX" : q.symbol;
                return (
                  <Link
                    key={q.symbol}
                    to={`/stock/${q.symbol}?ex=${q.exchange}`}
                    className="flex items-center justify-between px-4 py-3 text-sm hover:bg-accent/40 transition"
                  >
                    <div>
                      <div className="font-semibold text-foreground">{displaySym}</div>
                      <div className="text-xs text-muted-foreground truncate max-w-[180px]">{q.name}</div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-medium">{formatCurrency(q.price, q.currency)}</div>
                      <div className={`text-xs ${pos ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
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

      {/* Core Functionality */}
      <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 border-b border-border pb-8">
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold">Company Research</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Inspect price history, Market Cap, P/E, P/B, ROE, margins, and company news without needing an account.
          </p>
        </div>
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold">Portfolio Intelligence</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Audit sector weights, single-stock concentration, HHI diversification, and stress-test downside scenarios.
          </p>
        </div>
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold">Goal &amp; SIP Planning</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Calculate SIP, lump-sum, and inflation-adjusted outcomes alongside adverse-market scenarios.
          </p>
        </div>
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold">Research Lab</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Run technical overlays, strategy backtests with transaction costs, and Markowitz frontier optimization.
          </p>
        </div>
      </section>

      {/* Data Sources & Limitations */}
      <section className="rounded-md border border-border bg-card p-5 space-y-2">
        <h2 className="text-sm font-semibold">Data Sources, Limitations &amp; Independence</h2>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Market quotes and historical OHLCV bars are sourced from Yahoo Finance and may be delayed or end-of-day. Where a fundamental ratio or statement is unavailable from the upstream feed, Barter displays <code className="font-mono">—</code> instead of fabricating values. Barter is an independent research and educational platform — not a brokerage or SEBI-registered investment adviser.
        </p>
        <div className="flex flex-wrap gap-4 pt-1 text-xs font-medium">
          <Link to="/help" className="text-primary hover:underline">Help &amp; Methodology</Link>
          <Link to="/disclosures" className="text-primary hover:underline">Risk Disclosures</Link>
          <Link to="/privacy" className="text-primary hover:underline">Privacy Policy</Link>
          <Link to="/terms" className="text-primary hover:underline">Terms of Use</Link>
        </div>
      </section>

      {/* Public Beta Feedback */}
      <section id="feedback" className="rounded-md border border-border bg-card p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Public Beta Feedback</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Help us improve Barter. All fields are optional except sharing at least one note.
          </p>
        </div>

        {submitted ? (
          <div className="rounded border border-emerald-500/30 bg-emerald-500/10 p-4 flex items-center gap-3 text-xs">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <div className="font-semibold text-foreground">Thank you for your feedback</div>
              <div className="text-muted-foreground mt-0.5">
                Your response has been recorded.{" "}
                <button onClick={() => setSubmitted(false)} className="text-primary hover:underline">
                  Submit another response
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleFeedbackSubmit} className="grid gap-4 sm:grid-cols-2 text-xs">
            <div>
              <label className="font-medium text-muted-foreground block mb-1">What were you trying to achieve?</label>
              <input
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="e.g., Check my portfolio's sector exposure"
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label className="font-medium text-muted-foreground block mb-1">Did Barter help?</label>
              <select
                value={didHelp}
                onChange={(e) => setDidHelp(e.target.value)}
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">Select an option…</option>
                <option value="Yes">Yes</option>
                <option value="Partially">Partially</option>
                <option value="No">No</option>
              </select>
            </div>

            <div>
              <label className="font-medium text-muted-foreground block mb-1">What was difficult to understand?</label>
              <input
                value={confusingParts}
                onChange={(e) => setConfusingParts(e.target.value)}
                placeholder="Any unclear label, chart, or workflow"
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label className="font-medium text-muted-foreground block mb-1">What functionality would make you use it regularly?</label>
              <input
                value={requestedFeatures}
                onChange={(e) => setRequestedFeatures(e.target.value)}
                placeholder="e.g., Mutual fund overlap, quarterly statements"
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
              <input
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Optional email or phone for follow-up"
                className="w-full sm:w-72 rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                type="submit"
                disabled={submitting}
                className="rounded bg-primary px-4 py-2 font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
              >
                {submitting ? "Sending..." : "Submit Feedback"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
