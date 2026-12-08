// 49-floor progress strip (MMO "floors cleared" bar). Floors 1–4 are the
// closed-beta range; the current frontline floor is highlighted.
const TOTAL = 49;
const BETA_FLOORS = 4;

export function FloorTracker({ current = 1, name = "Kyoto" }: { current?: number; name?: string }) {
  return (
    <div className="cf-floors" aria-label={`Floor ${current} of ${TOTAL}: ${name}`}>
      <div className="cf-floors-head">
        <span className="cf-floors-label">Frontline</span>
        <span className="cf-floors-count">
          <b>{String(current).padStart(2, "0")}</b>
          <span>/ {TOTAL}</span>
        </span>
        <span className="cf-floors-name">{name}</span>
      </div>
      <div className="cf-floors-bar" aria-hidden>
        {Array.from({ length: TOTAL }, (_, i) => {
          const n = i + 1;
          const state = n === current ? "current" : n < current ? "cleared" : n <= BETA_FLOORS ? "beta" : "sealed";
          return <i key={n} data-state={state} />;
        })}
      </div>
      <div className="cf-floors-legend" aria-hidden>
        <span>Closed beta · Floors 1–{BETA_FLOORS}</span>
        <span>Sealed</span>
      </div>
    </div>
  );
}
