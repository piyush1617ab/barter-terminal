import { Link, useLocation } from "react-router-dom";

const TABS = [
  { to: "/help", label: "Help, Methodology & FAQ" },
  { to: "/disclosures", label: "Risk Disclosures" },
  { to: "/privacy", label: "Privacy Policy" },
  { to: "/terms", label: "Terms of Use" },
];

export default function InfoPages() {
  const { pathname } = useLocation();

  return (
    <div className="mx-auto max-w-[920px] space-y-6 py-2">
      <div className="border-b border-border pb-3">
        <h1 className="text-lg font-semibold tracking-tight">Barter Documentation &amp; Policies</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Methodology, data sources, privacy practices, and financial risk disclosures.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-border">
        {TABS.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition ${
              pathname === t.to
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {pathname === "/privacy" ? (
        <div className="space-y-4 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-base font-semibold text-foreground">Privacy Policy</h2>
          <p>
            Barter respects your financial privacy. You can research companies, screen markets, run simulations, and inspect the Sample Portfolio without creating an account or sharing personal details.
          </p>
          <p>
            When you add holdings, watchlists, or price alerts in local/guest mode, that data is stored strictly in your browser&apos;s <code className="font-mono">localStorage</code> and is never transmitted to third parties. Barter never asks for brokerage passwords, Demat PINs, or trading credentials.
          </p>
          <p>
            You can delete all locally stored portfolio, watchlist, alert, and profile data anytime from your <Link to="/profile" className="text-primary hover:underline">Profile</Link> page.
          </p>
        </div>
      ) : pathname === "/terms" ? (
        <div className="space-y-4 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-base font-semibold text-foreground">Terms of Use</h2>
          <p>
            Barter is provided for informational, educational, and quantitative research purposes only. By using Barter, you acknowledge that all calculations, charts, backtests, and portfolio observations are provided &ldquo;as is&rdquo; without warranty of accuracy or fitness for any specific investment decision.
          </p>
          <p>
            You are solely responsible for verifying prices, corporate actions, and tax implications with official exchange filings (NSE/BSE) and a qualified financial adviser before making real-money transactions.
          </p>
        </div>
      ) : pathname === "/disclosures" ? (
        <div className="space-y-4 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-base font-semibold text-foreground">Financial Risk &amp; Data Disclosures</h2>
          <p>
            <strong>Not SEBI-Registered Advice:</strong> Barter is an independent software platform. Nothing on Barter constitutes personalized investment advice, a buy/sell recommendation, or a solicitation to trade securities.
          </p>
          <p>
            <strong>Market Data Sources:</strong> Quotes, OHLCV history, and company fundamentals are retrieved from public market data feeds and may be delayed, end-of-day, or cached. Unavailable metrics are displayed as <code className="font-mono">—</code> rather than fabricated.
          </p>
          <p>
            <strong>Backtests &amp; Simulations:</strong> Historical backtests and SIP/stress simulations rely on user-defined assumptions and historical prices. Past performance does not guarantee future results.
          </p>
        </div>
      ) : (
        <div className="space-y-5 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-base font-semibold text-foreground">Help, Methodology &amp; FAQ</h2>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-foreground">How is 1-day price change calculated?</h3>
            <p className="text-xs">
              1D return is calculated as <code className="font-mono">(Current Price − Previous Trading Session Close) / Previous Trading Session Close</code>.
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-foreground">How does Portfolio X-Ray measure concentration (HHI)?</h3>
            <p className="text-xs">
              The Herfindahl-Hirschman Index (HHI) sums the squared portfolio weights (<code className="font-mono">Σ w² × 10,000</code>). Values below 1,500 indicate broad diversification; 1,500–2,500 indicates moderate concentration; above 2,500 indicates concentrated capital.
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-foreground">How are technical indicators computed?</h3>
            <p className="text-xs">
              RSI(14) uses Wilder&apos;s smoothed moving average across 1Y daily closing prices. Backtest CAGR uses actual elapsed calendar years between the first and last bar, and deducts configurable commission and slippage on both entry and exit.
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-foreground">Need to report an issue or request a feature?</h3>
            <p className="text-xs">
              Use the <Link to="/#feedback" className="text-primary hover:underline">Public Beta Feedback form</Link> on the overview page.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
