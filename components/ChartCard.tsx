"use client";

import { useEffect, useMemo, useState } from "react";
import { PriceChart, ChartType } from "./PriceChart";
import { ChartSkeleton } from "./ChartSkeleton";
import { AnimatedNumber } from "./AnimatedNumber";
import { useKlines } from "@/lib/binance/useKlines";
import { TIMEFRAMES, TimeframeSpec } from "@/lib/binance/klines";
import { useMarket } from "@/lib/binance/market";
import {
  aggregateCandles,
  candleSummary,
  fillCandleSeries,
  CandleSummary,
} from "@/lib/analytics/candles";
import { fmtPrice, fmtPct } from "@/lib/format";

function LineIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M1 11L5 6L8 9L15 2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CandleIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
      <g stroke="currentColor" strokeWidth="1.3">
        <line x1="5" y1="2" x2="5" y2="14" />
        <line x1="11" y1="1" x2="11" y2="13" />
      </g>
      <rect x="3" y="5" width="4" height="6" rx="0.5" fill="currentColor" />
      <rect x="9" y="3" width="4" height="5" rx="0.5" fill="currentColor" />
    </svg>
  );
}

interface ChildProps {
  symbol: string;
  tf: TimeframeSpec;
  type: ChartType;
  onSummary: (s: CandleSummary | null) => void;
  onMeta?: (m: { loading: boolean; error: string | null }) => void;
}

function KlinesChart({ symbol, tf, type, onSummary, onMeta }: ChildProps) {
  const { candles, loading, error } = useKlines(symbol, tf);
  useEffect(() => onMeta?.({ loading, error }), [loading, error, onMeta]);
  useEffect(() => onSummary(candleSummary(candles)), [candles, onSummary]);
  if (loading && candles.length < 2) return <ChartSkeleton />;
  return <PriceChart candles={candles} type={type} />;
}

function LiveChart({ symbol, tf, type, onSummary }: ChildProps) {
  const { trades } = useMarket();
  const candles = useMemo(() => {
    const candleMs = tf.candleMs ?? 15_000;
    const windowMs = tf.windowMs ?? 600_000;
    // Snap to bucket boundaries so the series doesn't shift on every trade tick.
    const until = Math.floor(Date.now() / candleMs) * candleMs;
    const since = until - windowMs;
    const raw = aggregateCandles(trades, symbol, since, candleMs);
    return fillCandleSeries(raw, since, until, candleMs);
  }, [trades, symbol, tf]);
  useEffect(() => onSummary(candleSummary(candles)), [candles, onSummary]);
  if (candles.length < 2) return <ChartSkeleton />;
  return <PriceChart candles={candles} type={type} />;
}

export function ChartCard({ symbol }: { symbol: string }) {
  const [tfKey, setTfKey] = useState("1d");
  const [type, setType] = useState<ChartType>("line");
  const [summary, setSummary] = useState<CandleSummary | null>(null);
  const [meta, setMeta] = useState<{ loading: boolean; error: string | null }>({
    loading: false,
    error: null,
  });
  const tf = TIMEFRAMES.find((t) => t.key === tfKey) ?? TIMEFRAMES[0];
  const base = symbol.replace("USDT", "");
  const up = (summary?.changePct ?? 0) >= 0;

  return (
    <section className="card flex h-full min-h-0 flex-col p-6">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-6">
        <div className="space-y-1">
          <div className="text-[13px] font-medium text-muted">
            {base}
            <span className="mx-1.5 text-muted-2">·</span>
            {tf.label}
            {tf.kind === "klines" && meta.loading && (
              <span className="ml-2 text-accent">Loading</span>
            )}
            {tf.kind === "klines" && meta.error && (
              <span className="ml-2 text-down">Error</span>
            )}
          </div>
          <div className="flex items-baseline gap-3">
            <AnimatedNumber
              value={summary?.last ?? null}
              format={fmtPrice}
              className="tabular text-4xl font-semibold tracking-tight text-foreground"
            />
            <span
              className={`tabular rounded-md px-2 py-0.5 text-sm font-medium ${
                up
                  ? "bg-up/10 text-up"
                  : "bg-down/10 text-down"
              }`}
            >
              {fmtPct(summary?.changePct ?? 0)}
            </span>
          </div>
          <div className="flex gap-4 pt-1 text-[12px] text-muted">
            <span>
              High{" "}
              <span className="tabular font-medium text-foreground">
                {fmtPrice(summary?.high ?? null)}
              </span>
            </span>
            <span>
              Low{" "}
              <span className="tabular font-medium text-foreground">
                {fmtPrice(summary?.low ?? null)}
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-3">
          <div className="segmented">
            {TIMEFRAMES.map((t) => (
              <button
                key={t.key}
                onClick={() => setTfKey(t.key)}
                data-active={t.key === tfKey}
                className="segmented-btn"
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="segmented">
            <button
              onClick={() => setType("line")}
              aria-label="Line chart"
              data-active={type === "line"}
              className="segmented-btn px-2.5 py-1.5"
            >
              <LineIcon />
            </button>
            <button
              onClick={() => setType("candle")}
              aria-label="Candlestick chart"
              data-active={type === "candle"}
              className="segmented-btn px-2.5 py-1.5"
            >
              <CandleIcon />
            </button>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        {tf.kind === "live" ? (
          <LiveChart
            symbol={symbol}
            tf={tf}
            type={type}
            onSummary={setSummary}
          />
        ) : (
          <KlinesChart
            symbol={symbol}
            tf={tf}
            type={type}
            onSummary={setSummary}
            onMeta={setMeta}
          />
        )}
      </div>
    </section>
  );
}
