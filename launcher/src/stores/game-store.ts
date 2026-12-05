import { create } from "zustand";
import { onTauriEvent, type UnlistenFn } from "../lib/tauri";
import { getGameStatus } from "../lib/launcher";
import { initLogsFeed } from "./logs-store";

// "Game running" state shared across the frontend. Fed only by backend events
// (game:started / game:window-ready / game:exited / game:crashed) via
// initGameStore(), called once from the authenticated layout. Mainly used to
// pause periodic polls (usePolling) while Minecraft runs: the launcher is
// minimised and every request would take bandwidth and CPU from the game.

type GameStoreState = {
  /** True from game:started until game:exited / game:crashed. */
  running: boolean;
  /** True once the Minecraft window is actually open. */
  windowReady: boolean;
  /** Running JVM PID, otherwise null. */
  pid: number | null;
  /** Timestamp (ms) of the last game:started. */
  startedAt: number | null;
  /** Exit code of the last session (-1 if unreadable), null before. */
  lastExitCode: number | null;
};

export const useGameStore = create<GameStoreState>(() => ({
  running: false,
  windowReady: false,
  pid: null,
  startedAt: null,
  lastExitCode: null,
}));

/** True while a game session is running. */
export function useGameRunning(): boolean {
  return useGameStore((s) => s.running);
}

/** True once the Minecraft window is open (loading screen done). */
export function useGameWindowReady(): boolean {
  return useGameStore((s) => s.windowReady);
}

// User counter: initGameStore() can be called several times (StrictMode
// remounts effects in dev, logout/login remounts the layout) without ever
// stacking listeners.
let users = 0;
let teardown: (() => void) | null = null;

function subscribe(): () => void {
  let cancelled = false;
  const unlistens: UnlistenFn[] = [];
  const keep = (p: Promise<UnlistenFn>) =>
    p
      .then((fn) => (cancelled ? fn() : unlistens.push(fn)))
      .catch((e: unknown) => console.warn("[game-store] listen failed:", e));

  // An event received after subscribing is fresher than the resync.
  let eventSeen = false;
  const ended = (code: number | null) =>
    useGameStore.setState((s) => ({
      running: false,
      windowReady: false,
      pid: null,
      lastExitCode: code ?? s.lastExitCode,
    }));

  keep(
    onTauriEvent("game:started", (g) => {
      eventSeen = true;
      useGameStore.setState({
        running: true,
        windowReady: false,
        pid: g?.pid ?? null,
        startedAt: Date.now(),
      });
    }),
  );
  keep(
    onTauriEvent("game:window-ready", () => {
      eventSeen = true;
      useGameStore.setState({ running: true, windowReady: true });
    }),
  );
  keep(
    onTauriEvent("game:exited", (code) => {
      eventSeen = true;
      ended(typeof code === "number" ? code : null);
    }),
  );
  keep(
    onTauriEvent("game:crashed", (c) => {
      eventSeen = true;
      ended(c?.exitCode ?? null);
    }),
  );

  // WebView reloaded mid-game, or layout remounted after a session ended
  // while unmounted (sign-out, account switch): events emitted meanwhile are
  // lost, so re-read the backend state both ways (an event arriving
  // meanwhile takes priority).
  void getGameStatus()
    .then((st) => {
      if (cancelled || eventSeen || !st) return;
      const local = useGameStore.getState().running;
      if (st.running) {
        if (!local) useGameStore.setState({ running: true, windowReady: true, pid: st.pid ?? null });
      } else if (local) {
        ended(null);
      }
    })
    .catch((e: unknown) => console.warn("[game-store] could not read game status:", e));

  return () => {
    cancelled = true;
    for (const fn of unlistens.splice(0)) fn();
  };
}

/**
 * Wires the store to game events. Call once from the authenticated layout:
 * `useEffect(() => initGameStore(), [])`. Returns the release function (the
 * last user removes the listeners). Also starts game log collection
 * (stores/logs-store.ts).
 */
export function initGameStore(): () => void {
  users += 1;
  if (users === 1) {
    const stopGame = subscribe();
    const stopLogs = initLogsFeed();
    teardown = () => {
      stopGame();
      stopLogs();
      // Nobody listens to game:exited anymore: don't keep an "in game" flag
      // that might never clear. The next mount's resync restores it if a
      // game is really running.
      useGameStore.setState({ running: false, windowReady: false, pid: null });
    };
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    users -= 1;
    if (users === 0 && teardown) {
      teardown();
      teardown = null;
    }
  };
}
