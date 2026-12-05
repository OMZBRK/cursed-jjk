import { useNavigate } from "react-router";
import { Check, Info, Link2, RefreshCw, User2 } from "lucide-react";
import pkg from "../../../package.json";
import { DISCORD_INVITE_URL } from "../../lib/content";
import { openDiscordInvite } from "../../components/home/DiscordCard";
import { Card, Row } from "./ui";

const LINK_BUTTON =
  "inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition hover:border-accent hover:bg-surface-elevated";

// Team credits by role; names get added once the team agrees to be listed.
const CREDITS = [
  { name: "Lead", role: "Game design" },
  { name: "Server", role: "Combat · Systems" },
  { name: "Client", role: "Launcher · Mod" },
  { name: "World", role: "Towns · Terrain" },
  { name: "Art", role: "3D · UI · VFX" },
  { name: "Content", role: "Story · Community" },
];

export function AboutTab() {
  const navigate = useNavigate();

  return (
    <>
      <Card
        title="Version"
        description="Status of your client install."
        icon={<Info className="h-4 w-4" />}
      >
        <Row label="Launcher version">
          <code className="rounded-md bg-background px-2.5 py-1 font-mono text-[11px] text-foreground-subtle">
            v{pkg.version}
          </code>
        </Row>
        <Row label="Build channel">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 text-[11px] font-semibold tracking-wide text-success">
            <Check className="h-3 w-3" strokeWidth={3} />
            Stable
          </span>
        </Row>
        <Row
          label="Automatic updates"
          hint="Checked every 30 minutes; new versions install when the launcher restarts."
        >
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-foreground-subtle">
            <RefreshCw className="h-3 w-3" />
            On
          </span>
        </Row>
      </Card>
      <Card
        title="Support"
        description="Get help if something goes wrong."
        icon={<Link2 className="h-4 w-4" />}
      >
        <Row
          label="Ask the staff"
          hint="The fastest way to get an answer is our Discord. For a crash, attach the game log (Settings › Game › Game log)."
        >
          <button
            type="button"
            className={LINK_BUTTON}
            disabled={!DISCORD_INVITE_URL}
            onClick={() => void openDiscordInvite().catch(() => undefined)}
          >
            Open Discord
          </button>
        </Row>
        <Row label="Rules" hint="The full server rules.">
          <button type="button" className={LINK_BUTTON} onClick={() => navigate("/rules")}>
            Read
          </button>
        </Row>
      </Card>
      <Card
        title="Credits"
        description="Built with love by the Cursed Floors team."
        icon={<User2 className="h-4 w-4" />}
      >
        <div className="grid grid-cols-2 gap-3 p-6 sm:grid-cols-4">
          {CREDITS.map((c) => (
            <div
              key={c.name}
              className="flex flex-col items-center gap-2 rounded-[12px] border border-border bg-background/60 p-3 text-center"
            >
              <div
                aria-hidden="true"
                className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold text-white"
                style={{
                  background:
                    "linear-gradient(135deg, var(--color-accent) 0%, var(--color-accent-pressed) 100%)",
                }}
              >
                {c.name[0]}
              </div>
              <div className="text-xs font-semibold text-foreground">{c.name}</div>
              <div className="text-2xs uppercase tracking-wider text-foreground-muted">
                {c.role}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
