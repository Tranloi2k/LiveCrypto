"use client";

import { useEffect, useRef } from "react";
import { Candle } from "@/lib/analytics/candles";
import { fmtPrice } from "@/lib/format";

export type ChartType = "line" | "candle";

const PAD = { top: 20, right: 72, bottom: 28, left: 8 };

function niceNum(range: number, round: boolean): number {
  const exp = Math.floor(Math.log10(range));
  const f = range / 10 ** exp;
  let nf: number;
  if (round) nf = f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10;
  else nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nf * 10 ** exp;
}

function niceScale(min: number, max: number, ticks = 4) {
  const span = niceNum(max - min || 1, false);
  const step = niceNum(span / (ticks - 1), true);
  return {
    niceMin: Math.floor(min / step) * step,
    niceMax: Math.ceil(max / step) * step,
    step,
  };
}

function timeLabel(ms: number, spanMs: number): string {
  const d = new Date(ms);
  if (spanMs > 3 * 24 * 3600_000) {
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  }
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function PriceChart({
  candles,
  type = "line",
}: {
  candles: Candle[];
  type?: ChartType;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dataRef = useRef<{ candles: Candle[]; type: ChartType }>({
    candles,
    type,
  });
  dataRef.current = { candles, type };
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  // Bump when chart engine logic changes so HMR remounts the rAF loop cleanly.
  const engineRev = 1;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const colors = {
      up: "#059669",
      down: "#dc2626",
      grid: "rgba(0,0,0,0.06)",
      muted: "#6b7280",
      panel: "#ffffff",
      fg: "#111827",
      accent: "#2563eb",
      gradStart: "rgba(37,99,235,0.12)",
      gradEnd: "rgba(37,99,235,0)",
      crosshair: "rgba(107,114,128,0.4)",
      tooltipBg: "#ffffff",
      tooltipShadow: "rgba(0,0,0,0.1)",
    };

    const readColors = () => {
      const css = getComputedStyle(document.documentElement);
      colors.up = css.getPropertyValue("--up").trim() || colors.up;
      colors.down = css.getPropertyValue("--down").trim() || colors.down;
      colors.grid = css.getPropertyValue("--chart-grid").trim() || colors.grid;
      colors.muted = css.getPropertyValue("--muted").trim() || colors.muted;
      colors.panel = css.getPropertyValue("--panel").trim() || colors.panel;
      colors.fg = css.getPropertyValue("--foreground").trim() || colors.fg;
      colors.accent = css.getPropertyValue("--chart-line").trim() || colors.accent;
      colors.gradStart =
        css.getPropertyValue("--chart-gradient-start").trim() || colors.gradStart;
      colors.gradEnd =
        css.getPropertyValue("--chart-gradient-end").trim() || colors.gradEnd;
      colors.crosshair =
        css.getPropertyValue("--chart-crosshair").trim() || colors.crosshair;
      colors.tooltipBg =
        css.getPropertyValue("--tooltip-bg").trim() || colors.panel;
    };
    readColors();
    const themeObserver = new MutationObserver(readColors);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    mql.addEventListener("change", readColors);

    const drawPriceAxis = (
      niceMin: number,
      niceMax: number,
      step: number,
      y: (p: number) => number,
    ) => {
      ctx.font = "500 11px var(--font-geist-mono, ui-monospace, monospace)";
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      for (let p = niceMin; p <= niceMax + step / 2; p += step) {
        const gy = y(p);
        if (gy < PAD.top - 1 || gy > height - PAD.bottom + 1) continue;
        ctx.strokeStyle = colors.grid;
        ctx.globalAlpha = 1;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(PAD.left, gy);
        ctx.lineTo(width - PAD.right, gy);
        ctx.stroke();
        ctx.fillStyle = colors.muted;
        ctx.globalAlpha = 0.85;
        ctx.fillText(fmtPrice(p), width - PAD.right + 8, gy);
        ctx.globalAlpha = 1;
      }
      ctx.textBaseline = "alphabetic";
    };

    const drawTimeAxis = (
      cs: Candle[],
      xAtIndex: (i: number) => number,
      plotW: number,
    ) => {
      const n = cs.length;
      const spanMs = cs[n - 1].time - cs[0].time;
      const tickCount = Math.min(5, Math.max(3, Math.floor(plotW / 160)));
      ctx.font = "500 10px var(--font-geist-mono, ui-monospace, monospace)";
      for (let i = 0; i <= tickCount; i++) {
        const idx = Math.round((i / tickCount) * (n - 1));
        const tx = xAtIndex(idx);
        ctx.fillStyle = colors.muted;
        ctx.globalAlpha = 0.75;
        ctx.textAlign = i === 0 ? "left" : i === tickCount ? "right" : "center";
        ctx.fillText(timeLabel(cs[idx].time, spanMs), tx, height - 10);
        ctx.globalAlpha = 1;
      }
      ctx.textAlign = "left";
    };

    const drawLastPill = (px: number, py: number, price: number, color: string) => {
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD.left, py);
      ctx.lineTo(width - PAD.right, py);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // Outer glow ring
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.15;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fill();

      const label = fmtPrice(price);
      ctx.font = "600 11px var(--font-geist-mono, ui-monospace, monospace)";
      const pillW = ctx.measureText(label).width + 16;
      const pillH = 22;
      const pillX = width - pillW - 4;
      const pillY = Math.min(
        height - PAD.bottom - pillH - 2,
        Math.max(PAD.top + 2, py - pillH / 2),
      );

      ctx.shadowColor = colors.tooltipShadow;
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = color;
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 6);
        ctx.fill();
      } else {
        ctx.fillRect(pillX, pillY, pillW, pillH);
      }
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    };

    const drawTooltip = (
      bx: number,
      by: number,
      rows: [string, string, string?][],
    ) => {
      ctx.font = "500 11px var(--font-geist-mono, ui-monospace, monospace)";
      let tw = 0;
      for (const [k, v] of rows) {
        const w = ctx.measureText(`${k ? k + "  " : ""}${v}`).width;
        if (w > tw) tw = w;
      }
      const padB = 10;
      const rowH = 16;
      const boxW = tw + padB * 2;
      const boxH = rows.length * rowH + padB * 2 - 2;

      ctx.shadowColor = colors.tooltipShadow;
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = colors.tooltipBg;
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(bx, by, boxW, boxH, 10);
        ctx.fill();
      } else {
        ctx.fillRect(bx, by, boxW, boxH);
      }
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.textBaseline = "middle";
      rows.forEach(([k, v, tone], i) => {
        const ry = by + padB + rowH * i + rowH / 2;
        ctx.textAlign = "left";
        if (k) {
          ctx.fillStyle = colors.muted;
          ctx.globalAlpha = 0.8;
          ctx.fillText(k, bx + padB, ry);
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = tone ?? colors.fg;
        ctx.textAlign = "right";
        ctx.fillText(v, bx + boxW - padB, ry);
      });
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    };

    const draw = () => {
      raf = requestAnimationFrame(draw);
      const { candles: cs, type: ty } = dataRef.current;
      ctx.clearRect(0, 0, width, height);

      if (cs.length < 2) {
        return;
      }

      const plotW = width - PAD.left - PAD.right;
      const plotH = height - PAD.top - PAD.bottom;
      const n = cs.length;

      let min = Infinity;
      let max = -Infinity;
      for (let i = 0; i < n; i++) {
        const c = cs[i];
        const lo = ty === "candle" ? c.low : c.close;
        const hi = ty === "candle" ? c.high : c.close;
        if (lo < min) min = lo;
        if (hi > max) max = hi;
      }
      const valPad = (max - min || max * 0.0005 || 1) * 0.1;
      const { niceMin, niceMax, step } = niceScale(min - valPad, max + valPad);
      const pSpan = Math.max(1e-8, niceMax - niceMin);

      const slot = plotW / n;
      const xAt = (i: number) => PAD.left + (i + 0.5) * slot;
      const y = (p: number) => PAD.top + (1 - (p - niceMin) / pSpan) * plotH;

      drawPriceAxis(niceMin, niceMax, step, y);
      drawTimeAxis(cs, xAt, plotW);

      const last = cs[n - 1];

      if (ty === "candle") {
        const bodyW = Math.max(2, Math.min(slot * 0.82, 18));
        for (let i = 0; i < n; i++) {
          const c = cs[i];
          const up = c.close >= c.open;
          const color = up ? colors.up : colors.down;
          const x = xAt(i);
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.9;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, y(c.high));
          ctx.lineTo(x, y(c.low));
          ctx.stroke();
          const yo = y(c.open);
          const yc = y(c.close);
          ctx.fillStyle = color;
          const bodyH = Math.max(1, Math.abs(yc - yo));
          const radius = Math.min(2, bodyW / 2);
          if (ctx.roundRect) {
            ctx.beginPath();
            ctx.roundRect(x - bodyW / 2, Math.min(yo, yc), bodyW, bodyH, radius);
            ctx.fill();
          } else {
            ctx.fillRect(x - bodyW / 2, Math.min(yo, yc), bodyW, bodyH);
          }
          ctx.globalAlpha = 1;
        }
        const color = last.close >= last.open ? colors.up : colors.down;
        drawLastPill(xAt(n - 1), y(last.close), last.close, color);
      } else {
        const rising = last.close >= cs[0].close;
        const line = rising ? colors.up : colors.accent;

        // Gradient fill
        ctx.beginPath();
        ctx.moveTo(xAt(0), y(cs[0].close));
        for (let i = 1; i < n; i++) ctx.lineTo(xAt(i), y(cs[i].close));
        ctx.lineTo(xAt(n - 1), height - PAD.bottom);
        ctx.lineTo(xAt(0), height - PAD.bottom);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, PAD.top, 0, height - PAD.bottom);
        grad.addColorStop(0, colors.gradStart);
        grad.addColorStop(0.6, colors.gradEnd);
        grad.addColorStop(1, "transparent");
        ctx.fillStyle = grad;
        ctx.fill();

        // Smooth line
        ctx.beginPath();
        ctx.moveTo(xAt(0), y(cs[0].close));
        for (let i = 1; i < n; i++) {
          const xc = (xAt(i - 1) + xAt(i)) / 2;
          const yc = (y(cs[i - 1].close) + y(cs[i].close)) / 2;
          ctx.quadraticCurveTo(xAt(i - 1), y(cs[i - 1].close), xc, yc);
        }
        if (n > 1) {
          ctx.lineTo(xAt(n - 1), y(cs[n - 1].close));
        }
        ctx.strokeStyle = line;
        ctx.lineWidth = 1.5;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.stroke();

        drawLastPill(xAt(n - 1), y(last.close), last.close, line);
      }

      // Crosshair + tooltip
      const ptr = pointerRef.current;
      if (ptr && ptr.x >= PAD.left && ptr.x <= width - PAD.right) {
        const idx = Math.max(
          0,
          Math.min(n - 1, Math.round((ptr.x - PAD.left) / slot - 0.5)),
        );
        const c = cs[idx];
        const cx = xAt(idx);

        ctx.strokeStyle = colors.crosshair;
        ctx.globalAlpha = 1;
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, PAD.top);
        ctx.lineTo(cx, height - PAD.bottom);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;

        const dotY = y(c.close);
        const d = new Date(c.time);
        const spanMs = cs[n - 1].time - cs[0].time;
        const tstr =
          spanMs > 3 * 24 * 3600_000
            ? d.toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })
            : d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
        const rows: [string, string, string?][] =
          ty === "candle"
            ? [
                ["", tstr],
                ["O", fmtPrice(c.open), c.close >= c.open ? colors.up : colors.down],
                ["H", fmtPrice(c.high)],
                ["L", fmtPrice(c.low)],
                ["C", fmtPrice(c.close), c.close >= c.open ? colors.up : colors.down],
              ]
            : [
                ["", tstr],
                ["Price", fmtPrice(c.close)],
              ];

        ctx.font = "500 11px var(--font-geist-mono, ui-monospace, monospace)";
        let tw = 0;
        for (const [k, v] of rows) {
          const w = ctx.measureText(`${k ? k + "  " : ""}${v}`).width;
          if (w > tw) tw = w;
        }
        const padB = 10;
        const rowH = 16;
        const boxW = tw + padB * 2;
        const boxH = rows.length * rowH + padB * 2 - 2;
        let bx = cx + 14;
        if (bx + boxW > width - PAD.right) bx = cx - 14 - boxW;
        let by = dotY - boxH - 14;
        if (by < PAD.top) by = dotY + 14;

        drawTooltip(bx, by, rows);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      themeObserver.disconnect();
      mql.removeEventListener("change", readColors);
    };
  }, [engineRev]);

  const onMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const onLeave = () => {
    pointerRef.current = null;
  };

  return (
    <canvas
      ref={canvasRef}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className="h-full w-full cursor-crosshair"
    />
  );
}
