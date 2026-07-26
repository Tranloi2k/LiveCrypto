"use client";

import { usePerf } from "@/lib/metrics/PerfMonitor";

// Compact always-on perf readout for the app header. Real measured numbers.
export function MetricsBadge() {
  const { fps, inpWorst } = usePerf();
  const fpsTone =
    fps >= 55 ? "text-up" : fps >= 30 ? "text-foreground" : "text-down";
  return (
    <div className="flex items-center gap-3 text-xs tabular text-muted">
      <span>
        <span className={fpsTone}>{fps}</span> FPS
      </span>
      <span>
        INP <span className="text-foreground">{inpWorst}</span>ms
      </span>
    </div>
  );
}
