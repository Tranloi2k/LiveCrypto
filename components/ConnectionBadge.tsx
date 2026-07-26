"use client";

import { SocketStatus } from "@/lib/binance/ResilientSocket";

const LABELS: Record<SocketStatus, string> = {
  idle: "Idle",
  connecting: "Connecting",
  open: "Live",
  reconnecting: "Reconnecting…",
  closed: "Disconnected",
};

const DOT: Record<SocketStatus, string> = {
  idle: "bg-muted",
  connecting: "bg-accent animate-pulse",
  open: "bg-up",
  reconnecting: "bg-down animate-pulse",
  closed: "bg-down",
};

export function ConnectionBadge({ status }: { status: SocketStatus }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-border bg-panel-2 px-3 py-1 text-xs text-muted">
      <span className={`h-2 w-2 rounded-full ${DOT[status]}`} />
      {LABELS[status]}
    </span>
  );
}
