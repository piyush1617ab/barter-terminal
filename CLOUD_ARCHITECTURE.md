# Barter — Cloud Hosting & Independent Operation Architecture

Barter runs 100% in the cloud with zero reliance on `localhost`, local Python servers, local databases, or manually running terminals.

## 1. Architecture Overview

```
GitHub Repository (piyush1617ab/stock-sensei-ai-05)
   ├── .github/workflows/ci.yml      ──▶ Typecheck, ESLint, Vitest, Vite build on push/PR
   ├── .github/workflows/uptime.yml  ──▶ Scheduled 6-hourly live endpoint & data checks
   └── Vercel (barter-terminal.vercel.app)
          ├── Static Frontend (React + Vite SPA, CDN cached)
          ├── /api/stocks   (Serverless proxy: quotes, history, fundamentals, news, search)
          │      ├── Yahoo Finance (v8 chart, v10 quoteSummary, v7 quote, v1 search)
          │      ├── Screener.in (NSE/BSE market capitalization fallback)
          │      ├── Google News India RSS (verified company news fallback)
          │      └── Optional Upstash Redis shared cache + in-memory LRU cache
          └── /api/feedback (Serverless beta feedback email forwarder via Resend / FormSubmit)

Supabase Cloud (PostgreSQL + GoTrue Auth)
   ├── User authentication (Email/Password, Password Recovery)
   └── Persistent user watchlists, portfolio holdings, and price alerts (RLS-protected)
```

## 2. Independent Cloud Operation

- **No local dependencies:** All quantitative calculations (RSI, SMA/EMA, MACD, Bollinger Bands, ATR, backtesting, Portfolio X-Ray, Markowitz Efficient Frontier, SIP/Goal calculators) execute deterministically in the browser or Vercel serverless functions.
- **Remote Python execution disabled:** The Python Strategy Reference tab provides a read-only local Jupyter template; no remote Python execution endpoint is exposed.
- **Persistent cloud storage:** `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are configured in Vercel Production Environment Variables (`barter-terminal`).

## 3. Reliability, Caching & Rate Limiting

- **Caching:**
  - Quotes: `60s` server cache + `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`
  - History: `180s` server cache
  - Fundamentals: `900s` server cache (`20s` short negative-cache on transient `null` misses)
  - News: `300s` server cache (`news:v3:`)
- **Rate Limiting & Payload Guards:**
  - `/api/stocks`: `120 requests/min` per client IP (`429 Retry-After`), `64 KB` request body limit
  - `/api/feedback`: `10 requests/min` per client IP, `16 KB` request body limit
- **Timeouts & Retries:**
  - Upstream HTTP fetches use explicit `AbortSignal.timeout` (`4s–8s`) with a `350ms` retry on transient 5xx/network failures and graceful stale-cache fallback.
- **Uptime Monitoring:**
  - `.github/workflows/uptime.yml` probes `/`, `/api/stocks?action=quote&symbol=RELIANCE&exchange=NSE`, and `/api/stocks?action=news&symbol=RELIANCE&exchange=NSE` every 6 hours and notifies the repository owner on failure.

## 4. Cost & Free-Tier Usage Limits ($0/month)

| Service | Tier | Free Limits | Expected Maintenance |
|---|---|---|---|
| **Vercel** | Hobby | 100 GB bandwidth/mo, serverless functions | Automatic via `vercel --prod` or Git integration |
| **Supabase** | Free | 500 MB Postgres, 50k MAUs (pauses after 7 days of zero DB activity) | Periodic auth/DB check if idle > 7 days |
| **GitHub Actions** | Free (Public Repo) | Unlimited minutes for public repos | Alerts emailed automatically if CI or uptime fails |
| **Market Data & News** | Public endpoints | Subject to upstream rate limits; mitigated by edge/memory caching | Monitor `uptime.yml` for upstream schema changes |

## 5. GitHub ↔ Vercel Auto-Deploy Note

To enable automatic Git-push deployments from `piyush1617ab/stock-sensei-ai-05` in Vercel:
1. Open Vercel Dashboard → `barter-terminal` → **Settings → Git**.
2. Authorize the GitHub account that owns `piyush1617ab/stock-sensei-ai-05` and connect `main` as the Production Branch (Preview Deployments enabled for all other branches/PRs).
