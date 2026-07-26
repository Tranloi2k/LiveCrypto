"use client";

import { useMemo, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useMarket } from "@/lib/binance/market";
import { fmtPrice, fmtQty, fmtTime } from "@/lib/format";

const ROW = 32;

export function TradeFeed({ symbol }: { symbol: string }) {
  const { trades } = useMarket();
  const parentRef = useRef<HTMLDivElement>(null);

  const rows = useMemo(() => {
    const out = [];
    for (let i = trades.length - 1; i >= 0; i--) {
      if (trades[i].symbol === symbol) out.push(trades[i]);
      if (out.length >= 1500) break;
    }
    return out;
  }, [trades, symbol]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW,
    overscan: 12,
    getItemKey: (i) => rows[i].id,
  });

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 py-4">
        <h2 className="text-[13px] font-medium text-foreground">Live trades</h2>
        <span className="text-[11px] text-muted">{symbol.replace("USDT", "")}</span>
      </div>

      <div className="grid grid-cols-[1fr_1fr_1fr] px-5 pb-2 text-[11px] font-medium text-muted">
        <span>Price</span>
        <span className="text-right">Size</span>
        <span className="text-right">Time</span>
      </div>

      <div
        ref={parentRef}
        className="scroll-thin relative flex-1 overflow-auto px-2"
      >
        <div
          style={{ height: virtualizer.getTotalSize(), position: "relative" }}
        >
          {virtualizer.getVirtualItems().map((v) => {
            const t = rows[v.index];
            const buy = t.side === "buy";
            return (
              <div
                key={v.key}
                className="absolute left-0 grid w-full grid-cols-[1fr_1fr_1fr] items-center rounded-lg px-3 text-[13px] tabular transition-colors hover:bg-panel-2"
                style={{
                  height: ROW,
                  transform: `translateY(${v.start}px)`,
                }}
              >
                <span className={`font-medium ${buy ? "text-up" : "text-down"}`}>
                  {fmtPrice(t.price)}
                </span>
                <span className="text-right text-foreground/70">
                  {fmtQty(t.qty)}
                </span>
                <span className="text-right text-muted">{fmtTime(t.time)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
