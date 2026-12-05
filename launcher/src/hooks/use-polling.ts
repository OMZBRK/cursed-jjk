import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { useGameStore } from "../stores/game-store";

// Clean periodic polling shared by the whole frontend:
//   - no overlap: the next tick is scheduled AFTER the previous one ends
//     (chained setTimeout, not setInterval);
//   - paused during a game session (pauseWhileGame, default): the launcher is
//     minimised, no point taking network/CPU from the game; when the session
//     ends a tick runs immediately (stale data). Only the cadence is paused:
//     the first load and trigger() still run;
//   - cancellation: an AbortSignal is passed to fn and aborted on stop or
//     pause; no tick runs after stop.
// fn should handle its own errors; escaped ones are only logged and polling
// continues.

export type PollFn = (signal: AbortSignal) => unknown;

export type PollingOptions = {
  /** False = polling stopped (default: true). */
  enabled?: boolean;
  /** Pause polling while a game session is running (default: true). */
  pauseWhileGame?: boolean;
  /** Run a first tick right away (default: true). */
  immediate?: boolean;
};

export type PollingHandle = {
  /** Permanently stops this poller. */
  stop: () => void;
  /** Runs a tick now (e.g. after a submit, even when paused) and resets the timer. */
  trigger: () => void;
};

/** Non-React version (modules, stores). usePolling builds on it. */
export function startPolling(
  fn: PollFn,
  intervalMs: number,
  { pauseWhileGame = true, immediate = true }: Omit<PollingOptions, "enabled"> = {},
): PollingHandle {
  let stopped = false;
  let paused = pauseWhileGame && useGameStore.getState().running;
  let timer: number | null = null;
  let controller: AbortController | null = null;
  let inFlight = false;
  let rerun = false;

  const clear = () => {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  };
  const schedule = () => {
    clear();
    if (!stopped && !paused) timer = window.setTimeout(() => void run(), intervalMs);
  };
  // force: explicit tick (first load, trigger()) that bypasses the pause;
  // only the periodic cadence is suspended during a session.
  let rerunForced = false;
  const run = async (force = false) => {
    timer = null;
    if (stopped || (paused && !force)) return;
    if (inFlight) {
      rerun = true;
      rerunForced = rerunForced || force;
      return;
    }
    inFlight = true;
    const ctrl = new AbortController();
    controller = ctrl;
    try {
      await fn(ctrl.signal);
    } catch (e) {
      if (!stopped && !ctrl.signal.aborted) console.warn("[polling] tick failed:", e);
    } finally {
      inFlight = false;
      controller = null;
    }
    if (rerun) {
      const forced = rerunForced;
      rerun = false;
      rerunForced = false;
      void run(forced);
    } else {
      schedule();
    }
  };

  const unsubscribe = pauseWhileGame
    ? useGameStore.subscribe((s, prev) => {
        if (s.running === prev.running) return;
        paused = s.running;
        if (paused) {
          clear();
          rerun = false;
          rerunForced = false;
          controller?.abort();
        } else {
          void run();
        }
      })
    : () => {};

  // The first load runs even during a session (launcher reopened via
  // Alt+Tab, onGameStart = "stay"); otherwise the screen would stay on its
  // loading indicator until the session ends.
  if (immediate) void run(true);
  else schedule();

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      clear();
      controller?.abort();
      unsubscribe();
    },
    trigger: () => {
      // Explicit action ("Retry", refresh after submit): runs even during a
      // session.
      if (stopped) return;
      clear();
      void run(true);
    },
  };
}

/**
 * Periodic polling in a component. `fn` is always the latest version (no
 * useCallback needed). Returns `trigger()` to force an immediate tick.
 *
 *   usePolling(async (signal) => { const s = await fetchStatus(); if (!signal.aborted) setStatus(s); }, 20_000);
 */
export function usePolling(
  fn: PollFn,
  intervalMs: number,
  { enabled = true, pauseWhileGame = true, immediate = true }: PollingOptions = {},
): () => void {
  const fnRef = useRef(fn);
  useLayoutEffect(() => {
    fnRef.current = fn;
  });
  const handleRef = useRef<PollingHandle | null>(null);

  useEffect(() => {
    if (!enabled || !(intervalMs > 0)) return;
    const handle = startPolling((signal) => fnRef.current(signal), intervalMs, {
      pauseWhileGame,
      immediate,
    });
    handleRef.current = handle;
    return () => {
      handle.stop();
      if (handleRef.current === handle) handleRef.current = null;
    };
  }, [enabled, intervalMs, pauseWhileGame, immediate]);

  return useCallback(() => handleRef.current?.trigger(), []);
}
