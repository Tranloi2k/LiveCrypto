"use client";

import { useCallback, useRef, useState } from "react";
import { CopilotContext, StreamEvent } from "./protocol";

export interface ToolTrace {
  name: string;
  args: Record<string, unknown>;
  result?: unknown;
}

export interface UiMessage {
  role: "user" | "assistant";
  content: string;
  tools?: ToolTrace[];
}

// Client-side driver for the streaming copilot. Owns the conversation,
// POSTs to /api/copilot, and folds the newline-delimited StreamEvents into
// a growing assistant message so the UI can render tokens as they land.
export function useCopilot() {
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const send = useCallback(
    async (question: string, context: CopilotContext) => {
      if (isStreaming || !question.trim()) return;

      const history: UiMessage[] = [
        ...messages,
        { role: "user", content: question },
        { role: "assistant", content: "", tools: [] },
      ];
      setMessages(history);
      setIsStreaming(true);
      setStatus(null);

      const controller = new AbortController();
      abortRef.current = controller;

      // Patch only the trailing (assistant) message as events arrive.
      const patchAssistant = (fn: (m: UiMessage) => UiMessage) =>
        setMessages((prev) => {
          const next = prev.slice();
          next[next.length - 1] = fn(next[next.length - 1]);
          return next;
        });

      try {
        const res = await fetch("/api/copilot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            messages: history
              .filter((m) => m.content || m.role === "user")
              .map((m) => ({ role: m.role, content: m.content })),
            context,
          }),
        });

        if (!res.ok || !res.body) {
          throw new Error(`Copilot HTTP ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        // eslint-disable-next-line no-constant-condition
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let nl: number;
          while ((nl = buffer.indexOf("\n")) >= 0) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (!line) continue;
            const ev = JSON.parse(line) as StreamEvent;
            handleEvent(ev, patchAssistant, setStatus);
          }
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          patchAssistant((m) => ({
            ...m,
            content:
              m.content ||
              `⚠️ Copilot request failed: ${(err as Error).message}`,
          }));
        }
      } finally {
        setIsStreaming(false);
        setStatus(null);
        abortRef.current = null;
      }
    },
    [isStreaming, messages],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  return { messages, status, isStreaming, send, stop };
}

function handleEvent(
  ev: StreamEvent,
  patchAssistant: (fn: (m: UiMessage) => UiMessage) => void,
  setStatus: (s: string | null) => void,
) {
  switch (ev.type) {
    case "status":
      setStatus(ev.text);
      break;
    case "tool_call":
      patchAssistant((m) => ({
        ...m,
        tools: [...(m.tools ?? []), { name: ev.name, args: ev.args }],
      }));
      break;
    case "tool_result":
      patchAssistant((m) => ({
        ...m,
        tools: (m.tools ?? []).map((t) =>
          t.name === ev.name && t.result === undefined
            ? { ...t, result: ev.result }
            : t,
        ),
      }));
      break;
    case "token":
      setStatus(null);
      patchAssistant((m) => ({ ...m, content: m.content + ev.text }));
      break;
    case "error":
      patchAssistant((m) => ({
        ...m,
        content: m.content + `\n⚠️ ${ev.message}`,
      }));
      break;
    case "done":
      break;
  }
}
