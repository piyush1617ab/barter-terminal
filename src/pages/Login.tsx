import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { BRAND } from "@/config/brand";
import { toast } from "sonner";

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await signIn(email, password);
    setLoading(false);
    if (error) toast.error(error);
    else {
      toast.success("Signed in to Barter");
      navigate("/");
    }
  };

  return (
    <div className="mx-auto flex min-h-[78vh] max-w-4xl items-center justify-center px-4 py-8 barter-enter">
      <div className="grid w-full overflow-hidden rounded-md border border-border bg-card md:grid-cols-2">
        {/* Left: Institutional Overview (Zerodha / Groww style) */}
        <div className="hidden md:flex flex-col justify-between border-r border-border bg-muted/30 p-7">
          <div>
            <div className="text-xl font-bold tracking-tight">{BRAND.name}</div>
            <p className="mt-1 text-xs text-muted-foreground">{BRAND.tagline}</p>

            <div className="mt-8 space-y-4">
              <div>
                <div className="text-xs font-semibold text-foreground">NSE, BSE &amp; Global Coverage</div>
                <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                  Track Indian and global equities, indices, sector breadth, and multi-timeframe price history in one terminal.
                </p>
              </div>
              <div>
                <div className="text-xs font-semibold text-foreground">Quantitative Backtesting Lab</div>
                <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                  Simulate rules on 5Y bars with Sharpe, Sortino, drawdown, parameter sweeps, and walk-forward validation.
                </p>
              </div>
              <div>
                <div className="text-xs font-semibold text-foreground">Portfolio Optimization &amp; AI Copilot</div>
                <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                  Compute Markowitz efficient frontiers and query live market metrics with a tool-grounded research assistant.
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-border pt-4 text-[11px] text-muted-foreground">
            Educational &amp; research terminal. Not a SEBI-registered investment adviser.
          </div>
        </div>

        {/* Right: Clean Auth Form */}
        <div className="relative p-7">
          {loading && <div className="barter-progress-bar absolute inset-x-0 top-0 h-0.5 bg-border" />}

          <div className="mb-6">
            <h1 className="text-lg font-semibold tracking-tight">Sign in to Barter</h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Access your saved watchlist, portfolio holdings, and price alerts.
            </p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted-foreground">Password</label>
                <Link to="/forgot-password" className="text-[11px] text-primary hover:underline">
                  Forgot password?
                </Link>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <button
              disabled={loading}
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded bg-primary px-4 py-2 text-xs font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Continue
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            New to Barter?{" "}
            <Link to="/signup" className="font-medium text-primary hover:underline">
              Create an account
            </Link>
          </p>

          <div className="mt-4 border-t border-border pt-4 text-center">
            <Link
              to="/overview"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
            >
              Explore live market terminal as guest
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
