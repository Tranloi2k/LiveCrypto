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
          <h1 className="text-xl font-semibold">Số đo hiệu năng — trực tiếp</h1>
          <p className="mt-1 text-sm text-muted">
            Trang công khai. Mọi con số dưới đây được đo thật trên trình duyệt
            của bạn khi ứng dụng đang xử lý luồng trade thật từ Binance — không
            phải giá trị dựng sẵn.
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
            label="FPS render"
            value={String(perf.fps)}
            sub="Vòng lặp requestAnimationFrame"
            tone={perf.fps >= 55 ? "up" : perf.fps >= 30 ? "default" : "down"}
          />
          <Tile
            label="INP (tệ nhất)"
            value={String(perf.inpWorst)}
            unit="ms"
            sub={`Tương tác gần nhất: ${perf.inpLast}ms`}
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
            label="Sự kiện / phút"
            value={market.eventsPerMin.toLocaleString()}
            sub="Trade nhận trong 60s qua"
          />
          <Tile
            label="Tổng sự kiện đã xử lý"
            value={market.totalSeen.toLocaleString()}
            sub="Từ khi tải trang"
          />
          <Tile
            label="Bộ nhớ JS heap"
            value={perf.heapMB === null ? "N/A" : String(perf.heapMB)}
            unit={perf.heapMB === null ? undefined : "MB"}
            sub={perf.heapMB === null ? "Trình duyệt không hỗ trợ" : "usedJSHeapSize"}
          />
          <Tile
            label="Trade trong buffer"
            value={market.trades.length.toLocaleString()}
            sub="Ring buffer (tối đa 15.000)"
          />
        </div>

        <h2 className="mt-8 mb-3 text-sm font-semibold text-muted">
          Giá gần nhất theo symbol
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
          Phương pháp đo: FPS đếm khung hình mỗi giây qua rAF; INP lấy từ
          PerformanceObserver (loại &quot;event&quot;, ngưỡng 16ms); sự kiện/phút
          là số trade nhận được trong cửa sổ trượt 60 giây.
        </p>
      </main>
    </div>
  );
}
