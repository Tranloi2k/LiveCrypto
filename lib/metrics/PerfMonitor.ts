"use client";

import { useSyncExternalStore } from "react";

// Real, measured runtime metrics — nothing synthetic:
//
//   fps        rolling frames-per-second from a rAF counter
//   inpWorst   worst interaction latency (INP proxy) via PerformanceObserver
//   inpLast    most recent interaction latency
//   heapMB     used JS heap when the browser exposes it (Chromium)
//
// A single module-level singleton so every widget and the /perf page read
// the same numbers. Starts lazily the first time something subscribes.

export interface PerfSnapshot {
  fps: number;
  inpWorst: number;
  inpLast: number;
  heapMB: number | null;
}

interface EventTiming extends PerformanceEntry {
  duration: number;
  interactionId?: number;
}

class PerfMonitor {
  private snapshot: PerfSnapshot = {
    fps: 0,
    inpWorst: 0,
    inpLast: 0,
    heapMB: null,
  };
  private listeners = new Set<() => void>();
  private started = false;

  private frames = 0;
  private lastFpsAt = 0;
  private rafId: number | null = null;
  private observer: PerformanceObserver | null = null;

  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    this.start();
    return () => {
      this.listeners.delete(cb);
      if (this.listeners.size === 0) this.stop();
    };
  };

  getSnapshot = (): PerfSnapshot => this.snapshot;

  private emit() {
    for (const l of this.listeners) l();
  }

  private update(patch: Partial<PerfSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    this.emit();
  }

  private start() {
    if (this.started || typeof window === "undefined") return;
    this.started = true;
    this.lastFpsAt = performance.now();

    const loop = (now: number) => {
      this.frames += 1;
      const elapsed = now - this.lastFpsAt;
      if (elapsed >= 1000) {
        const fps = Math.round((this.frames * 1000) / elapsed);
        this.frames = 0;
        this.lastFpsAt = now;
        const mem = (
          performance as Performance & { memory?: { usedJSHeapSize: number } }
        ).memory;
        this.update({
          fps,
          heapMB: mem ? Math.round(mem.usedJSHeapSize / 1048576) : null,
        });
      }
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);

    // Interaction latency → INP proxy.
    if ("PerformanceObserver" in window) {
      try {
        this.observer = new PerformanceObserver((list) => {
          let worst = this.snapshot.inpWorst;
          let last = this.snapshot.inpLast;
          for (const entry of list.getEntries() as EventTiming[]) {
            const d = Math.round(entry.duration);
            last = d;
            if (d > worst) worst = d;
          }
          this.update({ inpWorst: worst, inpLast: last });
        });
        // durationThreshold 16ms ~ one frame; buffered picks up early events.
        this.observer.observe({
          type: "event",
          buffered: true,
          durationThreshold: 16,
        } as PerformanceObserverInit);
      } catch {
        // 'event' entry type unsupported — skip INP.
      }
    }
  }

  private stop() {
    if (this.rafId != null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.observer?.disconnect();
    this.observer = null;
    this.started = false;
  }
}

const monitor = new PerfMonitor();

export function usePerf(): PerfSnapshot {
  return useSyncExternalStore(
    monitor.subscribe,
    monitor.getSnapshot,
    monitor.getSnapshot,
  );
}
