"use client";

/** Precomputed bar heights — avoids Math.sin hydration mismatch between SSR and client. */
const BAR_HEIGHTS = [
  22, 35, 28, 42, 31, 38, 25, 45, 33, 40, 27, 36,
  44, 30, 37, 48, 32, 41, 26, 39, 34, 46, 29, 43,
] as const;

/** Elegant loading placeholder for chart areas. */
export function ChartSkeleton() {
  return (
    <div className="flex h-full w-full flex-col justify-end gap-3 p-6">
      <div className="flex flex-1 items-end gap-1.5">
        {BAR_HEIGHTS.map((h, i) => (
          <div
            key={i}
            className="skeleton chart-skeleton-bar flex-1"
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
      <div className="flex justify-between gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="skeleton h-3 w-12" />
        ))}
      </div>
    </div>
  );
}
