# InvestScope

InvestScope is a Next.js investment research platform for Indian mutual funds. It provides investment calculators and live MFAPI-backed mutual fund research.

## Features

- SIP, lumpsum, target, and NAV calculators
- Interactive charts and synchronized inputs
- MFAPI scheme search and historical NAV data
- Sampled small-, mid-, large-, flexi-cap, and Nifty 50 fund rankings (not exhaustive market rankings)
- Fund detail pages with NAV charts, CAGR, and NAV-based historical simulators
- Conservative, base, and optimistic projection scenarios
- Server-side API routes, validation, caching headers, retry logic, and timeouts

## Architecture

- `app/` - App Router pages and server API routes
- `components/` - Interactive React components
- `lib/calculators.ts` - Reusable investment calculations
- `lib/mfapi.ts` - Market-data provider implementation
- `lib/types.ts` - Shared financial data types

## Setup

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## API routes

- `GET /api/mutual-funds?category=small|mid|large|flexi|nifty`
- `GET /api/mutual-funds/[schemeCode]`
- `GET /api/mutual-funds/[schemeCode]/history`

## Data sources

Mutual fund scheme lists and historical NAV observations come from MFAPI (`https://api.mfapi.in/`). The category ranking evaluates a bounded sample of eligible schemes to limit provider load; it is not an exhaustive market ranking. NAV freshness varies by scheme and is shown on fund pages. AMFI remains a reference source for official verification. Expense ratio and AUM are not shown unless a verified source supplies them.

## Verification

```bash
npm run lint
npx tsc --noEmit
npm run build
npm start
```

## Risk disclaimer

Mutual fund investments are subject to market risks. Historical performance is not a guarantee or reliable predictor of future returns. This application provides educational research and does not provide personalized regulated investment advice.
