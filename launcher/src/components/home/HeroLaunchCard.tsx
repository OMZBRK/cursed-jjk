import { Cpu, Layers, ScrollText } from "lucide-react";
import { PlayButton } from "./PlayButton";
import { SecondInstanceButton } from "./SecondInstanceButton";
import { ServerStatusChip } from "./ServerStatusChip";
import { useMcVersion } from "../../hooks/use-mc-version";
import { openLogsPanel } from "../game-log/logs-panel-store";

// Main hero block: branding on the left, PlayButton on the right. The
// PlayButton carries the whole check-update / launch / progress logic.
// Entry animation is CSS-only (.cf-home-hero keyframes).
const SECONDARY_BUTTON =
  "inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface-elevated px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-foreground-subtle transition-colors hover:border-accent/60 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]";

export function HeroLaunchCard() {
  const mcVersion = useMcVersion();
  return (
    <section className="cf-home-hero cf-pattern-overlay">
      <div className="cf-home-hero-inner">
        <div className="cf-home-hero-left">
          <div className="cf-home-hero-kicker">
            <span>呪術 · 四十九層</span>
            <span className="cf-home-hero-dot" />
            <span>PERMADEATH MMORPG</span>
          </div>
          <h1 className="cf-home-hero-title">CURSED FLOORS</h1>
          <p className="cf-home-hero-sub">
            Japan is sealed into 49 Floors. Climb them together. You only get one life.
          </p>
          <div className="cf-home-hero-meta">
            <span className="cf-home-hero-chip">
              <Cpu className="h-2.5 w-2.5" />
              Fabric Loader
            </span>
            <span className="cf-home-hero-chip">
              <Layers className="h-2.5 w-2.5" />
              Minecraft {mcVersion}
            </span>
            <ServerStatusChip />
          </div>
        </div>
        <div className="cf-home-hero-right">
          <div className="flex flex-col items-center gap-4">
            <PlayButton />
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={openLogsPanel}
                title="Log of the current or last session (filters, search, export)"
                className={SECONDARY_BUTTON}
              >
                <ScrollText className="h-3.5 w-3.5" />
                Game log
              </button>
              <SecondInstanceButton />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
