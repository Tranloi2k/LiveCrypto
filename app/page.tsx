"use client";

import { useState } from "react";
import { SYMBOLS } from "@/lib/config";
import { TopNav } from "@/components/TopNav";
import { StatBar } from "@/components/StatBar";
import { ChartCard } from "@/components/ChartCard";
import { TradeFeed } from "@/components/TradeFeed";
import { Copilot } from "@/components/Copilot";

export default function Dashboard() {
  const [symbol, setSymbol] = useState(SYMBOLS[0]);
  const [showCopilot, setShowCopilot] = useState(true);

  return (
    <div className="flex h-screen flex-col bg-background">
      <TopNav
        copilotVisible={showCopilot}
        onToggleCopilot={() => setShowCopilot((v) => !v)}
      />
      <StatBar symbols={SYMBOLS} selected={symbol} onSelect={setSymbol} />

      <main className="grid min-h-0 flex-1 grid-cols-1 gap-6 p-6 lg:grid-cols-[1fr_380px]">
        <div className="flex min-h-0 flex-col">
          <div className="h-[65vh] min-h-[360px]">
            <ChartCard symbol={symbol} />
          </div>
        </div>

        <aside className="flex min-h-0 flex-col gap-6">
          <div className="card min-h-0 flex-1 overflow-hidden">
            <TradeFeed symbol={symbol} />
          </div>
          {showCopilot && (
            <div className="card h-[280px] shrink-0 overflow-hidden">
              <Copilot symbol={symbol} onHide={() => setShowCopilot(false)} />
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}
