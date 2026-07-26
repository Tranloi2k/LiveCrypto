// Inline brand-mark SVGs for the coins we stream. Self-contained (no network
// requests), crisp at any size, and theme-agnostic (brand colors are fixed).

function Btc({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="16" fill="#F7931A" />
      <path
        fill="#fff"
        d="M22.5 14.2c.3-1.9-1.2-2.9-3.2-3.6l.7-2.6-1.6-.4-.6 2.5c-.4-.1-.9-.2-1.3-.3l.6-2.5-1.6-.4-.7 2.6c-.4-.1-.7-.2-1-.2v0l-2.2-.6-.4 1.7s1.2.3 1.2.3c.6.2.8.6.7 1l-1.7 6.8c-.1.2-.3.5-.7.4 0 0-1.2-.3-1.2-.3l-.8 1.8 2.1.5c.4.1.8.2 1.1.3l-.7 2.7 1.6.4.7-2.6c.4.1.9.2 1.3.3l-.7 2.6 1.6.4.7-2.7c2.8.5 4.9.3 5.8-2.2.7-2-.0-3.2-1.5-3.9 1.1-.3 1.9-1 2.1-2.4zm-3.7 5.2c-.5 2-3.9.9-5 .6l.9-3.5c1.1.3 4.7.8 4.1 2.9zm.5-5.3c-.5 1.8-3.3.9-4.2.7l.8-3.2c.9.2 3.9.6 3.4 2.5z"
      />
    </svg>
  );
}

function Eth({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="16" fill="#627EEA" />
      <g fill="#fff" fillRule="nonzero">
        <path fillOpacity=".6" d="M16 4v8.87l7.5 3.35z" />
        <path d="M16 4L8.5 16.22 16 12.87z" />
        <path fillOpacity=".6" d="M16 21.97V28l7.5-10.38z" />
        <path d="M16 28v-6.03L8.5 17.62z" />
        <path fillOpacity=".2" d="M16 20.57l7.5-4.35L16 12.87z" />
        <path fillOpacity=".6" d="M8.5 16.22l7.5 4.35v-7.7z" />
      </g>
    </svg>
  );
}

function Sol({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="16" fill="#000" />
      <defs>
        <linearGradient id="sol-g" x1="4" y1="24" x2="26" y2="8" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9945FF" />
          <stop offset="1" stopColor="#14F195" />
        </linearGradient>
      </defs>
      <g fill="url(#sol-g)">
        <path d="M9.5 20.4c.2-.2.4-.3.7-.3h13.3c.4 0 .6.5.3.8l-2.6 2.6c-.2.2-.4.3-.7.3H7.2c-.4 0-.6-.5-.3-.8z" />
        <path d="M9.5 8.2c.2-.2.5-.3.7-.3h13.3c.4 0 .6.5.3.8L21.2 11c-.2.2-.4.3-.7.3H7.2c-.4 0-.6-.5-.3-.8z" />
        <path d="M21.5 14.3c-.2-.2-.4-.3-.7-.3H7.5c-.4 0-.6.5-.3.8l2.6 2.6c.2.2.4.3.7.3h13.3c.4 0 .6-.5.3-.8z" />
      </g>
    </svg>
  );
}

function Bnb({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="16" fill="#F3BA2F" />
      <g fill="#fff" transform="rotate(45 16 16)">
        <rect x="13" y="13" width="6" height="6" />
        <rect x="13" y="5" width="6" height="6" />
        <rect x="13" y="21" width="6" height="6" />
        <rect x="5" y="13" width="6" height="6" />
        <rect x="21" y="13" width="6" height="6" />
      </g>
    </svg>
  );
}

function Xrp({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="16" fill="#23292F" />
      <path
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
        d="M10 10l6 6 6-6M10 22l6-6 6 6"
      />
    </svg>
  );
}

function Glyph({
  size,
  bg,
  ch,
  dy = 0,
  fontSize = 15,
}: {
  size: number;
  bg: string;
  ch: string;
  dy?: number;
  fontSize?: number;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="16" fill={bg} />
      <text
        x="16"
        y={22 + dy}
        fontSize={fontSize}
        fontWeight="700"
        textAnchor="middle"
        fill="#fff"
        fontFamily="Arial, sans-serif"
      >
        {ch}
      </text>
    </svg>
  );
}

const Doge = ({ size }: { size: number }) => (
  <Glyph size={size} bg="#C2A633" ch="Ð" />
);
const Ada = ({ size }: { size: number }) => (
  <Glyph size={size} bg="#0033AD" ch="₳" />
);
const Avax = ({ size }: { size: number }) => (
  <Glyph size={size} bg="#E84142" ch="A" />
);

const MAP: Record<string, (p: { size: number }) => React.ReactElement> = {
  BTC: Btc,
  ETH: Eth,
  SOL: Sol,
  BNB: Bnb,
  XRP: Xrp,
  DOGE: Doge,
  ADA: Ada,
  AVAX: Avax,
};

export function CoinIcon({
  symbol,
  size = 18,
}: {
  symbol: string;
  size?: number;
}) {
  const base = symbol.replace(/USDT$/, "").toUpperCase();
  const Icon = MAP[base];
  if (!Icon) {
    return (
      <span
        className="inline-flex items-center justify-center rounded-full bg-panel-2 text-[9px] text-muted"
        style={{ width: size, height: size }}
      >
        {base.slice(0, 3)}
      </span>
    );
  }
  return <Icon size={size} />;
}
