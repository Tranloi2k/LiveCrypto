"use client";

import { TopNav } from "@/components/TopNav";
import { ConnectionBadge } from "@/components/ConnectionBadge";
import { useMarket } from "@/lib/binance/market";
import { usePerf } from "@/lib/metrics/PerfMonitor";
import { fmtPrice } from "@/lib/format";
import { SYMBOLS } from "@/lib/config";

function Tile({
  label,
  value,
  unit,
  sub,
  tone = "default",
}: {
  label: string;
  value: string;
  unit?: string;
  sub?: string;
  tone?: "default" | "up" | "down";
}) {
  const color =
    tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-foreground";
  return (
    <div className="card p-5">
      <div className="text-[12px] font-medium text-muted">{label}</div>
      <div className={`mt-2 tabular text-3xl font-semibold tracking-tight ${color}`}>
        {value}
        {unit && <span className="ml-1 text-base font-normal text-muted">{unit}</span>}
      </div>
      {sub && <div className="mt-1.5 text-[12px] text-muted">{sub}</div>}
    </div>
  );
}

export default function PerfPage() {
  const perf = usePerf();
  const market = useMarket();

  return (
    <div className="flex min-h-screen flex-col">
      <TopNav />
      <main className="mx-auto w-full max-w-5xl flex-1 p-6">
        <div className="mb-6">
          <h1 className="text-xl font-semibold">Performance metrics — live</h1>
          <p className="mt-1 text-sm text-muted">
            Public page. Every number below is measured for real in your
            browser while the app processes the live Binance trade stream — not
            pre-baked values.
          </p>
        </div>

        <div className="mb-4 flex items-center gap-3">
          <ConnectionBadge status={market.status} />
          <span className="text-xs text-muted">
            {SYMBOLS.map((s) => s.replace("USDT", "")).join(" · ")} @trade
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <Tile
            label="Render FPS"
            value={String(perf.fps)}
            sub="requestAnimationFrame loop"
            tone={perf.fps >= 55 ? "up" : perf.fps >= 30 ? "default" : "down"}
          />
          <Tile
            label="INP (worst)"
            value={String(perf.inpWorst)}
            unit="ms"
            sub={`Last interaction: ${perf.inpLast}ms`}
            tone={
              perf.inpWorst === 0
                ? "default"
                : perf.inpWorst <= 200
                  ? "up"
                  : perf.inpWorst <= 500
                    ? "default"
                    : "down"
            }
          />
          <Tile
            label="Events / min"
            value={market.eventsPerMin.toLocaleString()}
            sub="Trades received in the last 60s"
          />
          <Tile
            label="Total events processed"
            value={market.totalSeen.toLocaleString()}
            sub="Since page load"
          />
          <Tile
            label="JS heap memory"
            value={perf.heapMB === null ? "N/A" : String(perf.heapMB)}
            unit={perf.heapMB === null ? undefined : "MB"}
            sub={perf.heapMB === null ? "Not supported by this browser" : "usedJSHeapSize"}
          />
          <Tile
            label="Trades in buffer"
            value={market.trades.length.toLocaleString()}
            sub="Ring buffer (max 15,000)"
          />
        </div>

        <h2 className="mt-8 mb-3 text-sm font-semibold text-muted">
          Latest price by symbol
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {SYMBOLS.map((s) => (
            <div
              key={s}
              className="card-flat flex items-center justify-between px-5 py-4"
            >
              <span className="text-sm text-muted">{s.replace("USDT", "")}</span>
              <span className="tabular text-lg">
                {market.lastPrice[s] ? fmtPrice(market.lastPrice[s]) : "—"}
              </span>
            </div>
          ))}
        </div>

        <p className="mt-8 text-xs text-muted">
          Methodology: FPS counts frames per second via rAF; INP comes from
          PerformanceObserver (entry type &quot;event&quot;, 16ms threshold);
          events/min is the number of trades received in a rolling 60-second
          window.
        </p>
      </main>
    </div>
  );
}
