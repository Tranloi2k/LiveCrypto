import { Trade } from "../binance/types";

export interface Quote {
  last: number | null;
  changePct: number;
}

/**
 * One-pass per-symbol last price + % change over a window, for the symbol
 * strip. A single scan handles all symbols so 8 cards don't cost 8 passes.
 */
export function computeQuotes(
  trades: Trade[],
  windowMinutes: number,
): Record<string, Quote> {
  const cutoff = Date.now() - windowMinutes * 60_000;
  const opens: Record<string, number> = {};
  const lasts: Record<string, number> = {};
  for (let i = 0; i < trades.length; i++) {
    const t = trades[i];
    if (t.time < cutoff) continue;
    if (opens[t.symbol] === undefined) opens[t.symbol] = t.price;
    lasts[t.symbol] = t.price;
  }
  const out: Record<string, Quote> = {};
  for (const sym in lasts) {
    const open = opens[sym];
    const last = lasts[sym];
    out[sym] = {
      last,
      changePct: open ? ((last - open) / open) * 100 : 0,
    };
  }
  return out;
}

export interface MarketStats {
  symbol: string;
  windowMinutes: number;
  samples: number;
  last: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  changeAbs: number;
  changePct: number;
  buyVolume: number;
  sellVolume: number;
  /** Share of aggressive-buy volume, 0..1. */
  buyRatio: number;
  vwap: number | null;
}

/**
 * Derive summary stats for one symbol over the last `windowMinutes`.
 * Shared by the header UI and the copilot tool layer so a human and the
 * AI are always looking at the exact same numbers.
 */
export function computeStats(
  trades: Trade[],
  symbol: string,
  windowMinutes: number,
): MarketStats {
  const cutoff = Date.now() - windowMinutes * 60_000;
  let open: number | null = null;
  let last: number | null = null;
  let high = -Infinity;
  let low = Infinity;
  let buyVolume = 0;
  let sellVolume = 0;
  let pxQty = 0;
  let qtyTotal = 0;
  let samples = 0;

  for (let i = 0; i < trades.length; i++) {
    const t = trades[i];
    if (t.symbol !== symbol || t.time < cutoff) continue;
    if (open === null) open = t.price;
    last = t.price;
    if (t.price > high) high = t.price;
    if (t.price < low) low = t.price;
    if (t.side === "buy") buyVolume += t.qty;
    else sellVolume += t.qty;
    pxQty += t.price * t.qty;
    qtyTotal += t.qty;
    samples += 1;
  }

  const changeAbs = open !== null && last !== null ? last - open : 0;
  const changePct = open ? (changeAbs / open) * 100 : 0;
  const totalVol = buyVolume + sellVolume;

  return {
    symbol,
    windowMinutes,
    samples,
    last,
    open,
    high: high === -Infinity ? null : high,
    low: low === Infinity ? null : low,
    changeAbs,
    changePct,
    buyVolume,
    sellVolume,
    buyRatio: totalVol ? buyVolume / totalVol : 0,
    vwap: qtyTotal ? pxQty / qtyTotal : null,
  };
}
