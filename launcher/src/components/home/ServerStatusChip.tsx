import { useState } from "react";
import { Wifi, WifiOff } from "lucide-react";
import { fetchServerStatus, type ServerStatus } from "../../lib/content";
import { formatIpcError } from "../../lib/errors";
import { usePolling } from "../../hooks/use-polling";

// LIVE server status chip in the hero. Polls the public /v1/server/status
// endpoint (SLP on the API side) every 20 s + once on mount, paused during
// a game (the launcher is minimised). Shows players online when the server
// answers, "Server offline" otherwise; the real failure cause is in the
// tooltip.
const POLL_MS = 20_000;

export function ServerStatusChip() {
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  usePolling(async (signal) => {
    try {
      const s = await fetchServerStatus();
      if (signal.aborted) return;
      setStatus(s ?? null);
      setFailure(s ? null : "Server status is unavailable outside the launcher.");
    } catch (err) {
      if (signal.aborted) return;
      setFailure(formatIpcError(err, "Server status unavailable"));
    }
  }, POLL_MS);

  const failed = failure !== null;
  const online = !!status?.online && !failed;
  const pending = !status && !failed;
  const label = (() => {
    // First poll in progress: don't wrongly show "offline".
    if (pending) return "Connecting…";
    if (failed || !status || !status.online) return "Server offline";
    const { online: on, max } = status.players;
    const who = on === 1 ? "player" : "players";
    return max > 0 ? `${on}/${max} online` : `${on} ${who} online`;
  })();

  const title = failed
    ? failure
    : [
        status?.version && `Server ${status.version}`,
        status?.latencyMs != null && `Latency ${status.latencyMs} ms`,
      ]
        .filter(Boolean)
        .join(" · ") || undefined;

  return (
    <span
      className="cf-home-hero-chip"
      title={title ?? undefined}
      style={online || pending ? undefined : { opacity: 0.7 }}
    >
      {online ? (
        <Wifi className="h-2.5 w-2.5" style={{ color: "var(--color-success)" }} />
      ) : (
        <WifiOff className="h-2.5 w-2.5" />
      )}
      {label}
    </span>
  );
}
