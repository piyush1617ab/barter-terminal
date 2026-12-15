# barter. (Trade Sense) — Market Intelligence & Quantitative Research

**Barter** is a production-grade market intelligence, technical analysis, quantitative backtesting, and machine-learning portfolio research platform supporting NSE, BSE, and global equities.

---

## Core Modules

- **Market Overview & Watchlist (`/` & `/watchlist`):** Live benchmark indices (`^NSEI`, `^NSEBANK`, `^GSPC`, `^IXIC`), interactive multi-timeframe charts, NSE sector breadth, and real-time watchlists/alerts.
- **Universal NSE/BSE Search & `Ctrl+K` Command Palette:** Instant local autocomplete merged with live Yahoo Finance search (`quotesCount=20`), direct `.NS`/`.BO` ticker resolution, and 6-digit BSE scrip code support (e.g. `500325`).
- **Technical Workbench & Sector Heatmap (`/technicals`):** EMA (`9/21/50/200`), SMA (`20/50/200`), RSI (`14`), MACD (`12,26,9`), Bollinger Bands (`20,2`), Stochastic, ATR (`14`), pattern detection, and an interactive click-to-filter NSE Sector Heatmap.
- **Quantitative Research Lab (`/quant`):** Event-driven 5Y backtester (`ma-cross`, `rsi-reversion`, `bb-breakout`, `momentum`) computing CAGR, Sharpe, Sortino, Max Drawdown, Win Rate, Profit Factor, **Strategy Parameter Sweep**, and **4-Fold Rolling Walk-Forward Out-of-Sample Validation**, with low-sample statistical warnings.
- **Portfolio Optimization & ML Research (`/advanced`):** Markowitz Mean-Variance Efficient Frontier (400+ Monte Carlo portfolios), Max-Sharpe & Min-Volatility allocations, and live 5-day **Universal TGT (GCN + 2-Layer GRU + Transformer)** forecasts backed by `ml_backend/app.py` (with calibrated client fallback).
- **Context-Aware Barter AI Copilot (`Copilot` Drawer & `/chatbot`):** Server-side **Gemini (`gemini-3.5-flash-lite`)** function-calling agent executing real backend tools (`get_stock_quote`, `get_technical_indicators`, `compare_stocks`, `get_market_news`, `run_backtest`).
- **Financial News Wire (`/news`):** Live Yahoo Finance headlines clearly separated from on-demand AI context analysis.

---

## Architecture & Scalability

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack Query, Recharts.
- **Serverless API (`/api/stocks`, `/api/chat`):** Vercel Serverless Functions (`api/stocks.ts`, `api/chat.ts`) + local Vite middleware (`src/server/`) with:
  - `GET /api/stocks` Edge CDN caching (`Cache-Control: public, s-maxage=60, stale-while-revalidate=300`)
  - In-flight request deduplication & bounded LRU cache (`500` entries) with stale fallback
  - Optional shared **Upstash Redis** (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`)
  - Per-IP sliding-window rate limiting (`15 req/min`, `429 Retry-After`) & conversation window capping
- **PyTorch TGT Backend (`ml_backend/`):** Optional FastAPI inference server (`uvicorn ml_backend.app:app --port 8001`).

---

## Local Development & Verification

```bash
npm install
npm run dev       # http://localhost:8080 (includes /api/stocks & /api/chat)
npm run lint      # ESLint (0 errors)
npm test          # Vitest quant, backtest, search, and rate-limit unit tests
npm run build     # Production Vite bundle
```

Add `GEMINI_API_KEY="..."` to `.env` (gitignored) to enable live Gemini tool-calling in Barter AI.
