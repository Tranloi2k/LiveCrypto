import { Trade } from "./types";
import { SocketStatus } from "./ResilientSocket";

// The hot path. Binance can push thousands of trades/minute; calling
// React setState per message would melt the main thread. Instead:
//
//   push()  -> append to a pending buffer, mark dirty (O(1), no notify)
//   flush() -> once per animation frame: splice into a capped ring,
//              rebuild ONE new snapshot reference, notify subscribers
//
// Components read via useSyncExternalStore(subscribe, getSnapshot), so a
// whole frame's worth of trades collapses into a single render.

const MAX_TRADES = 15000; // ring-buffer cap kept in memory (~10 min across symbols)
const EVENTS_WINDOW_MS = 60_000; // rolling window for "events/min"

export interface StoreState {
  trades: Trade[]; // oldest first, newest last, capped to MAX_TRADES
  lastPrice: Record<string, number>;
  status: SocketStatus;
  /** Trades ingested in the last 60s == events/min. */
  eventsPerMin: number;
  /** Total trades seen since load (monotonic). */
  totalSeen: number;
}

export class TradeStore {
  private pending: Trade[] = [];
  private ring: Trade[] = [];
  private lastPrice: Record<string, number> = {};
  private arrivals: number[] = []; // arrival timestamps within the window
  private totalSeen = 0;
  private status: SocketStatus = "idle";

  private snapshot: StoreState = {
    trades: [],
    lastPrice: {},
    status: "idle",
    eventsPerMin: 0,
    totalSeen: 0,
  };

  private listeners = new Set<() => void>();
  private rafId: number | null = null;
  private safetyId: ReturnType<typeof setTimeout> | null = null;
  private scheduled = false;
  private dirty = false;

  // ---- ingestion -------------------------------------------------------

  push(trade: Trade) {
    this.pending.push(trade);
    this.lastPrice[trade.symbol] = trade.price;
    this.arrivals.push(trade.time);
    this.totalSeen += 1;
    this.markDirty();
  }

  setStatus(status: SocketStatus) {
    this.status = status;
    this.markDirty();
  }

  private markDirty() {
    this.dirty = true;
    if (this.scheduled) return;
    this.scheduled = true;

    const run = () => this.flush();
    if (typeof requestAnimationFrame === "function") {
      // rAF coalesces to one flush per painted frame when visible; the
      // timeout is a safety net so a throttled/backgrounded tab (where rAF
      // barely fires) still flushes ~every 250ms and keeps buffers trimmed.
      this.rafId = requestAnimationFrame(run);
      this.safetyId = setTimeout(run, 250);
    } else {
      this.safetyId = setTimeout(run, 0);
    }
  }

  private clearScheduled() {
    if (this.rafId != null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.safetyId != null) {
      clearTimeout(this.safetyId);
      this.safetyId = null;
    }
    this.scheduled = false;
  }

  private flush() {
    if (!this.scheduled) return; // already flushed by the other scheduler
    this.clearScheduled();
    if (!this.dirty) return;
    this.dirty = false;

    if (this.pending.length) {
      // Concatenate this frame's trades and trim to the ring cap in one pass.
      this.ring = this.ring.concat(this.pending);
      if (this.ring.length > MAX_TRADES) {
        this.ring = this.ring.slice(this.ring.length - MAX_TRADES);
      }
      this.pending = [];
    }

    // Trim the rolling events window.
    const cutoff = Date.now() - EVENTS_WINDOW_MS;
    if (this.arrivals.length) {
      let i = 0;
      while (i < this.arrivals.length && this.arrivals[i] < cutoff) i++;
      if (i > 0) this.arrivals = this.arrivals.slice(i);
    }

    // Build exactly one new immutable snapshot per frame.
    this.snapshot = {
      trades: this.ring,
      lastPrice: { ...this.lastPrice },
      status: this.status,
      eventsPerMin: this.arrivals.length,
      totalSeen: this.totalSeen,
    };

    for (const l of this.listeners) l();
  }

  // ---- external store contract ----------------------------------------

  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };

  getSnapshot = (): StoreState => this.snapshot;
}
