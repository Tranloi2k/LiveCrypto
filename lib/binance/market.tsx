"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import { ResilientSocket } from "./ResilientSocket";
import { TradeStore, StoreState } from "./TradeStore";
import {
  CombinedStreamEnvelope,
  RawTradeEvent,
  normalizeTrade,
} from "./types";

const BINANCE_WS = "wss://stream.binance.com:9443/stream";

const MarketContext = createContext<TradeStore | null>(null);

function buildUrl(symbols: string[]) {
  const streams = symbols.map((s) => `${s.toLowerCase()}@trade`).join("/");
  return `${BINANCE_WS}?streams=${streams}`;
}

function isTradeEnvelope(msg: unknown): msg is CombinedStreamEnvelope {
  return (
    typeof msg === "object" &&
    msg !== null &&
    "data" in msg &&
    (msg as { data?: { e?: string } }).data?.e === "trade"
  );
}

export function MarketProvider({
  symbols,
  children,
}: {
  symbols: string[];
  children: React.ReactNode;
}) {
  const store = useMemo(() => new TradeStore(), []);
  // Keep the latest symbols without re-subscribing the socket on every render.
  const url = useMemo(() => buildUrl(symbols), [symbols]);
  const socketRef = useRef<ResilientSocket | null>(null);

  useEffect(() => {
    const socket = new ResilientSocket({
      url,
      onStatus: (status) => store.setStatus(status),
      onMessage: (msg) => {
        if (isTradeEnvelope(msg)) {
          store.push(normalizeTrade(msg.data as RawTradeEvent));
        }
      },
    });
    socketRef.current = socket;
    socket.connect();
    return () => socket.close();
  }, [url, store]);

  return (
    <MarketContext.Provider value={store}>{children}</MarketContext.Provider>
  );
}

/** Subscribe to the batched market snapshot (one update per animation frame). */
export function useMarket(): StoreState {
  const store = useContext(MarketContext);
  if (!store) {
    throw new Error("useMarket must be used within <MarketProvider>");
  }
  return useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
}
