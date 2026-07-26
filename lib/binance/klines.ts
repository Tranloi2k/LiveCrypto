import { Candle } from "../analytics/candles";

// Historical OHLC candles from Binance's public data REST mirror.
// The live trade WebSocket only yields the last few minutes, so anything
// longer (a day / month / year / 5 years) comes from klines instead. The
// short "10 min" range is aggregated live from the trade stream instead
// (kind: "live"), since Binance has no sub-minute kline.

const KLINES_HOST = "https://data-api.binance.vision/api/v3/klines";

export interface TimeframeSpec {
  key: string;
  label: string;
  kind: "live" | "klines";
  /** klines: Binance interval + how many candles to request. */
  interval?: string;
  limit?: number;
  /** live: look-back window and candle bucket size, in ms. */
  windowMs?: number;
  candleMs?: number;
}

export const TIMEFRAMES: TimeframeSpec[] = [
  { key: "10m", label: "10 Min", kind: "live", windowMs: 10 * 60_000, candleMs: 3_000 },
  { key: "1d", label: "1 Day", kind: "klines", interval: "5m", limit: 288 },
  { key: "1M", label: "1 Month", kind: "klines", interval: "4h", limit: 180 },
  { key: "1y", label: "1 Year", kind: "klines", interval: "1d", limit: 365 },
  { key: "5y", label: "5 Years", kind: "klines", interval: "1w", limit: 260 },
];

// Binance kline tuple: [openTime, open, high, low, close, volume, closeTime, …]
type RawKline = [number, string, string, string, string, ...unknown[]];

export async function fetchKlines(
  symbol: string,
  tf: TimeframeSpec,
  signal?: AbortSignal,
): Promise<Candle[]> {
  const url = `${KLINES_HOST}?symbol=${symbol}&interval=${tf.interval}&limit=${tf.limit}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Binance klines HTTP ${res.status}`);
  const raw = (await res.json()) as RawKline[];
  return raw.map((k) => ({
    time: k[0],
    open: parseFloat(k[1]),
    high: parseFloat(k[2]),
    low: parseFloat(k[3]),
    close: parseFloat(k[4]),
  }));
}
