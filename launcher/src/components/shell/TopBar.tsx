import { useLocation } from "react-router";
import { useServerStatus } from "../../hooks/use-server-status";
import { useAuthStore } from "../../stores/auth-store";

// Top bar: section title on the left, live shard status in
// the middle-right. The window controls (App.tsx) sit in the reserved slot
// on the far right; the bar itself is a drag region.

const SECTIONS: { prefix: string; title: string }[] = [
  { prefix: "/home", title: "Home" },
  { prefix: "/patchnotes", title: "Patch notes" },
  { prefix: "/rules", title: "Rules" },
  { prefix: "/mods", title: "Mods" },
  { prefix: "/docs", title: "Guide" },
  { prefix: "/settings", title: "Settings" },
  { prefix: "/shop", title: "Shop" },
];

export function TopBar() {
  const { pathname } = useLocation();
  const section = SECTIONS.find((s) => pathname.startsWith(s.prefix)) ?? SECTIONS[0];
  const { status, pending, online, failure } = useServerStatus();
  const user = useAuthStore((s) => s.user);

  const label = pending
    ? "Connecting"
    : online && status
      ? `${status.players.online}${status.players.max ? ` / ${status.players.max}` : ""} online`
      : "Offline";

  return (
    <header className="cf-topbar drag-region">
      <div className="cf-topbar-title">
        <span>{section.title}</span>
      </div>
      <div className="cf-topbar-right no-drag">
        <span
          className="cf-shard"
          data-state={pending ? "pending" : online ? "online" : "offline"}
          title={failure ?? (status?.latencyMs != null ? `Latency ${status.latencyMs} ms` : undefined)}
        >
          <i aria-hidden />
          <b>Kyoto shard</b>
          <span>{label}</span>
          {online && status?.latencyMs != null && <em>{status.latencyMs} ms</em>}
        </span>
        {user && (
          <span className="cf-topbar-user">
            <span className="cf-topbar-user-name">{user.displayName ?? user.minecraftUsername}</span>
            <span className="cf-topbar-user-grade">{user.role === "PLAYER" ? "Grade 4" : user.role === "STAFF" ? "Staff" : "Admin"}</span>
          </span>
        )}
      </div>
    </header>
  );
}
