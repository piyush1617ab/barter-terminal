import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { formatCurrency } from "@/services/stocks";
import { useExperienceMode } from "@/contexts/ExperienceModeContext";
import { GlossaryTooltip } from "@/components/GlossaryTooltip";
import { NextActions } from "@/components/NextActions";

interface SimYearPoint {
  year: number;
  invested: number;
  baseNominal: number;
  baseReal: number;
  conservativeNominal: number;
  adverseNominal: number;
}

export function simulateScenarios(
  lumpSum: number,
  monthlySip: number,
  years: number,
  annualReturnPct: number,
  inflationPct: number,
  adverseDrawdownPct: number,
  adverseRecoveryPct: number
): SimYearPoint[] {
  const rows: SimYearPoint[] = [];
  const rBase = annualReturnPct / 100;
  const rCons = Math.max(0.01, (annualReturnPct - 3) / 100);
  const rAdvYear1 = -Math.abs(adverseDrawdownPct) / 100;
  const rAdvRecovery = adverseRecoveryPct / 100;
  const inf = inflationPct / 100;

  let valBase = lumpSum;
  let valCons = lumpSum;
  let valAdv = lumpSum;
  let invested = lumpSum;

  for (let y = 1; y <= years; y++) {
    const annualContribution = monthlySip * 12;
    invested += annualContribution;

    // Monthly compounding with start-of-month SIP contribution (annuity due)
    // Adverse Y1 uses effective monthly rate (1 + r)^(1/12) - 1 so a -18% Year-1 shock
    // with zero SIP produces exactly 0.82 * initial capital.
    const advY1MonthlyRate = Math.pow(Math.max(0.01, 1 + rAdvYear1), 1 / 12) - 1;
    const advRecMonthlyRate = Math.pow(Math.max(0.01, 1 + rAdvRecovery), 1 / 12) - 1;
    for (let m = 0; m < 12; m++) {
      valBase = (valBase + monthlySip) * (1 + rBase / 12);
      valCons = (valCons + monthlySip) * (1 + rCons / 12);
      const mRate = y === 1 ? advY1MonthlyRate : advRecMonthlyRate;
      valAdv = (valAdv + monthlySip) * (1 + mRate);
    }

    const discount = Math.pow(1 + inf, y);
    rows.push({
      year: y,
      invested: Math.round(invested),
      baseNominal: Math.round(valBase),
      baseReal: Math.round(valBase / discount),
      conservativeNominal: Math.round(valCons),
      adverseNominal: Math.round(valAdv),
    });
  }
  return rows;
}

export function computeRequiredMonthlySip(
  goalCorpus: number,
  lumpSum: number,
  years: number,
  annualReturnPct: number
): number {
  const r = annualReturnPct / 100 / 12;
  const n = years * 12;
  const lumpFv = lumpSum * Math.pow(1 + r, n);
  const remaining = Math.max(0, goalCorpus - lumpFv);
  if (remaining === 0) return 0;
  if (r <= 0) return Math.round(remaining / n);
  const factor = ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
  return Math.round(remaining / factor);
}

export default function Simulator() {
  const { isGuided } = useExperienceMode();
  const [showAdvancedInputs, setShowAdvancedInputs] = useState(false);

  const [lumpSum, setLumpSum] = useState(100_000);
  const [monthlySip, setMonthlySip] = useState(15_000);
  const [years, setYears] = useState(10);
  const [annualReturnPct, setAnnualReturnPct] = useState(12);
  const [inflationPct, setInflationPct] = useState(6);
  const [adverseDrawdownPct, setAdverseDrawdownPct] = useState(18);
  const [adverseRecoveryPct, setAdverseRecoveryPct] = useState(8);
  const [goalCorpus, setGoalCorpus] = useState(5_000_000);

  const showExtendedControls = !isGuided || showAdvancedInputs;

  const series = useMemo(
    () =>
      simulateScenarios(
        lumpSum,
        monthlySip,
        years,
        annualReturnPct,
        inflationPct,
        adverseDrawdownPct,
        adverseRecoveryPct
      ),
    [lumpSum, monthlySip, years, annualReturnPct, inflationPct, adverseDrawdownPct, adverseRecoveryPct]
  );

  const requiredMonthlySip = useMemo(
    () => computeRequiredMonthlySip(goalCorpus, lumpSum, years, annualReturnPct),
    [goalCorpus, lumpSum, years, annualReturnPct]
  );

  const finalPoint = series[series.length - 1];

  return (
    <div className="mx-auto max-w-[1360px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Investment &amp; Scenario Simulator</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Explore SIP vs lump-sum compounding, inflation-adjusted purchasing power, and adverse-market scenarios before committing capital.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Link to="/quant" className="rounded border border-border bg-card px-2.5 py-1.5 font-medium hover:bg-accent">
            Strategy Backtester →
          </Link>
          <Link to="/advanced" className="rounded border border-border bg-card px-2.5 py-1.5 font-medium hover:bg-accent">
            Markowitz Optimizer →
          </Link>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Controls */}
        <div className="lg:col-span-4 rounded-md border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Scenario Assumptions</h2>
            <span className="text-[11px] text-muted-foreground">
              {isGuided ? "Guided" : "All inputs"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            {[
              { label: "SIP Wealth", lump: 100_000, sip: 15_000, yrs: 10, ret: 12 },
              { label: "Long Horizon", lump: 100_000, sip: 10_000, yrs: 20, ret: 12 },
              { label: "Lump Sum Only", lump: 500_000, sip: 0, yrs: 10, ret: 11 },
              { label: "Conservative", lump: 100_000, sip: 15_000, yrs: 10, ret: 8 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setLumpSum(preset.lump);
                  setMonthlySip(preset.sip);
                  setYears(preset.yrs);
                  setAnnualReturnPct(preset.ret);
                }}
                className="rounded border border-border bg-background px-2 py-1.5 text-left font-medium hover:bg-accent transition"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <SliderInput
            label="Initial Lump Sum"
            value={lumpSum}
            min={0}
            max={2_000_000}
            step={10_000}
            display={formatCurrency(lumpSum)}
            onChange={setLumpSum}
          />
          <SliderInput
            label="Monthly SIP Contribution"
            value={monthlySip}
            min={0}
            max={200_000}
            step={1_000}
            display={formatCurrency(monthlySip)}
            onChange={setMonthlySip}
          />
          <SliderInput
            label="Investment Horizon"
            value={years}
            min={1}
            max={30}
            step={1}
            display={`${years} years`}
            onChange={setYears}
          />
          <SliderInput
            label="Base Annual Return (Nominal)"
            value={annualReturnPct}
            min={4}
            max={18}
            step={0.5}
            display={`${annualReturnPct.toFixed(1)}% p.a.`}
            onChange={setAnnualReturnPct}
          />

          {isGuided && (
            <button
              type="button"
              onClick={() => setShowAdvancedInputs((v) => !v)}
              className="flex w-full items-center justify-between rounded border border-border bg-background px-3 py-2 text-xs font-medium hover:bg-accent transition"
            >
              <span>Inflation, Stress Test &amp; Goal Inputs</span>
              {showAdvancedInputs ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          )}

          {showExtendedControls && (
            <div className="space-y-4">
              <SliderInput
                label="Assumed Annual Inflation"
                value={inflationPct}
                min={2}
                max={10}
                step={0.5}
                display={`${inflationPct.toFixed(1)}% p.a.`}
                onChange={setInflationPct}
              />
              <SliderInput
                label="Year-1 Adverse Drawdown"
                value={adverseDrawdownPct}
                min={5}
                max={45}
                step={1}
                display={`-${adverseDrawdownPct}% in Y1`}
                onChange={setAdverseDrawdownPct}
              />
              <SliderInput
                label="Post-Drawdown Recovery Rate"
                value={adverseRecoveryPct}
                min={2}
                max={18}
                step={0.5}
                display={`${adverseRecoveryPct.toFixed(1)}% p.a.`}
                onChange={setAdverseRecoveryPct}
              />

              <div className="border-t border-border pt-3 space-y-2">
                <SliderInput
                  label="Target Goal Corpus"
                  value={goalCorpus}
                  min={500_000}
                  max={50_000_000}
                  step={100_000}
                  display={formatCurrency(goalCorpus)}
                  onChange={setGoalCorpus}
                />
                <div className="flex items-center justify-between rounded border border-border bg-secondary/40 px-3 py-2 text-xs">
                  <span className="text-muted-foreground">Required Monthly SIP:</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatCurrency(requiredMonthlySip)} / mo
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="rounded border border-border bg-background/60 p-3 text-[11px] text-muted-foreground leading-relaxed space-y-1">
            <div><strong className="text-foreground">Methodology:</strong> Monthly compounding at <code className="font-mono">r / 12</code> with start-of-month SIP contributions (annuity due).</div>
            <div><strong className="text-foreground">Real Value:</strong> Nominal corpus discounted annually by <code className="font-mono">(1 + inflation)^year</code>.</div>
            <div><strong className="text-foreground">Adverse Path:</strong> Applies <code className="font-mono">-{adverseDrawdownPct}%</code> in Year 1, then compounds at <code className="font-mono">{adverseRecoveryPct.toFixed(1)}% p.a.</code> from Year 2 onward.</div>
          </div>
        </div>

        {/* Outputs */}
        <div className="lg:col-span-8 space-y-4">
          {finalPoint && (
            <div className="space-y-3">
              <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
                <SummaryCell label="Total Invested" value={formatCurrency(finalPoint.invested)} />
                <SummaryCell label={`Base (${annualReturnPct}%)`} value={formatCurrency(finalPoint.baseNominal)} highlight="up" />
                <SummaryCell label="Inflation-Adjusted" value={formatCurrency(finalPoint.baseReal)} sub={`At ${inflationPct}% inflation`} />
                <SummaryCell
                  label={`Adverse Y1 (-${adverseDrawdownPct}%)`}
                  value={formatCurrency(finalPoint.adverseNominal)}
                  sub={`Recovers @ ${adverseRecoveryPct.toFixed(1)}% p.a.`}
                  highlight="warn"
                />
              </div>
              <div className="rounded-md border border-border bg-card px-4 py-2.5 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
                <span>
                  <GlossaryTooltip term="SIP">Contributions</GlossaryTooltip>:{" "}
                  <strong className="text-foreground tabular-nums">{formatCurrency(finalPoint.invested)}</strong>{" "}
                  · Estimated market growth:{" "}
                  <strong className="text-foreground tabular-nums">
                    {formatCurrency(Math.max(0, finalPoint.baseNominal - finalPoint.invested))}
                  </strong>
                </span>
                <span>
                  Real purchasing power today:{" "}
                  <strong className="text-foreground tabular-nums">{formatCurrency(finalPoint.baseReal)}</strong>
                </span>
              </div>
            </div>
          )}

          <div className="rounded-md border border-border bg-card p-5">
            <h2 className="text-sm font-semibold mb-3">Nominal vs Inflation-Adjusted Growth Paths</h2>
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis
                    dataKey="year"
                    tickFormatter={(v) => `Y${v}`}
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => `₹${(v / 100_000).toFixed(1)}L`}
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "6px",
                      fontSize: "12px",
                    }}
                    formatter={(val: number, name: string) => [formatCurrency(val), name]}
                    labelFormatter={(y) => `Year ${y}`}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Area type="monotone" dataKey="baseNominal" name="Base (Nominal)" stroke="#2563eb" fill="#2563eb" fillOpacity={0.12} strokeWidth={2} isAnimationActive={false} />
                  <Area type="monotone" dataKey="baseReal" name="Base (Real Purchasing Power)" stroke="#10b981" fill="#10b981" fillOpacity={0.08} strokeWidth={1.75} isAnimationActive={false} />
                  <Area type="monotone" dataKey="adverseNominal" name={`Adverse Y1 (-${adverseDrawdownPct}%)`} stroke="#f59e0b" fill="transparent" strokeWidth={1.5} strokeDasharray="4 4" isAnimationActive={false} />
                  <Area type="monotone" dataKey="invested" name="Capital Invested" stroke="#64748b" fill="transparent" strokeWidth={1.5} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      <NextActions
        items={[
          {
            label: "Inspect Portfolio X-Ray",
            description: "Check how your actual holdings are distributed across sectors and risks.",
            to: "/portfolio",
          },
          {
            label: "Try ₹10,000 historical experiment",
            description: "See how a real Indian stock or Nifty 50 behaved over 1Y–5Y.",
            to: "/learn",
          },
          {
            label: "Backtest rules in Research Lab",
            description: "Test systematic entry/exit rules with transaction costs and slippage.",
            to: "/quant",
          },
        ]}
      />
    </div>
  );
}

function SliderInput({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{label}</span>
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => {
              const num = Number(e.target.value);
              if (Number.isFinite(num)) onChange(Math.max(min, Math.min(max, num)));
            }}
            aria-label={label}
            className="w-24 rounded border border-border bg-background px-2 py-0.5 text-right text-xs font-medium tabular-nums outline-none focus:ring-1 focus:ring-primary"
          />
          <span className="text-[11px] text-muted-foreground tabular-nums hidden sm:inline">({display})</span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary cursor-pointer"
      />
    </div>
  );
}

function SummaryCell({
  label,
  value,
  sub,
  highlight,
}: {
  label: string;
  value: string;
  sub?: string;
  highlight?: "up" | "warn";
}) {
  return (
    <div className="rounded-md border border-border bg-card px-3.5 py-3">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div
        className={`mt-1 font-mono text-sm font-bold tabular-nums ${
          highlight === "up"
            ? "text-emerald-600 dark:text-emerald-400"
            : highlight === "warn"
              ? "text-amber-600 dark:text-amber-400"
              : "text-foreground"
        }`}
      >
        {value}
      </div>
      {sub && <div className="mt-0.5 text-[10px] text-muted-foreground">{sub}</div>}
    </div>
  );
}
