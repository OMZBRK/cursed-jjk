// Abstract ring mark behind the hero and the sign-in screen: two thin
// circles, a tick ring and a soft red core. Pure SVG, one slow CSS rotation
// on a composited layer, paused while a game runs (cursed.css).

export function DomainSeal({ className = "" }: { className?: string }) {
  const ticks = Array.from({ length: 72 }, (_, i) => i);
  return (
    <svg className={`cf-seal ${className}`} viewBox="0 0 600 600" aria-hidden focusable="false">
      <defs>
        <radialGradient id="cf-seal-core" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#e3232c" stopOpacity="0.22" />
          <stop offset="0.6" stopColor="#e3232c" stopOpacity="0.04" />
          <stop offset="1" stopColor="#e3232c" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="300" cy="300" r="300" fill="url(#cf-seal-core)" />

      <g className="cf-seal-spin">
        {ticks.map((i) => (
          <line
            key={i}
            x1="300"
            y1={i % 6 === 0 ? 30 : 36}
            x2="300"
            y2="42"
            className={i % 6 === 0 ? "cf-seal-tick cf-seal-tick--major" : "cf-seal-tick"}
            transform={`rotate(${i * 5} 300 300)`}
          />
        ))}
      </g>
      <circle cx="300" cy="300" r="270" className="cf-seal-line" />
      <circle cx="300" cy="300" r="190" className="cf-seal-line cf-seal-line--faint" />
      <circle cx="300" cy="300" r="110" className="cf-seal-line cf-seal-line--accent" />
    </svg>
  );
}
