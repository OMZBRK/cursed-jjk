import { ScrollText } from "lucide-react";
import { PlayButton } from "./PlayButton";
import { SecondInstanceButton } from "./SecondInstanceButton";
import { DomainSeal } from "./DomainSeal";
import { FloorTracker } from "./FloorTracker";
import { openLogsPanel } from "../game-log/logs-panel-store";

// Home hero: game identity + frontline floor on the left, Play block under
// it, the ring mark on the right. CSS-only entry animation.
export function HomeHero() {
  return (
    <section className="cf-hero2">
      <DomainSeal className="cf-hero2-seal" />

      <div className="cf-hero2-main">
        <div className="cf-hero2-kicker">
          <span className="cf-tag">Season 0</span>
          <span>Pre-production</span>
        </div>
        <h1 className="cf-hero2-title">
          Cursed<span>Floors</span>
        </h1>
        <p className="cf-hero2-sub">Japan is sealed into 49 Floors. Climb them together. You only get one life.</p>

        <FloorTracker current={1} name="Kyoto" />

        <div className="cf-hero2-play">
          <div className="cf-hero2-play-btn">
            <PlayButton />
          </div>
          <div className="cf-hero2-secondary">
            <button
              type="button"
              className="cf-ghost-btn"
              onClick={openLogsPanel}
              title="Log of the current or last session"
            >
              <ScrollText className="h-3.5 w-3.5" />
              Game log
            </button>
            <SecondInstanceButton />
          </div>
        </div>
      </div>
    </section>
  );
}
