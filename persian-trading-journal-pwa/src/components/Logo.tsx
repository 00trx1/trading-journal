/** App logo (same artwork as /favicon.svg) */
export function Logo({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-label="ژورنال معاملاتی">
      <defs>
        <linearGradient id="lg-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0b3a28" />
          <stop offset="1" stopColor="#04130c" />
        </linearGradient>
        <linearGradient id="lg-e" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#10b981" />
          <stop offset="1" stopColor="#6ee7b7" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill="url(#lg-bg)" stroke="#34d399" strokeOpacity=".5" strokeWidth="6" />
      <g transform="translate(256 256) scale(0.92) translate(-256 -256)">
        <rect x="120" y="250" width="44" height="120" rx="10" fill="#34d399" opacity=".55" />
        <rect x="200" y="200" width="44" height="170" rx="10" fill="#34d399" opacity=".75" />
        <rect x="280" y="230" width="44" height="140" rx="10" fill="#f4546c" opacity=".85" />
        <rect x="360" y="150" width="44" height="220" rx="10" fill="url(#lg-e)" />
        <path d="M110 200 L215 140 L290 175 L400 90" fill="none" stroke="#e8fff3" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M350 88 H402 V140" fill="none" stroke="#e8fff3" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="100" y="395" width="312" height="14" rx="7" fill="#10b981" opacity=".5" />
      </g>
    </svg>
  );
}
