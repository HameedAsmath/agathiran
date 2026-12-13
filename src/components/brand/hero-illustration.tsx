/**
 * Flat illustration: a visually impaired student (dark glasses, white cane) dictates
 * while a volunteer scribe writes. Colours come from theme tokens so it works in
 * light and dark mode. The accessible description is provided by the caller.
 */
export function HeroIllustration({ label }: { label: string }) {
  return (
    <svg viewBox="0 0 480 400" role="img" aria-label={label} className="h-auto w-full">
      {/* soft backdrop */}
      <circle cx="250" cy="200" r="175" className="fill-primary-soft" />
      <circle cx="390" cy="85" r="34" className="fill-accent-soft" />
      <circle cx="96" cy="300" r="22" className="fill-accent-soft" />

      {/* speech arcs from student */}
      <g className="stroke-primary" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.8">
        <path d="M168 150c10 8 10 22 0 30" />
        <path d="M184 138c18 14 18 40 0 54" />
      </g>

      {/* desk */}
      <rect x="70" y="268" width="360" height="16" rx="8" className="fill-muted-foreground" />
      <rect x="96" y="284" width="12" height="90" rx="5" className="fill-muted-foreground/80" />
      <rect x="392" y="284" width="12" height="90" rx="5" className="fill-muted-foreground/80" />

      {/* student (left) */}
      <g>
        <path d="M70 268c0-58 22-92 62-92s62 34 62 92z" className="fill-primary" />
        <circle cx="132" cy="138" r="32" className="fill-[#c58b5e]" />
        <path d="M100 132c0-22 14-36 32-36s32 12 32 32c-8-8-24-12-38-10-12 2-20 6-26 14z" fill="#2b1d14" />
        {/* dark glasses */}
        <rect x="110" y="132" width="20" height="13" rx="5" fill="#1d1a17" />
        <rect x="136" y="132" width="20" height="13" rx="5" fill="#1d1a17" />
        <rect x="128" y="136" width="10" height="3" fill="#1d1a17" />
        <path d="M124 158c6 4 12 4 18 0" stroke="#3a2418" strokeWidth="3" fill="none" strokeLinecap="round" />
        {/* white cane */}
        <path d="M60 372L96 214" className="stroke-card" strokeWidth="7" strokeLinecap="round" />
        <path d="M60 372l3-14" className="stroke-destructive" strokeWidth="7" strokeLinecap="round" />
      </g>

      {/* volunteer scribe (right) */}
      <g>
        <path d="M290 268c0-62 24-98 66-98s66 36 66 98z" className="fill-accent" />
        <circle cx="356" cy="128" r="32" className="fill-[#8d5a3b]" />
        <path d="M322 126c-2-26 14-42 34-42 22 0 38 16 36 40-6-14-18-20-34-20-16 0-28 8-36 22z" fill="#2b1d14" />
        <circle cx="344" cy="130" r="3" fill="#1d1a17" />
        <circle cx="366" cy="130" r="3" fill="#1d1a17" />
        <path d="M346 146c6 5 14 5 20 0" stroke="#3a2418" strokeWidth="3" fill="none" strokeLinecap="round" />
        {/* writing arm */}
        <path d="M318 214c-16 18-30 36-44 50" className="stroke-accent" strokeWidth="18" strokeLinecap="round" />
        <circle cx="272" cy="262" r="9" className="fill-[#8d5a3b]" />
      </g>

      {/* exam paper + pen */}
      <g transform="rotate(-6 230 250)">
        <rect x="186" y="214" width="96" height="56" rx="4" className="fill-card stroke-border" strokeWidth="2" />
        <g className="stroke-muted-foreground" strokeWidth="3" strokeLinecap="round">
          <path d="M198 230h60" />
          <path d="M198 242h70" />
          <path d="M198 254h44" />
        </g>
      </g>
      <path d="M268 250l20-32" className="stroke-primary" strokeWidth="5" strokeLinecap="round" />

      {/* heart */}
      <path
        d="M246 70c-8-14-30-10-30 6 0 14 30 30 30 30s30-16 30-30c0-16-22-20-30-6z"
        className="fill-accent"
      />
    </svg>
  );
}
