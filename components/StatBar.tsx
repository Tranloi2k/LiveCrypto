"use client";

import { useMarket } from "@/lib/binance/market";
import { computeQuotes } from "@/lib/analytics/stats";
import { fmtPrice, fmtPct } from "@/lib/format";
import { AnimatedNumber } from "./AnimatedNumber";
import { CoinIcon } from "./CoinIcon";

export function StatBar({
  symbols,
  selected,
  onSelect,
}: {
  symbols: string[];
  selected: string;
  onSelect: (s: string) => void;
}) {
  const { trades, lastPrice } = useMarket();
  const quotes = computeQuotes(trades, 10);

  return (
    <div className="scroll-thin flex items-stretch gap-2 overflow-x-auto px-6 py-4">
      {symbols.map((s) => {
        const base = s.replace("USDT", "");
        const q = quotes[s];
        const price = q?.last ?? lastPrice[s] ?? null;
        const pct = q?.changePct ?? 0;
        const up = pct >= 0;
        const active = s === selected;
        return (
          <button
            key={s}
            onClick={() => onSelect(s)}
            className={`group flex min-w-35 shrink-0 flex-col gap-1 rounded-xl px-4 py-3 text-left transition-all duration-200 ${
              active
                ? "bg-accent-soft shadow-sm ring-1 ring-accent/20"
                : "bg-panel hover:bg-panel-2 hover:shadow-sm"
            }`}
          >
            <span className="flex items-center gap-2">
              <CoinIcon symbol={s} size={18} />
              <span className="text-[13px] font-medium text-muted">{base}</span>
            </span>
            <AnimatedNumber
              value={price}
              format={fmtPrice}
              className="tabular text-lg font-semibold text-foreground"
            />
            <span
              className={`tabular text-[12px] font-medium ${
                up ? "text-up" : "text-down"
              }`}
            >
              {fmtPct(pct)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
