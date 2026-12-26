import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useStockHistory } from "@/hooks/useStock";
import { formatCurrency } from "@/services/stocks";
import { GlossaryTooltip } from "@/components/GlossaryTooltip";
import { Skeleton } from "@/components/Skeleton";

const EXPERIMENT_CHOICES = [
  { symbol: "^NSEI", exchange: "NSE", label: "NIFTY 50 Index" },
  { symbol: "TCS", exchange: "NSE", label: "TCS" },
  { symbol: "RELIANCE", exchange: "NSE", label: "Reliance Industries" },
  { symbol: "HDFCBANK", exchange: "NSE", label: "HDFC Bank" },
  { symbol: "INFY", exchange: "NSE", label: "Infosys" },
  { symbol: "ITC", exchange: "NSE", label: "ITC" },
];

const PERIOD_CHOICES = [
  { key: "6mo", label: "6 Months" },
  { key: "1y", label: "1 Year" },
  { key: "5y", label: "5 Years" },
];

interface ExperimentMetrics {
  startDate: string;
  endDate: string;
  startPrice: number;
  endPrice: number;
  endingValue: number;
  absoluteReturnPct: number;
  cagrPct: number;
  maxDrawdownPct: number;
  recoveryTradingDays: number | null;
  recovered: boolean;
  yearsElapsed: number;
}

function computeExperimentMetrics(
  points: { date: string; close: number }[],
  amount: number
): ExperimentMetrics | null {
  if (!points || points.length < 2 || amount <= 0) return null;
  const start = points[0];
  const end = points[points.length - 1];
  if (start.close <= 0 || end.close <= 0) return null;

  const endingValue = amount * (end.close / start.close);
  const absoluteReturnPct = ((end.close - start.close) / start.close) * 100;

  const msDiff = new Date(end.date).getTime() - new Date(start.date).getTime();
  const yearsElapsed = Math.max(msDiff / (365.25 * 24 * 60 * 60 * 1000), 1 / 12);
  const cagrPct = (Math.pow(end.close / start.close, 1 / yearsElapsed) - 1) * 100;

  let peak = points[0].close;
  let maxDd = 0;
  let maxDdTroughIdx = 0;
  let maxDdPeakValue = peak;

  for (let i = 0; i < points.length; i++) {
    const p = points[i].close;
    if (p > peak) peak = p;
    const dd = peak > 0 ? ((p - peak) / peak) * 100 : 0;
    if (dd < maxDd) {
      maxDd = dd;
      maxDdTroughIdx = i;
      maxDdPeakValue = peak;
    }
  }

  let recovered = false;
  let recoveryTradingDays: number | null = null;
  if (maxDd < 0) {
    for (let j = maxDdTroughIdx + 1; j < points.length; j++) {
      if (points[j].close >= maxDdPeakValue) {
        recovered = true;
        recoveryTradingDays = j - maxDdTroughIdx;
        break;
      }
    }
  } else {
    recovered = true;
    recoveryTradingDays = 0;
  }

  return {
    startDate: start.date,
    endDate: end.date,
    startPrice: start.close,
    endPrice: end.close,
    endingValue,
    absoluteReturnPct,
    cagrPct,
    maxDrawdownPct: maxDd,
    recoveryTradingDays,
    recovered,
    yearsElapsed,
  };
}

export function HistoricalExperiment() {
  const [amount, setAmount] = useState(10_000);
  const [selected, setSelected] = useState(EXPERIMENT_CHOICES[1]);
  const [period, setPeriod] = useState("1y");

  const { data: stockHist, isLoading: stockLoading } = useStockHistory(
    selected.symbol,
    selected.exchange,
    period
  );
  const { data: benchHist, isLoading: benchLoading } = useStockHistory("^NSEI", "NSE", period);

  const metrics = useMemo(
    () => (stockHist?.points ? computeExperimentMetrics(stockHist.points, amount) : null),
    [stockHist, amount]
  );
  const benchMetrics = useMemo(
    () => (benchHist?.points ? computeExperimentMetrics(benchHist.points, amount) : null),
    [benchHist, amount]
  );

  return (
    <div className="rounded-md border border-border bg-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
        <div>
          <h2 className="text-base font-semibold">Interactive Historical Experiment</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            See what a hypothetical investment would have experienced using real historical market prices—including its worst drop along the way.
          </p>
        </div>
        <span className="rounded border border-border bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
          Historical · Not a forecast
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="text-xs font-medium text-muted-foreground">Hypothetical Amount (INR)</label>
          <input
            type="number"
            min={1000}
            max={10_000_000}
            step={1000}
            value={amount}
            onChange={(e) => setAmount(Math.max(1000, Number(e.target.value) || 10_000))}
            className="mt-1 w-full rounded border border-border bg-background px-3 py-1.5 font-mono text-xs"
          />
        </div>

        <div>
          <label className="text-xs font-medium text-muted-foreground">Company or Benchmark</label>
          <select
            value={selected.symbol}
            onChange={(e) => {
              const found = EXPERIMENT_CHOICES.find((c) => c.symbol === e.target.value);
              if (found) setSelected(found);
            }}
            className="mt-1 w-full rounded border border-border bg-background px-3 py-1.5 text-xs"
          >
            {EXPERIMENT_CHOICES.map((c) => (
              <option key={c.symbol} value={c.symbol}>
                {c.label} ({c.symbol})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-medium text-muted-foreground">Historical Window</label>
          <div className="mt-1 grid grid-cols-3 gap-1">
            {PERIOD_CHOICES.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPeriod(p.key)}
                className={`rounded border px-2 py-1.5 text-xs font-medium transition ${
                  period === p.key
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {stockLoading || benchLoading ? (
        <Skeleton height={110} />
      ) : !metrics ? (
        <div className="rounded border border-border bg-background p-4 text-xs text-muted-foreground">
          Historical price series for {selected.symbol} is temporarily unavailable from the upstream feed. Try another instrument or window.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
            <ExpStat label="Initial Investment" value={formatCurrency(amount)} />
            <ExpStat
              label="Historical Ending Value"
              value={formatCurrency(metrics.endingValue)}
              sub={`${metrics.absoluteReturnPct >= 0 ? "+" : ""}${metrics.absoluteReturnPct.toFixed(1)}% total`}
            />
            <ExpStat
              label={<GlossaryTooltip term="CAGR">Annualised (CAGR)</GlossaryTooltip>}
              value={`${metrics.cagrPct >= 0 ? "+" : ""}${metrics.cagrPct.toFixed(2)}%`}
              sub={`${metrics.yearsElapsed.toFixed(1)} yrs`}
            />
            <ExpStat
              label={<GlossaryTooltip term="Max Drawdown">Worst Historical Drop</GlossaryTooltip>}
              value={`${metrics.maxDrawdownPct.toFixed(1)}%`}
              sub="Peak-to-trough decline"
            />
            <ExpStat
              label="Recovery After Drop"
              value={
                metrics.recovered
                  ? metrics.recoveryTradingDays === 0
                    ? "No drawdown"
                    : `~${metrics.recoveryTradingDays} trading days`
                  : "Not yet recovered"
              }
              sub={
                benchMetrics
                  ? `NIFTY 50: ${benchMetrics.cagrPct >= 0 ? "+" : ""}${benchMetrics.cagrPct.toFixed(1)}% CAGR`
                  : undefined
              }
            />
          </div>

          <div className="rounded border border-border bg-background/60 p-3.5 text-xs text-muted-foreground leading-relaxed space-y-1">
            <p className="text-foreground">
              <strong className="font-semibold">What this means in plain English:</strong>{" "}
              {formatCurrency(amount)} placed in {selected.label} from {metrics.startDate} to {metrics.endDate} would have ended at{" "}
              <strong className="font-semibold">{formatCurrency(metrics.endingValue)}</strong> ({metrics.cagrPct.toFixed(1)}% per year). Along the way, it experienced a temporary drop of{" "}
              <strong className="font-semibold">{Math.abs(metrics.maxDrawdownPct).toFixed(1)}%</strong> from its peak before{" "}
              {metrics.recovered
                ? `recovering in roughly ${metrics.recoveryTradingDays} trading sessions.`
                : "remaining below that prior peak by the end of the window."}
            </p>
            <p className="text-[11px]">
              Assumptions: Buy-and-hold using adjusted closing prices from {metrics.startDate} to {metrics.endDate}, excluding brokerage, taxes, and slippage. Past returns never guarantee future performance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <Link
              to={`/stock/${encodeURIComponent(selected.symbol)}?ex=${selected.exchange}`}
              className="font-medium text-foreground hover:underline"
            >
              Inspect {selected.label} research page →
            </Link>
            <Link to="/plan" className="font-medium text-muted-foreground hover:text-foreground">
              Plan a monthly SIP in Simulator →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function ExpStat({
  label,
  value,
  sub,
}: {
  label: React.ReactNode;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded border border-border bg-background/60 px-3 py-2.5">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">{sub}</div>}
    </div>
  );
}
