import { useEffect, useRef } from "react";
import { useTauriEvent } from "../../hooks/use-tauri-event";
import type { GameDiagnostic } from "../../lib/launcher";
import { useCrashStore } from "../../stores/crash-store";
import {
  isModDiagnostic,
  toSuspectedMod,
  useDiagnosticsStore,
} from "../../stores/diagnostics-store";
import { initGameStore, useGameRunning } from "../../stores/game-store";
import { useLaunchStore } from "../../stores/launch-store";
import { LogsPanel } from "../game-log/LogsPanel";

// Game event host, mounted once in the authenticated layout:
//   - wires the "game running" state and log collection (initGameStore,
//     ref-counted: a second call elsewhere stacks nothing);
//   - keeps the Play button phase (launch-store) in sync with the game, even
//     when home isn't shown (the updater reads it), plus the latest
//     prepare / download progress;
//   - turns `game:crashed` (unrequested non-zero JVM exit; "Stop game" doesn't
//     emit it) into a crash report, with the cause taken from diagnostics
//     received during the session;
//   - hosts the "Game log" panel (rendered only when open).
//
// Manual triggering in dev goes through window.__cursed (DevHelpers).

/** Diagnostics that explain a crash, most to least telling. Only these codes
 *  can be a cause: they signal what actually closes the game.
 *  SERVER_UNREACHABLE or MC_AUTH_INVALID ("Invalid session") are just a
 *  disconnect; the client keeps running, so keeping them would blame the
 *  next unrelated crash on them. */
const CAUSE_PRIORITY: readonly string[] = [
  "MC_CRASH_REPORT",
  "JVM_OUT_OF_MEMORY",
  "GPU_DRIVER_ISSUE",
  "JVM_MAIN_CLASS_NOT_FOUND",
  "MC_INVALID_UUID",
];

const DEFAULT_SUMMARY =
  "The game closed unexpectedly. The end of the log below usually shows the cause.";

/** Joins a diagnostic's message and hint as separate sentences. A crash
 *  report message often ends with the raw exception text ("… is null") and
 *  no full stop. Each part gets final punctuation and a line break separates
 *  them (the modal shows it; elsewhere it counts as a space). */
function joinSentences(parts: Array<string | null | undefined>): string {
  return parts
    .map((p) => (p ?? "").trim().replace(/[\s,;:]+$/, ""))
    .filter((p) => p.length > 0)
    .map((p) => (/[.!?…][»"')\]]*$/.test(p) ? p : `${p}.`))
    .join("\n");
}

export function CrashStub() {
  const openCrash = useCrashStore((s) => s.open);
  // Best non-mod cause seen during the current session.
  const causeRef = useRef<GameDiagnostic | null>(null);

  useEffect(() => initGameStore(), []);

  // Resync after a window reload mid-game: game-store re-reads the backend
  // state (launcher_game_status) and the phase follows.
  const running = useGameRunning();
  useEffect(() => {
    if (!running) return;
    const launch = useLaunchStore.getState();
    if (launch.phase !== "running") launch.setPhase("running");
  }, [running]);

  // Play button phase follows the game. Driven by the events themselves (not
  // game-store): the phase can be "running" without the store knowing
  // (window reloaded mid-game, see PlayButton).
  useTauriEvent("game:started", () => {
    causeRef.current = null;
    const launch = useLaunchStore.getState();
    launch.setPhase("running");
    launch.setLaunchProgress(null);
    launch.setDownloadProgress(null);
  });
  useTauriEvent("game:exited", () => {
    const launch = useLaunchStore.getState();
    if (launch.phase === "running" || launch.phase === "launching") launch.setPhase("ready");
    launch.setLaunchProgress(null);
    launch.setDownloadProgress(null);
  });

  // Prepare and download progress, kept in launch-store even when home
  // (PlayButton) isn't shown.
  useTauriEvent("launch:progress", (p) => useLaunchStore.getState().setLaunchProgress(p));
  useTauriEvent("manifest:progress", (p) => useLaunchStore.getState().setDownloadProgress(p));

  // Tracks the latest mod-related diagnostic (version mismatch, Fabric
  // resolution failure) and the most telling other cause. Read at crash time
  // (no stale closure).
  useTauriEvent("game:diagnostic", (d) => {
    if (!d?.code) return;
    if (isModDiagnostic(d.code)) {
      useDiagnosticsStore.getState().setModDiagnostic(d);
      return;
    }
    if (d.severity === "warning") return;
    const rank = CAUSE_PRIORITY.indexOf(d.code);
    if (rank < 0) return;
    const current = causeRef.current;
    if (!current || rank <= CAUSE_PRIORITY.indexOf(current.code)) causeRef.current = d;
  });

  useTauriEvent("game:crashed", (c) => {
    const modDiag = useDiagnosticsStore.getState().lastModDiagnostic;
    const cause = causeRef.current;
    const summary = (cause && joinSentences([cause.message, cause.hint])) || DEFAULT_SUMMARY;
    const details = cause?.details?.trim() || null;
    const tail = typeof c?.stderrTail === "string" ? c.stderrTail : "";
    openCrash({
      exitCode: typeof c?.exitCode === "number" ? c.exitCode : null,
      summary,
      // Raw log line (a crash report's exception), shown separately under the
      // summary unless the message already quotes it (older backends repeated
      // the exception in MC_CRASH_REPORT).
      details: details && cause && !cause.message.includes(details) ? details : null,
      suspectedMod: modDiag ? toSuspectedMod(modDiag) : null,
      logPath: c?.stderrPath || null,
      stderrTail: tail.trim().length > 0 ? tail : null,
    });
  });

  return <LogsPanel />;
}
