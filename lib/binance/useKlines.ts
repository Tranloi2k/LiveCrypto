"use client";

import { useEffect, useState } from "react";
import { Candle } from "../analytics/candles";
import { fetchKlines, TimeframeSpec } from "./klines";

interface KlinesState {
  candles: Candle[];
  loading: boolean;
  error: string | null;
}

// Fetch historical candles for a symbol/timeframe, refetching on change and
// on a light interval so the newest candle stays reasonably fresh.
export function useKlines(
  symbol: string,
  tf: TimeframeSpec,
  refreshMs = 20_000,
): KlinesState {
  const [state, setState] = useState<KlinesState>({
    candles: [],
    loading: true,
    error: null,
  });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const load = (initial: boolean) => {
      if (initial) setState((s) => ({ ...s, loading: true, error: null }));
      fetchKlines(symbol, tf, controller.signal)
        .then((candles) => {
          if (active) setState({ candles, loading: false, error: null });
        })
        .catch((err: Error) => {
          if (active && err.name !== "AbortError") {
            setState((s) => ({ ...s, loading: false, error: err.message }));
          }
        });
    };

    load(true);
    const id = setInterval(() => load(false), refreshMs);
    return () => {
      active = false;
      controller.abort();
      clearInterval(id);
    };
  }, [symbol, tf, refreshMs]);

  return state;
}
