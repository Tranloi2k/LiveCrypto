// A WebSocket wrapper hardened for a public exchange feed:
//
//  - exponential backoff with full jitter on reconnect (capped)
//  - a staleness watchdog that acts as an application-level heartbeat:
//    the browser answers protocol ping/pong invisibly, so instead we
//    treat "no message for `staleMs`" as a dead connection and force a
//    reconnect. This catches half-open sockets that never emit `close`.
//  - explicit lifecycle status so the UI can show connection health.
//
// Deliberately framework-agnostic — no React in here.

export type SocketStatus =
  | "idle"
  | "connecting"
  | "open"
  | "reconnecting"
  | "closed";

export interface ResilientSocketOptions {
  url: string;
  onMessage: (data: unknown) => void;
  onStatus?: (status: SocketStatus, attempt: number) => void;
  /** Base delay for backoff, ms. Default 500. */
  baseDelayMs?: number;
  /** Max delay between attempts, ms. Default 15_000. */
  maxDelayMs?: number;
  /** Force reconnect if no message arrives within this window. Default 10_000. */
  staleMs?: number;
}

export class ResilientSocket {
  private ws: WebSocket | null = null;
  private attempt = 0;
  private status: SocketStatus = "idle";
  private closedByUser = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private staleTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly url: string;
  private readonly onMessage: (data: unknown) => void;
  private readonly onStatus?: (status: SocketStatus, attempt: number) => void;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly staleMs: number;

  constructor(opts: ResilientSocketOptions) {
    this.url = opts.url;
    this.onMessage = opts.onMessage;
    this.onStatus = opts.onStatus;
    this.baseDelayMs = opts.baseDelayMs ?? 500;
    this.maxDelayMs = opts.maxDelayMs ?? 15_000;
    this.staleMs = opts.staleMs ?? 10_000;
  }

  connect() {
    this.closedByUser = false;
    this.open();
  }

  private setStatus(status: SocketStatus) {
    this.status = status;
    this.onStatus?.(status, this.attempt);
  }

  private open() {
    this.setStatus(this.attempt === 0 ? "connecting" : "reconnecting");

    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      this.attempt = 0;
      this.setStatus("open");
      this.armStaleWatchdog();
    };

    ws.onmessage = (ev) => {
      this.armStaleWatchdog();
      try {
        this.onMessage(JSON.parse(ev.data as string));
      } catch {
        // Ignore non-JSON control frames.
      }
    };

    ws.onclose = () => {
      this.clearStaleWatchdog();
      if (!this.closedByUser) this.scheduleReconnect();
    };

    ws.onerror = () => {
      // `error` is always followed by `close`; let close drive reconnection.
      // Closing here avoids a hung socket in some browsers.
      try {
        ws.close();
      } catch {
        /* noop */
      }
    };
  }

  /** Reset the "no data" timer; if it fires we assume a half-open socket. */
  private armStaleWatchdog() {
    this.clearStaleWatchdog();
    this.staleTimer = setTimeout(() => {
      // Force a hard reconnect through the normal close path.
      try {
        this.ws?.close();
      } catch {
        /* noop */
      }
    }, this.staleMs);
  }

  private clearStaleWatchdog() {
    if (this.staleTimer) {
      clearTimeout(this.staleTimer);
      this.staleTimer = null;
    }
  }

  private scheduleReconnect() {
    if (this.closedByUser) return;
    this.setStatus("reconnecting");

    // Exponential backoff with full jitter: delay = rand(0, min(cap, base*2^n)).
    const exp = Math.min(
      this.maxDelayMs,
      this.baseDelayMs * 2 ** this.attempt,
    );
    const delay = Math.random() * exp;
    this.attempt += 1;

    this.reconnectTimer = setTimeout(() => this.open(), delay);
  }

  close() {
    this.closedByUser = true;
    this.setStatus("closed");
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.clearStaleWatchdog();
    try {
      this.ws?.close();
    } catch {
      /* noop */
    }
    this.ws = null;
  }

  getStatus() {
    return this.status;
  }
}
