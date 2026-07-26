import { NextRequest } from "next/server";
import { CopilotRequest, StreamEvent } from "@/lib/copilot/protocol";
import { runMockCopilot } from "@/lib/copilot/mockProvider";

// Streaming copilot endpoint. Responds with newline-delimited JSON
// StreamEvents so the browser can render tokens as they arrive.
//
// This is the ONLY place a real API key would live. To go live:
//   1. read process.env.ANTHROPIC_API_KEY (or OPENAI_API_KEY)
//   2. call the provider's streaming API with TOOL_DEFINITIONS
//   3. translate its SSE deltas into the same StreamEvent shapes below
// The client never sees the key, and its rendering logic is unchanged.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  let body: CopilotRequest;
  try {
    body = (await req.json()) as CopilotRequest;
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  if (!body?.messages?.length || !body?.context) {
    return new Response("Missing messages or context", { status: 400 });
  }

  const encoder = new TextEncoder();
  const write = (
    controller: ReadableStreamDefaultController,
    ev: StreamEvent,
  ) => controller.enqueue(encoder.encode(JSON.stringify(ev) + "\n"));

  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const ev of runMockCopilot(body)) {
          write(controller, ev);
        }
      } catch (err) {
        write(controller, {
          type: "error",
          message: err instanceof Error ? err.message : "copilot failed",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
