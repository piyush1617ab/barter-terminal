import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { BRAND } from "@/config/brand";
import { toast } from "sonner";

function strengthLabel(p: string) {
  let s = 0;
  if (p.length >= 8) s++;
  if (/[A-Z]/.test(p)) s++;
  if (/[0-9]/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return ["weak", "weak", "medium", "strong", "very strong"][s];
}

export default function Signup() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      toast.error("Passwords don't match");
      return;
    }
    if (password.length < 8) {
      toast.error("Use at least 8 characters");
      return;
    }
    setLoading(true);
    const { error } = await signUp(email, password, name);
    setLoading(false);
    if (error) toast.error(error);
    else {
      toast.success("Account created in Barter");
      navigate("/");
    }
  };

  const s = strengthLabel(password);
  const sColor = s === "weak" ? "text-danger" : s === "medium" ? "text-amber-500" : "text-gain";

  return (
    <div className="mx-auto flex min-h-[78vh] max-w-4xl items-center justify-center px-4 py-8 barter-enter">
      <div className="grid w-full overflow-hidden rounded-md border border-border bg-card md:grid-cols-2">
        {/* Left: Institutional Overview */}
        <div className="hidden md:flex flex-col justify-between border-r border-border bg-muted/30 p-7">
          <div>
            <div className="text-xl font-bold tracking-tight">{BRAND.name}</div>
            <p className="mt-1 text-xs text-muted-foreground">{BRAND.tagline}</p>

            <div className="mt-8 space-y-4">
              <div>
                <div className="text-xs font-semibold text-foreground">Built for Serious Research</div>
                <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                  Analyze NSE &amp; BSE stocks, detect technical setups, and save custom watchlists and price alerts.
                </p>
              </div>
              <div>
                <div className="text-xs font-semibold text-foreground">Transparent Metrics</div>
                <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                  Every chart, backtest, and AI tool response cites retrieved market timestamps and flags low-sample runs.
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-border pt-4 text-[11px] text-muted-foreground">
            Educational &amp; research terminal. Not a SEBI-registered investment adviser.
          </div>
        </div>

        {/* Right: Signup Form */}
        <div className="relative p-7">
          {loading && <div className="barter-progress-bar absolute inset-x-0 top-0 h-0.5 bg-border" />}

          <div className="mb-5">
            <h1 className="text-lg font-semibold tracking-tight">Create your Barter account</h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Save watchlists, portfolio positions, and research history.
            </p>
          </div>

          <form onSubmit={submit} className="space-y-3.5">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Full name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Piyush"
                className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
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
                {password && <span className={`font-mono text-[10px] ${sColor}`}>Strength: {s}</span>}
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Confirm password</label>
              <input
                type="password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Re-enter password"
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
                  Creating account...
                </>
              ) : (
                <>
                  Create account
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
