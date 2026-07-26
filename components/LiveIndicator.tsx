"use client";

import { useMarket } from "@/lib/binance/market";
import { AnimatedNumber } from "./AnimatedNumber";

export function LiveIndicator() {
  const { status, eventsPerMin } = useMarket();
  const live = status === "open";
  return (
    <div className="flex items-center gap-4">
      <span className="flex items-center gap-2 text-[12px] font-medium text-muted">
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            live ? "bg-up" : "bg-down animate-pulse"
          }`}
        />
        {live ? "Live" : status === "reconnecting" ? "Reconnecting" : "Offline"}
      </span>
      <div className="text-right leading-none">
        <AnimatedNumber
          value={eventsPerMin}
          format={(n) => Math.round(n).toLocaleString()}
          className="tabular text-lg font-semibold text-foreground"
        />
        <div className="mt-0.5 text-[10px] text-muted">events / min</div>
      </div>
    </div>
  );
}
