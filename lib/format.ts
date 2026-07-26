/** Decimals scaled to price magnitude so sub-dollar coins keep precision. */
function autoDp(n: number): number {
  const a = Math.abs(n);
  if (a >= 1) return 2;
  if (a >= 0.1) return 4;
  return 5;
}

export function fmtPrice(n: number | null | undefined, dp?: number): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  const d = dp ?? autoDp(n);
  return n.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

export function fmtQty(n: number, dp = 4): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: dp,
    maximumFractionDigits: dp,
  });
}

export function fmtPct(n: number): string {
  const s = n >= 0 ? "+" : "";
  return `${s}${n.toFixed(2)}%`;
}

export function fmtTime(ms: number): string {
  const d = new Date(ms);
  return d.toLocaleTimeString("en-GB", { hour12: false }) +
    "." +
    String(d.getMilliseconds()).padStart(3, "0");
}
