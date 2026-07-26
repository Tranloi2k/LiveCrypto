import { MarketStats } from "../analytics/stats";

// Wire protocol between the copilot UI and /api/copilot.
//
// The client posts a CopilotRequest carrying a compact, already-computed
// view of the live market (so the "model" reasons over real numbers). The
// server responds with a stream of newline-delimited JSON StreamEvents.
// Swapping the mock for a real LLM only changes who *emits* these events.

export interface CopilotContextTrade {
  price: number;
  qty: number;
  side: "buy" | "sell";
  time: number;
}

export interface CopilotContext {
  symbol: string;
  eventsPerMin: number;
  /** Stats precomputed for a few windows, e.g. 1 / 10 / 30 minutes. */
  stats: MarketStats[];
  /** A small tail of the freshest trades for qualitative questions. */
  recent: CopilotContextTrade[];
}

export interface CopilotMessage {
  role: "user" | "assistant";
  content: string;
}

export interface CopilotRequest {
  messages: CopilotMessage[];
  context: CopilotContext;
}

export type StreamEvent =
  | { type: "status"; text: string }
  | { type: "tool_call"; name: string; args: Record<string, unknown> }
  | { type: "tool_result"; name: string; result: unknown }
  | { type: "token"; text: string }
  | { type: "done" }
  | { type: "error"; message: string };
