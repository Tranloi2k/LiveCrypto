"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import { useMarket } from "@/lib/binance/market";
import { computeStats } from "@/lib/analytics/stats";
import { useCopilot, ToolTrace } from "@/lib/copilot/useCopilot";
import { CopilotContext } from "@/lib/copilot/protocol";

const SUGGESTIONS = [
  "How volatile has BTC been in the last 10 min?",
  "Is buy or sell pressure stronger right now?",
  "Summarize the price over the last minute",
];

function ToolChip({ tool }: { tool: ToolTrace }) {
  return (
    <div className="mt-1 rounded-md border border-border bg-panel-2 px-2 py-1 text-[11px] text-muted">
      <span className="text-accent">⚙ {tool.name}</span>
      <span className="tabular"> ({JSON.stringify(tool.args)})</span>
      {tool.result !== undefined && (
        <span className="text-up"> ✓ data fetched</span>
      )}
    </div>
  );
}

export function Copilot({
  symbol,
  onHide,
}: {
  symbol: string;
  onHide?: () => void;
}) {
  const market = useMarket();
  const { messages, status, isStreaming, send } = useCopilot();
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  // Snapshot the live market into a compact context for whatever we ask next.
  const buildContext = (): CopilotContext => ({
    symbol,
    eventsPerMin: market.eventsPerMin,
    stats: [1, 10, 30].map((w) => computeStats(market.trades, symbol, w)),
    recent: market.trades
      .filter((t) => t.symbol === symbol)
      .slice(-30)
      .map((t) => ({
        price: t.price,
        qty: t.qty,
        side: t.side,
        time: t.time,
      })),
  });

  const submit = (q: string) => {
    if (!q.trim() || isStreaming) return;
    setInput("");
    void send(q, buildContext());
  };

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, status]);

  const empty = messages.length === 0;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <span className="text-sm font-semibold">AI Copilot</span>
        <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[10px] text-accent">
          streaming · tool calling
        </span>
        {onHide && (
          <button
            onClick={onHide}
            aria-label="Hide AI Copilot"
            title="Hide"
            className="ml-auto flex h-6 w-6 items-center justify-center rounded text-muted hover:bg-panel-2 hover:text-foreground"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path
                d="M6 6l12 12M18 6L6 18"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        )}
      </div>

      <div ref={scrollRef} className="scroll-thin flex-1 space-y-3 overflow-auto p-3">
        {empty && (
          <div className="space-y-2">
            <p className="text-xs text-muted">
              Ask in natural language about the live data stream:
            </p>
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => submit(s)}
                className="block w-full rounded-md border border-border bg-panel-2 px-3 py-2 text-left text-xs text-foreground/90 hover:border-accent/50"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "text-right" : ""}>
            <div
              className={`inline-block max-w-[92%] rounded-lg px-3 py-2 text-sm ${
                m.role === "user"
                  ? "bg-accent/15 text-foreground"
                  : "bg-panel-2 text-foreground/90"
              }`}
            >
              {m.tools?.map((t, ti) => (
                <ToolChip key={ti} tool={t} />
              ))}
              <div className="whitespace-pre-wrap">
                {m.content}
                {isStreaming &&
                  i === messages.length - 1 &&
                  m.role === "assistant" && (
                    <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-accent align-middle" />
                  )}
              </div>
            </div>
          </div>
        ))}

        {status && (
          <div className="text-xs text-muted italic">{status}</div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
        className="flex gap-2 border-t border-border p-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask about ${symbol.replace("USDT", "")}…`}
          className="flex-1 rounded-md border border-border bg-panel-2 px-3 py-2 text-sm outline-none focus:border-accent/60"
        />
        <button
          type="submit"
          disabled={isStreaming || !input.trim()}
          className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          {isStreaming ? "…" : "Send"}
        </button>
      </form>
    </div>
  );
}
