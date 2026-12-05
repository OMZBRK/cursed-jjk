import pkg from "../../../package.json";
import { useLaunchStore } from "../../stores/launch-store";
import { useGameRunning } from "../../stores/game-store";
import { useNetworkStore } from "../../stores/network-store";
import { useMcVersion } from "../../hooks/use-mc-version";

// Bottom status strip (MMO client style): client state on the left, build
// info and API link on the right. Reads stores only, no polling of its own.
export function StatusBar() {
  const phase = useLaunchStore((s) => s.phase);
  const progress = useLaunchStore((s) => s.progress);
  const running = useGameRunning();
  const net = useNetworkStore((s) => s.status);
  const mc = useMcVersion();

  const client = running
    ? "In game"
    : phase === "downloading"
      ? `Downloading ${Math.round(progress)}%`
      : phase === "launching"
        ? "Preparing the game"
        : phase === "checking"
          ? "Checking files"
          : phase === "blocked"
            ? "Launcher update required"
            : "Ready";
  const busy = running || phase === "downloading" || phase === "launching" || phase === "checking";

  return (
    <footer className="cf-statusbar">
      <span className="cf-statusbar-item" data-busy={busy || undefined}>
        <i aria-hidden />
        Client · {client}
      </span>
      <span className="cf-statusbar-spacer" />
      <span className="cf-statusbar-item">Minecraft {mc} · Fabric</span>
      <span className="cf-statusbar-item" data-net={net}>
        API · {net === "online" ? "connected" : net === "offline" ? "unreachable" : "checking"}
      </span>
      <span className="cf-statusbar-item">v{pkg.version}</span>
    </footer>
  );
}
