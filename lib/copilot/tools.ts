import { MarketStats } from "../analytics/stats";
import { CopilotContext } from "./protocol";

// Tool layer. Each tool has a JSON-schema-ish definition (the shape you
// would hand to a real LLM for function calling) plus a local executor
// that runs against the live CopilotContext the client sent.
//
// When you wire a real provider, you pass `TOOL_DEFINITIONS` to the model
// and route its tool calls back through `runTool` — the executors don't
// change.

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<string, { type: string; description: string }>;
    required: string[];
  };
}

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: "get_price_summary",
    description:
      "Price open/last/high/low, absolute and percent change, and VWAP for a symbol over a time window.",
    parameters: {
      type: "object",
      properties: {
        windowMinutes: {
          type: "number",
          description: "Look-back window in minutes (e.g. 1, 10, 30).",
        },
      },
      required: ["windowMinutes"],
    },
  },
  {
    name: "get_volatility",
    description:
      "How much price is moving: high-low range as a percentage of last price over a window.",
    parameters: {
      type: "object",
      properties: {
        windowMinutes: {
          type: "number",
          description: "Look-back window in minutes.",
        },
      },
      required: ["windowMinutes"],
    },
  },
  {
    name: "get_order_flow",
    description:
      "Aggressive buy vs sell volume balance (taker flow) over a window.",
    parameters: {
      type: "object",
      properties: {
        windowMinutes: {
          type: "number",
          description: "Look-back window in minutes.",
        },
      },
      required: ["windowMinutes"],
    },
  },
];

function pickStats(
  ctx: CopilotContext,
  windowMinutes: number,
): MarketStats | null {
  if (!ctx.stats.length) return null;
  // Closest available window to what was asked for.
  return ctx.stats.reduce((best, s) =>
    Math.abs(s.windowMinutes - windowMinutes) <
    Math.abs(best.windowMinutes - windowMinutes)
      ? s
      : best,
  );
}

export function runTool(
  name: string,
  args: Record<string, unknown>,
  ctx: CopilotContext,
): unknown {
  const win = Number(args.windowMinutes ?? 10);
  const s = pickStats(ctx, win);
  if (!s) return { error: "no data yet" };

  switch (name) {
    case "get_price_summary":
      return {
        symbol: s.symbol,
        windowMinutes: s.windowMinutes,
        last: s.last,
        open: s.open,
        high: s.high,
        low: s.low,
        changeAbs: s.changeAbs,
        changePct: s.changePct,
        vwap: s.vwap,
        samples: s.samples,
      };
    case "get_volatility": {
      const range =
        s.high !== null && s.low !== null ? s.high - s.low : 0;
      const rangePct = s.last ? (range / s.last) * 100 : 0;
      return {
        symbol: s.symbol,
        windowMinutes: s.windowMinutes,
        range,
        rangePct,
        high: s.high,
        low: s.low,
        samples: s.samples,
      };
    }
    case "get_order_flow":
      return {
        symbol: s.symbol,
        windowMinutes: s.windowMinutes,
        buyVolume: s.buyVolume,
        sellVolume: s.sellVolume,
        buyRatio: s.buyRatio,
        samples: s.samples,
      };
    default:
      return { error: `unknown tool: ${name}` };
  }
}
