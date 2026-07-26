import { Trade } from "../binance/types";

export interface Candle {
  /** Bucket start time (ms), aligned to candleMs. */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

/**
 * Aggregate raw trades into OHLC candles by bucketing on `candleMs`.
 * Trades arrive in time order, so buckets are built in a single pass:
 * open = first trade in the bucket, close = last, high/low the extremes.
 */
export interface CandleSummary {
  last: number;
  high: number;
  low: number;
  changePct: number;
}

/** Header stats (last / high / low / % change) for a candle series. */
export function candleSummary(cs: Candle[]): CandleSummary | null {
  if (!cs.length) return null;
  let high = -Infinity;
  let low = Infinity;
  for (const c of cs) {
    if (c.high > high) high = c.high;
    if (c.low < low) low = c.low;
  }
  const open = cs[0].open;
  const last = cs[cs.length - 1].close;
  return { last, high, low, changePct: open ? ((last - open) / open) * 100 : 0 };
}

export function aggregateCandles(
  trades: Trade[],
  symbol: string,
  sinceMs: number,
  candleMs: number,
): Candle[] {
  const out: Candle[] = [];
  let cur: Candle | null = null;
  let curBucket = -1;

  for (let i = 0; i < trades.length; i++) {
    const t = trades[i];
    if (t.symbol !== symbol || t.time < sinceMs) continue;
    const bucket = Math.floor(t.time / candleMs) * candleMs;
    if (bucket !== curBucket) {
      if (cur) out.push(cur);
      cur = { time: bucket, open: t.price, high: t.price, low: t.price, close: t.price };
      curBucket = bucket;
    } else if (cur) {
      cur.close = t.price;
      if (t.price > cur.high) cur.high = t.price;
      if (t.price < cur.low) cur.low = t.price;
    }
  }
  if (cur) out.push(cur);
  return out;
}

/**
 * Fill empty time buckets so live charts stay dense across the full window.
 * Buckets without trades carry forward the previous close as a flat candle.
 */
export function fillCandleSeries(
  candles: Candle[],
  sinceMs: number,
  untilMs: number,
  candleMs: number,
): Candle[] {
  if (!candles.length) return candles;

  const byTime = new Map<number, Candle>();
  for (const c of candles) byTime.set(c.time, c);

  const start = Math.floor(sinceMs / candleMs) * candleMs;
  const end = Math.floor(untilMs / candleMs) * candleMs;
  const out: Candle[] = [];
  let lastClose = candles[0].open;

  for (let t = start; t <= end; t += candleMs) {
    const hit = byTime.get(t);
    if (hit) {
      out.push(hit);
      lastClose = hit.close;
    } else if (t >= candles[0].time) {
      out.push({
        time: t,
        open: lastClose,
        high: lastClose,
        low: lastClose,
        close: lastClose,
      });
    }
  }
  return out.length ? out : candles;
}
