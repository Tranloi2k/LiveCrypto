"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LiveIndicator } from "./LiveIndicator";
import { ThemeToggle } from "./ThemeToggle";

function ChatIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 5h16v11H8l-4 3z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TopNav({
  copilotVisible,
  onToggleCopilot,
}: {
  copilotVisible?: boolean;
  onToggleCopilot?: () => void;
} = {}) {
  const pathname = usePathname();
  const tab = (href: string, label: string) => (
    <Link
      href={href}
      data-active={pathname === href}
      className="segmented-btn data-[active=true]:bg-panel data-[active=true]:text-foreground data-[active=true]:shadow-sm"
    >
      {label}
    </Link>
  );

  return (
    <header className="flex items-center gap-6 bg-panel px-6 py-3 shadow-sm">
      <Link href="/" className="flex items-center gap-3">
        <span className="h-7 w-7 rounded-lg bg-accent" />
        <span className="leading-tight">
          <span className="block text-[15px] font-semibold tracking-tight text-foreground">
            Live Ops
          </span>
          <span className="block text-[11px] text-muted">
            Real-time telemetry
          </span>
        </span>
      </Link>

      <nav className="segmented mx-auto">
        {tab("/", "Dashboard")}
        {tab("/perf", "Performance")}
      </nav>

      <div className="flex items-center gap-4">
        <LiveIndicator />
        {onToggleCopilot && (
          <button
            onClick={onToggleCopilot}
            aria-pressed={copilotVisible}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-200 ${
              copilotVisible
                ? "bg-accent-soft text-accent"
                : "text-muted hover:bg-panel-2 hover:text-foreground"
            }`}
          >
            <ChatIcon />
            <span className="hidden sm:inline">
              {copilotVisible ? "Hide AI" : "Show AI"}
            </span>
          </button>
        )}
        <ThemeToggle />
      </div>
    </header>
  );
}
