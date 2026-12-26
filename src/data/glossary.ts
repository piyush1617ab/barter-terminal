export interface GlossaryEntry {
  term: string;
  summary: string;
  formula: string;
  whyItMatters: string;
  limitations: string;
  nextStep: string;
}

export const GLOSSARY_LIBRARY: Record<string, GlossaryEntry> = {
  "P/E": {
    term: "P/E Ratio (Price-to-Earnings)",
    summary:
      "If a share costs ₹500 and annual earnings per share are ₹25, its P/E is 20. Investors are paying ₹20 for every ₹1 of annual earnings.",
    formula: "Share Price ÷ Earnings Per Share (EPS)",
    whyItMatters:
      "Helps compare how expensive a company's profits are relative to sector peers and its own historical range.",
    limitations:
      "Meaningless when earnings are negative or distorted by one-time gains; high-growth firms often trade at higher P/E.",
    nextStep: "Compare against sector peers and check whether revenue and EPS are growing.",
  },
  "P/E Ratio": {
    term: "P/E Ratio (Price-to-Earnings)",
    summary:
      "If a share costs ₹500 and annual earnings per share are ₹25, its P/E is 20. Investors are paying ₹20 for every ₹1 of annual earnings.",
    formula: "Share Price ÷ Earnings Per Share (EPS)",
    whyItMatters:
      "Helps compare how expensive a company's profits are relative to sector peers and its own historical range.",
    limitations:
      "Meaningless when earnings are negative or distorted by one-time gains; high-growth firms often trade at higher P/E.",
    nextStep: "Compare against sector peers and check whether revenue and EPS are growing.",
  },
  "P/B": {
    term: "P/B Ratio (Price-to-Book)",
    summary:
      "Compares a company's market price to its accounting net worth (assets minus liabilities) per share.",
    formula: "Share Price ÷ Book Value Per Share",
    whyItMatters:
      "Useful for capital-intensive businesses, banks, and NBFCs where balance-sheet assets drive earnings.",
    limitations:
      "Understates value for asset-light software or brand-driven companies whose intangibles are not on the balance sheet.",
    nextStep: "Review ROE alongside P/B: a high P/B is often paired with consistently high ROE.",
  },
  EPS: {
    term: "EPS (Earnings Per Share)",
    summary:
      "The portion of a company's net profit allocated to each outstanding share.",
    formula: "(Net Profit − Preferred Dividends) ÷ Weighted Average Shares",
    whyItMatters:
      "Tracks per-share profitability over time, adjusting for share count.",
    limitations:
      "Can be boosted by share buybacks or one-time accounting items without underlying business growth.",
    nextStep: "Check multi-year EPS trend alongside operating cash flow.",
  },
  ROE: {
    term: "ROE (Return on Equity)",
    summary:
      "Measures how much profit a company generates for every ₹1 of shareholders' equity. An ROE of 18% means ₹18 profit per ₹100 of equity.",
    formula: "Net Income ÷ Shareholders' Equity × 100",
    whyItMatters:
      "Indicates how efficiently management compounds shareholder capital.",
    limitations:
      "High debt reduces equity and artificially inflates ROE, masking financial risk.",
    nextStep: "Check Debt-to-Equity and ROCE to confirm returns are not purely leverage-driven.",
  },
  ROCE: {
    term: "ROCE (Return on Capital Employed)",
    summary:
      "Measures operating profit generated on all long-term capital (both equity and debt) used by the business.",
    formula: "EBIT ÷ (Total Assets − Current Liabilities) × 100",
    whyItMatters:
      "Gives a cleaner picture than ROE for companies that carry debt or operate in capital-heavy industries.",
    limitations:
      "Can look artificially high if fixed assets are old and heavily depreciated.",
    nextStep: "Compare ROCE against the company's cost of borrowing and sector peers.",
  },
  "Market Cap": {
    term: "Market Capitalisation",
    summary:
      "Total market value of a company's shares. If 10 crore shares trade at ₹1,000 each, Market Cap is ₹1,00,000 crore.",
    formula: "Current Share Price × Total Outstanding Shares",
    whyItMatters:
      "Indicates company scale and liquidity: Large-caps tend to be steadier, while mid/small-caps carry higher volatility.",
    limitations:
      "Reflects equity market value only and excludes debt or cash on the balance sheet.",
    nextStep: "Review valuation ratios and debt levels before comparing companies of different sizes.",
  },
  "Debt-to-Equity": {
    term: "Debt-to-Equity Ratio",
    summary:
      "Shows how much debt a company uses relative to shareholders' equity. A ratio of 0.5 means ₹0.50 of debt per ₹1 of equity.",
    formula: "Total Debt ÷ Shareholders' Equity",
    whyItMatters:
      "Helps assess balance-sheet resilience during economic slowdowns or rising interest rates.",
    limitations:
      "Banks and financial institutions naturally carry high leverage, so compare only within the same industry.",
    nextStep: "Check operating profit margins and cash flow to see if debt obligations are comfortably covered.",
  },
  "Revenue Growth": {
    term: "Revenue Growth",
    summary:
      "Percentage increase in a company's top-line sales compared to the prior year or quarter.",
    formula: "(Current Revenue − Prior Revenue) ÷ Prior Revenue × 100",
    whyItMatters:
      "Sustained revenue growth shows genuine customer demand rather than cost-cutting alone.",
    limitations:
      "Fast revenue growth with falling margins or negative cash flow can destroy shareholder value.",
    nextStep: "Compare revenue growth with net profit margins and EPS growth.",
  },
  "Profit Margins": {
    term: "Profit Margins",
    summary:
      "The percentage of revenue a company keeps as profit after expenses. A 15% net margin means ₹15 profit per ₹100 of sales.",
    formula: "Net Profit ÷ Total Revenue × 100",
    whyItMatters:
      "Higher, stable margins often signal pricing power and operational discipline.",
    limitations:
      "Margins vary widely across sectors (retail is thin-margin; software is high-margin).",
    nextStep: "Track whether margins are expanding or compressing over several quarters.",
  },
  "Dividend Yield": {
    term: "Dividend Yield",
    summary:
      "Annual cash dividend paid per share as a percentage of the current share price.",
    formula: "Annual Dividend Per Share ÷ Current Share Price × 100",
    whyItMatters:
      "Shows the cash income component of owning a stock, separate from price appreciation.",
    limitations:
      "A very high yield can signal a falling share price or an unsustainable payout rather than generosity.",
    nextStep: "Check whether earnings and free cash flow comfortably cover the dividend.",
  },
  CAGR: {
    term: "CAGR (Compound Annual Growth Rate)",
    summary:
      "The smoothed annual rate at which an investment would have grown if it compounded steadily every year.",
    formula: "(Ending Value ÷ Beginning Value)^(1 ÷ Years) − 1",
    whyItMatters:
      "Lets you compare investments held over different time horizons on an apples-to-apples annual basis.",
    limitations:
      "Hides the ups and downs along the way—two investments with the same CAGR can have vastly different drawdowns.",
    nextStep: "Always inspect Max Drawdown and Volatility alongside CAGR.",
  },
  Volatility: {
    term: "Annualised Volatility",
    summary:
      "Measures how widely daily or monthly returns swing around their average, scaled to an annual figure.",
    formula: "Standard Deviation of Daily Returns × √252",
    whyItMatters:
      "Quantifies price uncertainty: higher volatility means wider swings in both directions.",
    limitations:
      "Treats upside surges and downside crashes identically and assumes past dispersion persists.",
    nextStep: "Pair with Max Drawdown and Sortino Ratio to focus specifically on downside risk.",
  },
  Beta: {
    term: "Beta",
    summary:
      "Measures how sensitive a stock is to moves in the broader market index. A Beta of 1.2 suggests ~1.2% move for a 1% index move.",
    formula: "Covariance(Stock, Benchmark) ÷ Variance(Benchmark)",
    whyItMatters:
      "Helps estimate how aggressively a holding reacts during market rallies and sell-offs.",
    limitations:
      "Backward-looking and unstable if a company's business mix or leverage changes.",
    nextStep: "Use Beta together with sector exposure to understand overall portfolio sensitivity.",
  },
  "Sharpe Ratio": {
    term: "Sharpe Ratio",
    summary:
      "Measures excess return earned above a risk-free rate for each unit of total volatility taken.",
    formula: "(Annualised Return − Risk-Free Rate) ÷ Annualised Volatility",
    whyItMatters:
      "Helps distinguish genuine risk-adjusted outperformance from returns achieved simply by taking extreme risk.",
    limitations:
      "Penalizes upside volatility equally with downside crashes; can be distorted over short sample windows.",
    nextStep: "Compare with Sortino Ratio and benchmark Sharpe over the same date range.",
  },
  "Sortino Ratio": {
    term: "Sortino Ratio",
    summary:
      "Similar to the Sharpe Ratio, but divides excess return only by downside volatility rather than all price swings.",
    formula: "(Annualised Return − Risk-Free Rate) ÷ Annualised Downside Deviation",
    whyItMatters:
      "Focuses strictly on harmful negative fluctuations, which matches how most investors experience risk.",
    limitations:
      "Requires enough negative return observations to estimate downside deviation reliably.",
    nextStep: "Check Max Drawdown to see the worst peak-to-trough decline experienced.",
  },
  "Max Drawdown": {
    term: "Maximum Drawdown",
    summary:
      "The largest percentage drop from a historical peak to a subsequent trough before a new peak is reached.",
    formula: "Min((Portfolio Value − Running Peak) ÷ Running Peak)",
    whyItMatters:
      "Shows the worst historical loss you would have had to sit through during the test period.",
    limitations:
      "Only captures the single worst historical episode; future downturns can be deeper or longer.",
    nextStep: "Test whether you could stay invested through a similar decline in the Financial Simulator.",
  },
  RSI: {
    term: "RSI (Relative Strength Index)",
    summary:
      "A 0–100 momentum oscillator tracking recent up-days versus down-days (typically 14 periods). Above 70 is often called overbought; below 30 oversold.",
    formula: "100 − [100 ÷ (1 + Average Gain ÷ Average Loss)]",
    whyItMatters:
      "Helps spot stretched short-term momentum in technical analysis.",
    limitations:
      "Stocks in strong trends can remain overbought or oversold for weeks without reversing.",
    nextStep: "Combine RSI with trend filters (such as 50/200 DMA) and backtesting before relying on signals.",
  },
  MACD: {
    term: "MACD (Moving Average Convergence Divergence)",
    summary:
      "Tracks the difference between a fast (12-day) and slow (26-day) exponential moving average, plus a 9-day signal line.",
    formula: "EMA(12) − EMA(26); Signal = EMA(9) of MACD",
    whyItMatters:
      "Highlights shifts in trend direction and momentum acceleration.",
    limitations:
      "A lagging indicator that produces false crossovers in sideways, range-bound markets.",
    nextStep: "Inspect historical crossovers in Backtesting with transaction costs enabled.",
  },
  "Moving Averages": {
    term: "Moving Averages (SMA / EMA)",
    summary:
      "Smooths daily price noise by averaging closing prices over a rolling window such as 20, 50, or 200 trading days.",
    formula: "SMA(n) = Sum of last n closes ÷ n",
    whyItMatters:
      "Helps separate the primary trend from day-to-day market noise.",
    limitations:
      "Inherently lags price reversals; crossovers react after part of a move has already happened.",
    nextStep: "Test moving-average rules in Research Lab to see how whipsaws affect returns.",
  },
  HHI: {
    term: "HHI (Herfindahl-Hirschman Index)",
    summary:
      "A portfolio concentration score from 0 to 10,000. Lower means more evenly spread; 10,000 means 100% in a single stock.",
    formula: "Sum of (Weight%² ) across all holdings",
    whyItMatters:
      "Reveals hidden concentration risk even when you own many stocks if 1–2 positions dominate.",
    limitations:
      "Treats all positions symmetrically without accounting for sector overlap or correlation.",
    nextStep: "Review sector weights and top-3 concentration alongside HHI in Portfolio X-Ray.",
  },
  Correlation: {
    term: "Correlation",
    summary:
      "Measures how closely two assets move together on a scale from −1 (opposite) to +1 (lockstep).",
    formula: "Covariance(A, B) ÷ (StdDev(A) × StdDev(B))",
    whyItMatters:
      "Combining assets with low correlation reduces portfolio swings without necessarily sacrificing return.",
    limitations:
      "Correlations often spike toward +1 during broad market panics when diversification is needed most.",
    nextStep: "Inspect the correlation matrix in Portfolio Optimization before adding new holdings.",
  },
  Covariance: {
    term: "Covariance",
    summary:
      "Measures how two assets' returns vary together in raw return units; the building block of portfolio variance.",
    formula: "Average of (Return_A − Mean_A) × (Return_B − Mean_B)",
    whyItMatters:
      "Used directly by Markowitz optimization to calculate total portfolio volatility.",
    limitations:
      "Harder to interpret visually than correlation because its scale depends on each stock's volatility.",
    nextStep: "Check Correlation and Portfolio Weights in Portfolio Optimization.",
  },
  Alpha: {
    term: "Alpha",
    summary:
      "Return generated above or below what would be expected relative to a benchmark index.",
    formula: "Portfolio Return − [Risk-Free Rate + Beta × (Benchmark Return − Risk-Free Rate)]",
    whyItMatters:
      "Separates skill or factor exposure from simply riding the overall market.",
    limitations:
      "Short-term alpha is noisy and often disappears once fees, taxes, and slippage are included.",
    nextStep: "Verify net-of-cost performance against the Nifty 50 benchmark in Backtesting.",
  },
  "Portfolio Weights": {
    term: "Portfolio Weights",
    summary:
      "The percentage share of your total portfolio market value invested in each holding.",
    formula: "Holding Market Value ÷ Total Portfolio Market Value × 100",
    whyItMatters:
      "Determines how much each company actually drives your gains, losses, and risk.",
    limitations:
      "Weights drift over time as prices move, requiring periodic review or rebalancing.",
    nextStep: "Check whether any single position exceeds your comfort limit in Portfolio X-Ray.",
  },
  SIP: {
    term: "SIP (Systematic Investment Plan)",
    summary:
      "Investing a fixed amount at regular intervals (typically monthly) regardless of short-term market levels.",
    formula: "FV = P × [((1 + r)^n − 1) ÷ r] × (1 + r)",
    whyItMatters:
      "Builds investing discipline and averages purchase prices across market ups and downs.",
    limitations:
      "Does not eliminate market risk or guarantee positive returns over short horizons.",
    nextStep: "Model monthly SIPs and inflation impact in the Financial Simulator.",
  },
  Demat: {
    term: "Demat Account",
    summary:
      "Dematerialised account that holds your shares and securities electronically, similar to a bank account for equities.",
    formula: "Electronic custody ledger maintained via NSDL or CDSL",
    whyItMatters:
      "Required in India to hold listed shares; Barter connects to no brokerage and is purely for research.",
    limitations:
      "Holding shares safely in Demat does not protect against market price declines.",
    nextStep: "Use Barter Portfolio X-Ray to analyze holdings held in your brokerage.",
  },
  NSE: {
    term: "NSE (National Stock Exchange)",
    summary: "India's largest stock exchange by equity trading volume, home to the Nifty 50 index.",
    formula: "Benchmark: NIFTY 50",
    whyItMatters: "Provides high liquidity and tighter bid-ask spreads for most major Indian stocks.",
    limitations: "Some smaller companies trade exclusively on BSE.",
    nextStep: "Search NSE-listed companies from the top search bar or Discover page.",
  },
  BSE: {
    term: "BSE (Bombay Stock Exchange)",
    summary: "Asia's oldest stock exchange (est. 1875), home to the 30-stock Sensex index.",
    formula: "Benchmark: S&P BSE SENSEX",
    whyItMatters: "Lists over 5,000 companies, including many smaller businesses not listed on NSE.",
    limitations: "Lower liquidity in smaller BSE-only stocks can increase execution slippage.",
    nextStep: "Check volume and 52-week range before analyzing thinly traded stocks.",
  },
  SEBI: {
    term: "SEBI (Securities and Exchange Board of India)",
    summary: "India's statutory regulator overseeing stock exchanges, mutual funds, brokers, and investment advisers.",
    formula: "Regulatory authority for Indian capital markets",
    whyItMatters: "Enforces disclosure rules, market-cap classifications, and investor protection.",
    limitations: "Regulation improves transparency but does not insure against investment losses.",
    nextStep: "Read Barter's Risk Disclosures to understand what this research platform provides.",
  },
  ETF: {
    term: "ETF (Exchange-Traded Fund)",
    summary: "A basket of stocks or bonds that tracks an index and trades on an exchange like a single share.",
    formula: "Market Price ≈ Net Asset Value (NAV) of underlying basket",
    whyItMatters: "Offers instant diversification at low ongoing expense ratios.",
    limitations: "Low-volume ETFs can trade at slight premiums or discounts to their underlying NAV.",
    nextStep: "Compare an index benchmark against active stock picks in Compare.",
  },
  EBITDA: {
    term: "EBITDA",
    summary: "Earnings Before Interest, Taxes, Depreciation, and Amortisation: a measure of core operating cash profit.",
    formula: "Operating Profit + Depreciation + Amortisation",
    whyItMatters: "Helps compare operating profitability across companies with different debt or tax structures.",
    limitations: "Ignores capital expenditure needed to maintain equipment and debt interest obligations.",
    nextStep: "Check net profit margins and debt alongside operating results.",
  },
  IPO: {
    term: "IPO (Initial Public Offering)",
    summary: "The process by which a private company first sells shares to public investors on a stock exchange.",
    formula: "Offer Price × Shares Issued = Initial Public Float",
    whyItMatters: "Gives public investors access to newly listed businesses.",
    limitations: "Newly listed stocks have short public track records and can experience sharp post-listing swings.",
    nextStep: "Wait for post-listing quarterly results and compare valuation against listed peers.",
  },
  NAV: {
    term: "NAV (Net Asset Value)",
    summary: "The per-unit market value of a mutual fund or ETF after deducting liabilities and expenses.",
    formula: "(Total Fund Assets − Liabilities) ÷ Total Units",
    whyItMatters: "Used to measure mutual fund performance over time.",
    limitations: "A low NAV (e.g. ₹10) does not make a fund 'cheaper' than a fund with a ₹100 NAV.",
    nextStep: "Compare percentage returns and expense ratios rather than absolute NAV.",
  },
  "F&O": {
    term: "F&O (Futures and Options)",
    summary: "Derivative contracts whose value depends on an underlying stock or index, typically carrying leverage and expiry dates.",
    formula: "Leveraged derivative contracts with fixed expiry",
    whyItMatters: "Used for hedging or short-term trading, but carries substantial risk of capital loss.",
    limitations: "SEBI studies show the vast majority of individual F&O traders lose money.",
    nextStep: "Focus on long-term equity research and diversification before considering derivatives.",
  },
  Bullish: {
    term: "Bullish",
    summary: "Describes an expectation or trend where prices are rising.",
    formula: "Positive price momentum / upward trend",
    whyItMatters: "Common shorthand in market news and technical summaries.",
    limitations: "Sentiment can reverse rapidly around earnings or macro events.",
    nextStep: "Verify fundamentals and valuation rather than relying on sentiment labels.",
  },
  Bearish: {
    term: "Bearish",
    summary: "Describes an expectation or trend where prices are falling.",
    formula: "Negative price momentum / downward trend",
    whyItMatters: "Reminds investors to check downside risk and balance-sheet strength.",
    limitations: "Bearish sentiment often peaks near market bottoms.",
    nextStep: "Check Max Drawdown and long-term business health.",
  },
  Volume: {
    term: "Trading Volume",
    summary: "Total number of shares bought and sold during a trading session or period.",
    formula: "Sum of shares traded in period",
    whyItMatters: "High volume indicates stronger liquidity and lower difficulty entering or exiting a position.",
    limitations: "Volume spikes can accompany both panic selling and institutional accumulation.",
    nextStep: "Check average daily volume before simulating strategies on smaller stocks.",
  },
  "Bollinger Bands": {
    term: "Bollinger Bands",
    summary: "A moving average surrounded by upper and lower bands set at two standard deviations of recent price.",
    formula: "SMA(20) ± 2 × StdDev(20)",
    whyItMatters: "Visualizes when volatility expands or contracts relative to recent history.",
    limitations: "Touching an upper or lower band is not an automatic buy or sell signal.",
    nextStep: "Test Bollinger Band rules in Research Lab to observe real win rates and drawdowns.",
  },
  Sensex: {
    term: "S&P BSE Sensex",
    summary: "India's benchmark index of 30 large, established companies listed on the Bombay Stock Exchange.",
    formula: "Free-float market-cap weighted index of 30 BSE stocks",
    whyItMatters: "Tracks broad large-cap Indian equity performance since 1979.",
    limitations: "Concentrated in 30 large companies and excludes mid/small-cap stocks.",
    nextStep: "Compare individual stocks against the Nifty 50 or Sensex benchmark.",
  },
  "Nifty 50": {
    term: "NIFTY 50",
    summary: "NSE's flagship index tracking 50 of the largest and most liquid Indian companies across sectors.",
    formula: "Free-float market-cap weighted index of 50 NSE stocks",
    whyItMatters: "Standard benchmark for Indian equity portfolios and strategy backtests.",
    limitations: "Weighted heavily toward financial services, IT, and energy leaders.",
    nextStep: "Compare your portfolio or strategy return against Nifty 50 buy-and-hold.",
  },
  Dividend: {
    term: "Dividend",
    summary: "Cash distributed by a company to its shareholders out of profits.",
    formula: "Total Cash Distributed ÷ Eligible Shares",
    whyItMatters: "Provides steady cash return alongside potential share price growth.",
    limitations: "Dividends are not guaranteed and can be cut if profits decline.",
    nextStep: "Review Dividend Yield alongside earnings stability.",
  },
  "Book Value": {
    term: "Book Value",
    summary: "Accounting net worth of a company: total assets minus total liabilities.",
    formula: "Total Assets − Total Liabilities",
    whyItMatters: "Baseline balance-sheet measure used to compute P/B ratio.",
    limitations: "Historical accounting cost may differ substantially from current market value.",
    nextStep: "Check P/B ratio and ROE together.",
  },
};

export const GLOSSARY_STRINGS: Record<string, string> = Object.fromEntries(
  Object.entries(GLOSSARY_LIBRARY).map(([k, v]) => [k, v.summary])
);
