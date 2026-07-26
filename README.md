# Live Ops Board

A real-time crypto trading dashboard — live Binance trade streams, a high-performance Canvas chart engine, and a built-in AI copilot.

![Next.js](https://img.shields.io/badge/Next.js-16-black)
![React](https://img.shields.io/badge/React-19-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38bdf8)

## Features

- **Live trade stream** — Binance WebSocket for 8 USDT pairs (BTC, ETH, SOL, BNB, XRP, DOGE, ADA, AVAX)
- **Custom charts** — Canvas + `requestAnimationFrame`, no third-party chart library; line and candlestick modes
- **Multiple timeframes** — 10 min (live), 1 day, 1 month, 1 year, 5 years (REST klines)
- **Virtualized trade feed** — Smooth scrolling with `@tanstack/react-virtual`, stays at 60fps with thousands of trades in buffer
- **AI Copilot** — Ask questions about the market using a live data snapshot (mock provider included, easy to swap for a real API)
- **Performance page** (`/perf`) — FPS, INP, events/min, heap memory — all measured in the browser
- **Fintech UI** — Light/dark mode, Geist + Archivo typography, minimalist design

## Quick Start

**Requirements:** Node.js 20+

```bash
# Install dependencies
npm install

# Run dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

```bash
npm run build   # Production build
npm run start   # Run production server
npm run lint    # ESLint
```

No API key required — market data comes from Binance public endpoints.

## Project Structure

```
app/
  page.tsx              # Main dashboard
  perf/page.tsx         # Performance telemetry page
  api/copilot/route.ts  # Streaming copilot API
  globals.css           # Theme tokens & Tailwind

components/
  ChartCard.tsx         # Chart container + timeframe controls
  PriceChart.tsx        # Canvas rendering engine
  StatBar.tsx           # Symbol picker + KPI strip
  TradeFeed.tsx         # Live trade tape (virtualized)
  Copilot.tsx           # AI assistant panel
  TopNav.tsx            # Navigation

lib/
  binance/              # WebSocket, klines, trade store
  analytics/            # OHLC aggregation, stats (VWAP, buy ratio…)
  copilot/              # Protocol, tools, mock provider
  metrics/              # PerfMonitor (FPS, INP, heap)
  config.ts             # Symbol list
```

## Architecture

```
Binance WebSocket ──► TradeStore (15k ring buffer) ──► StatBar / TradeFeed
                                                  └──► Live chart (3s candle aggregation)

Binance REST klines ──────────────────────────────► Historical chart

Copilot UI ──POST──► /api/copilot ──► mockProvider (swap for real LLM API)
                         ▲
                   live context snapshot
```

**Chart engine:** `PriceChart` reads candles via a ref each frame, decoupled from React's render cycle — resize and live updates don't re-render the component tree.

**Live 10 min:** The trade stream is aggregated into 3-second candles; empty buckets are filled with carry-forward prices so the chart stays dense.

## Routes

| Route | Description |
|-------|-------------|
| `/` | Dashboard — chart, symbol picker, trade feed, copilot |
| `/perf` | Telemetry — FPS, INP, throughput, per-symbol prices |

## Configuration

**Symbols** — Edit `lib/config.ts`:

```ts
export const SYMBOLS = ["BTCUSDT", "ETHUSDT", ...];
```

**Timeframes** — Edit `lib/binance/klines.ts`:

```ts
export const TIMEFRAMES = [
  { key: "10m", label: "10 Min", kind: "live", windowMs: 600_000, candleMs: 3_000 },
  { key: "1d", label: "1 Day", kind: "klines", interval: "5m", limit: 288 },
  // ...
];
```

## AI Copilot

Uses a mock provider by default (`lib/copilot/mockProvider.ts`). To connect a real LLM:

1. Add an API key to environment variables (e.g. `ANTHROPIC_API_KEY`)
2. Update `app/api/copilot/route.ts` — call the provider's streaming API
3. Map responses to the same `StreamEvent` format — no client changes needed

The API key lives server-side only; the client sends a context snapshot, never the key.

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 16 (App Router) |
| UI | React 19, Tailwind CSS v4 |
| Charts | Custom Canvas (RAF loop) |
| Virtualization | TanStack Virtual |
| Data | Binance WebSocket + REST klines |
| Fonts | Geist Sans/Mono, Archivo |

## Development Notes

- Read `AGENTS.md` before making changes — Next.js 16 has breaking changes from older versions
- Theme: light by default; dark via toggle (`data-theme="dark"` on `<html>`)
- `MetricsBadge` component is defined but not yet wired into the UI

## License

Private project.
