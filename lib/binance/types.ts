// A single normalized trade coming off the Binance trade stream.
// Raw Binance payload keys (e/E/s/t/p/q/T/m) are compressed; we map them
// to something readable once, at ingestion, so the rest of the app never
// touches the wire format.
export interface Trade {
  /** Trade id (Binance `t`). Monotonic per symbol. */
  id: number;
  /** Symbol, upper-cased, e.g. "BTCUSDT" (Binance `s`). */
  symbol: string;
  /** Executed price (Binance `p`, parsed to number). */
  price: number;
  /** Executed quantity in base asset (Binance `q`). */
  qty: number;
  /** Trade time in ms since epoch (Binance `T`). */
  time: number;
  /**
   * True when the buyer is the maker — i.e. the aggressor was a SELL.
   * We invert this into `side` for display.
   */
  buyerIsMaker: boolean;
  /** Aggressor side, derived from `buyerIsMaker`. */
  side: "buy" | "sell";
}

/** Raw Binance `@trade` event shape (only the fields we use). */
export interface RawTradeEvent {
  e: "trade";
  s: string;
  t: number;
  p: string;
  q: string;
  T: number;
  m: boolean;
}

/** Envelope Binance uses for combined `/stream?streams=` connections. */
export interface CombinedStreamEnvelope {
  stream: string;
  data: RawTradeEvent;
}

export function normalizeTrade(raw: RawTradeEvent): Trade {
  return {
    id: raw.t,
    symbol: raw.s,
    price: parseFloat(raw.p),
    qty: parseFloat(raw.q),
    time: raw.T,
    buyerIsMaker: raw.m,
    side: raw.m ? "sell" : "buy",
  };
}
