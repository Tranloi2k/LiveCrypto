import { CopilotRequest, StreamEvent } from "./protocol";
import { runTool } from "./tools";

// A stand-in for a real streaming LLM. It performs the same *shape* of work
// a tool-calling model would — pick a tool, call it, narrate the result
// token-by-token — but with deterministic routing instead of a neural net.
// Replacing this generator with an Anthropic/OpenAI streaming call is the
// only change needed to go live; the route and the UI stay identical.

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function parseWindow(q: string): number {
  const m = q.match(/(\d+)\s*(hours?|hrs?|h|minutes?|mins?|m)\b/i);
  if (!m) return 10;
  const n = parseInt(m[1], 10);
  const unit = m[2].toLowerCase();
  if (unit.startsWith("h")) return n * 60;
  return n;
}

function pickTool(q: string): string {
  const s = q.toLowerCase();
  if (/(volatil|swing|range|move|choppy)/.test(s)) return "get_volatility";
  if (/(buy|sell|volume|flow|taker|pressure|order)/.test(s))
    return "get_order_flow";
  return "get_price_summary";
}

const fmt = (n: number | null, dp = 2) =>
  n === null || Number.isNaN(n)
    ? "—"
    : n.toLocaleString("en-US", {
        minimumFractionDigits: dp,
        maximumFractionDigits: dp,
      });

function narrate(
  tool: string,
  result: Record<string, unknown>,
  symbol: string,
): string {
  const w = result.windowMinutes as number;
  const base = symbol.replace(/USDT$/, "");
  if (result.samples === 0 || result.error) {
    return `Not enough data for ${base} over the last ${w} min — the feed just connected, try again in a few seconds.`;
  }
  switch (tool) {
    case "get_price_summary": {
      const pct = result.changePct as number;
      const dir = pct > 0.02 ? "up" : pct < -0.02 ? "down" : "flat";
      return `Over the last ${w} min, ${base} is ${dir} ${fmt(Math.abs(pct))}% (${(pct as number) >= 0 ? "+" : "-"}${fmt(Math.abs(result.changeAbs as number))} USDT). Current price ${fmt(result.last as number)}, high ${fmt(result.high as number)}, low ${fmt(result.low as number)}, VWAP ${fmt(result.vwap as number)}. Based on ${result.samples} trades.`;
    }
    case "get_volatility": {
      const rp = result.rangePct as number;
      const level = rp > 0.5 ? "high" : rp > 0.15 ? "moderate" : "low";
      return `${base} volatility over the last ${w} min is ${level}: range ${fmt(rp)}% (${fmt(result.range as number)} USDT between a high of ${fmt(result.high as number)} and a low of ${fmt(result.low as number)}). Across ${result.samples} trades.`;
    }
    case "get_order_flow": {
      const ratio = (result.buyRatio as number) * 100;
      const bias =
        ratio > 55 ? "buyers dominate" : ratio < 45 ? "sellers dominate" : "fairly balanced";
      return `Order flow for ${base} over the last ${w} min: ${bias} — ${fmt(ratio)}% of volume was aggressive buying (bought ${fmt(result.buyVolume as number, 3)} vs sold ${fmt(result.sellVolume as number, 3)} ${base}). ${result.samples} trades counted.`;
    }
    default:
      return "I can't handle that question yet.";
  }
}

export async function* runMockCopilot(
  req: CopilotRequest,
): AsyncGenerator<StreamEvent> {
  const question =
    [...req.messages].reverse().find((m) => m.role === "user")?.content ?? "";

  yield { type: "status", text: "Reading market data…" };
  await sleep(180);

  const tool = pickTool(question);
  const windowMinutes = parseWindow(question);
  const args = { windowMinutes };

  yield { type: "tool_call", name: tool, args };
  await sleep(220);

  const result = runTool(tool, args, req.context) as Record<string, unknown>;
  yield { type: "tool_result", name: tool, result };
  await sleep(120);

  const answer = narrate(tool, result, req.context.symbol);

  // Stream token-by-token, roughly word-chunked, like a real LLM.
  const tokens = answer.match(/\S+\s*/g) ?? [answer];
  for (const tk of tokens) {
    yield { type: "token", text: tk };
    await sleep(18 + Math.random() * 34);
  }

  yield { type: "done" };
}
