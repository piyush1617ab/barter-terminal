# Barter — Financial Research, Portfolio Intelligence & Quantitative Analytics

**Live Production App:** [https://barter-terminal.vercel.app](https://barter-terminal.vercel.app)

Barter is an independent investment research, portfolio intelligence, and quantitative analytics platform designed for Indian retail investors and quantitative researchers. It combines clean consumer usability with verifiable financial calculations, portfolio concentration diagnostics (Portfolio X-Ray), financial goal planning, and historical strategy backtesting.

> **Disclaimer:** Barter is an independent research and educational platform. It is not a brokerage or SEBI-registered investment adviser. Market quotes are sourced from Yahoo Finance and may be delayed or end-of-day.

---

## Core Capabilities

- **Public Homepage (`/`) & Market Overview (`/home`):** Independent landing experience with live Indian benchmark snapshots (`NIFTY 50`, `SENSEX`, `BANK NIFTY`), daily market briefing, watchlist preview, and market news wire.
- **Market Discovery & Screener (`/explore`):** Curated NSE & NASDAQ equity universe with `All Equities`, `Top Gainers`, `Top Losers`, and `Most Traded` views, sector/exchange filters, sortable metrics, and progressive technical indicator disclosure.
- **Company Research (`/stock/:symbol`):** Interactive multi-timeframe price charts, 52-week range, session OHLCV, live Yahoo `quoteSummary` fundamentals (`Market Cap`, `P/E`, `Forward P/E`, `P/B`, `EPS`, `Dividend Yield`, `ROE`, `Profit Margin`, `Debt/Equity`, `Revenue`), technical indicators, publisher news, and historical data tables. Unavailable metrics display `—` rather than fabricated values.
- **Portfolio Intelligence & X-Ray (`/portfolio`):**
  - Guest **Sample Portfolio** powered by the same live-quote pipeline (`useSamplePortfolio`) as the homepage preview.
  - Sector allocation, single-stock & top-3 concentration, **Herfindahl-Hirschman Index (HHI)** diversification diagnostics, and linear downside stress scenarios (`-10%`, `-20%`, `-35%`).
  - Manual holding entry/editing, **validated CSV import** (200-row cap, numeric validation, formula-injection sanitization), and **CSV report export**.
- **Financial Planning (`/plan`):** Interactive SIP, lump-sum, inflation-adjusted purchasing power, target-corpus **Required Monthly SIP** calculator, and adverse Year-1 (`-18%`) drawdown scenarios with editable numeric inputs and sliders.
- **Barter Learn (`/learn`):** 19 structured educational modules and interactive calculators covering stocks, diversification, valuation, and quantitative finance.
- **Research Lab (`/quant`, `/technicals`, `/advanced`, `/compare`):**
  - **Strategy Backtester (`/quant`):** Event-driven backtesting on up to 5 years of daily bars (`1,235+` sessions) with configurable commission (`0.1%`), slippage (`0.05%`), position sizing, elapsed-year CAGR, Sharpe/Sortino annualization, parameter sweeps, 4-fold walk-forward validation, and Python strategy export.
  - **Portfolio Optimizer (`/advanced`):** Markowitz covariance/correlation matrix and Monte Carlo efficient frontier approximation.
  - **Technical Workbench (`/technicals`) & Comparison (`/compare`):** EMA ribbons, Wilder's RSI(14), MACD, Bollinger Bands, candlestick patterns, and objective side-by-side peer comparison.

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite 5, Tailwind CSS, Radix UI, Recharts, TanStack React Query, React Router
- **Backend / Serverless:** Vercel Serverless Functions (`api/stocks.ts`, `api/feedback.ts`) + Node HTTP middleware (`src/server/yahooStocksMiddleware.ts`)
- **Caching & Scaling:** Bounded in-memory LRU cache (`500` entries), in-flight request deduplication, optional Upstash Redis (`src/server/scaleUtils.ts`), and Vercel Edge CDN `Cache-Control` headers (`s-maxage=60, stale-while-revalidate=300`)
- **Testing & CI:** Vitest, Testing Library, ESLint, `tsc`, GitHub Actions (`.github/workflows/ci.yml`)

---

## System Architecture

```mermaid
flowchart LR
  User["Browser (React + Vite SPA)"] -->|GET /api/stocks| Edge["Vercel Edge CDN + Serverless API"]
  Edge --> Cache["Shared Cache & In-Flight Dedupe (Memory / Upstash Redis)"]
  Cache -->|Chart & Search| YahooChart["Yahoo Finance v8/chart & v1/search"]
  Cache -->|Fundamentals + Crumb| YahooFund["Yahoo Finance v10/quoteSummary"]
  User -->|POST /api/feedback| Feedback["Vercel /api/feedback (Rate-Limited)"]
  User -->|Local Persistence| Storage["Browser localStorage / Optional Supabase"]
```

---

## Financial & Quantitative Methodologies

- **1-Day Return:** Computed against the previous trading session's close (`meta.previousClose` or penultimate valid daily bar), never `meta.chartPreviousClose` on multi-month ranges.
- **Wilder's RSI(14):** Identical smoothed moving average implementation shared across backend quotes (`yahooStocksMiddleware.ts`) and frontend workbench (`technicalAnalysis.ts`).
- **Backtest CAGR & Risk Metrics (`backtester.ts`):**
  - `CAGR` uses actual elapsed calendar years (`elapsedDays / 365.25`) between the first and last bar.
  - `Sharpe` and `Sortino` detect bar frequency (`252` daily vs `52` weekly) and deduct round-trip slippage and commission.
  - Displays sample-size reliability warnings when closed trades `< 10`.
- **Portfolio Concentration (`portfolioXray.ts`):**
  - `HHI = Σ (weight_i)² × 10,000` (`< 1500` Diversified, `1500–2500` Moderately Concentrated, `> 2500` Concentrated).

---

## API Architecture

- `GET /api/stocks?action=quote&symbol=TCS&exchange=NSE` — Single instrument quote + cached `quoteSummary` fundamentals + technicals (`dataStatus: "delayed"`).
- `POST /api/stocks` (`action: "quotes"`) — Batch quotes (up to 30 instruments) for dashboard, screener, and portfolio valuation.
- `GET /api/stocks?action=history&symbol=RELIANCE&exchange=NSE&period=5y` — Daily OHLCV history in exchange-local dates (`Asia/Kolkata` / `America/New_York`).
- `GET /api/stocks?action=search&query=TATA` — Fuzzy ticker search across NSE, BSE, and global markets.
- `GET /api/stocks?action=news&symbol=RELIANCE&exchange=NSE` — Exchange-aware financial news retrieval.
- `POST /api/feedback` — Rate-limited (`10 req/min` per IP) beta feedback endpoint with optional Resend email forwarding.

---

## Security Controls

- **HTTP Security Headers (`vercel.json`):** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security`, and `Content-Security-Policy`.
- **Rate Limiting & Bounds:** Sliding-window per-IP rate limiting (`120 req/min` on `/api/stocks`, `10 req/min` on `/api/feedback`), request size caps (`64 KB` / `16 KB`), `8s` upstream fetch timeouts, and ticker sanitization.
- **CSV Import Safety:** `parseValidatedPortfolioCsv` caps imports at 200 rows / 100 KB, validates positive finite quantities/prices, and strips leading formula-injection characters (`=`, `+`, `-`, `@`) from text cells.
- **Execution Safety:** Public arbitrary Python execution is disabled.

---

## Local Setup & Testing

```bash
# 1. Install dependencies
npm install

# 2. Configure optional environment variables
cp .env.example .env

# 3. Run development server (Vite + local /api/stocks middleware)
npm run dev

# 4. Run typecheck, lint, unit tests, and production build
npx tsc -p tsconfig.app.json --noEmit
npm run lint
npm test
npm run build
```

### Environment Variables (`.env.example`)
- `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` *(optional)* — Cloud auth & persistence (falls back cleanly to browser `localStorage` when unconfigured).
- `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` *(optional, server-only)* — Shared serverless response cache.
- `FEEDBACK_TO_EMAIL` / `RESEND_API_KEY` *(optional, server-only)* — Email forwarding for `/api/feedback`.

---

## Known Limitations & Roadmap

- **Market Data:** Unauthenticated Yahoo Finance feeds are delayed/end-of-day and do not provide full quarterly/annual financial statements, shareholding patterns, or automated corporate-action split adjustments for manual cost-basis entries.
- **Cloud Sync:** Without configured Supabase credentials, user holdings, watchlists, and alerts persist locally per browser.
- **Roadmap:** NSE/BSE corporate-action calendar integration, mutual fund overlap analysis, and authenticated PostgreSQL/Supabase row-level security sync.
