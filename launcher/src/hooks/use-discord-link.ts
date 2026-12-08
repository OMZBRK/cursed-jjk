import { useCallback, useEffect, useRef, useState } from "react";
import { refreshMe, startDiscordLink } from "../lib/auth";
import { formatIpcError } from "../lib/errors";
import { useAuthStore } from "../stores/auth-store";
import { startPolling, type PollingHandle } from "./use-polling";

// Shared Discord linking (home screen + Settings > Connections).
// `discord_link_start` (Rust) opens the browser; completion is detected by
// polling `auth_me` until the API reports `discord` (startPolling: no overlap;
// no in-game pause, since the wait is user-started and time-boxed).

const POLL_MS = 2500;
const POLL_TIMEOUT_MS = 5 * 60_000;

export function useDiscordLink() {
  const setUser = useAuthStore((s) => s.setUser);
  const [linking, setLinking] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<PollingHandle | null>(null);

  const stopWaiting = useCallback(() => {
    pollRef.current?.stop();
    pollRef.current = null;
  }, []);

  useEffect(() => stopWaiting, [stopWaiting]);

  const startWaiting = useCallback(() => {
    stopWaiting();
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    const handle = startPolling(
      async () => {
        try {
          const fresh = await refreshMe();
          if (handle !== pollRef.current) return;
          if (fresh?.discord) {
            setUser(fresh);
            stopWaiting();
            setWaiting(false);
            return;
          }
        } catch {
          // Network hiccup: retry on the next tick.
        }
        if (handle === pollRef.current && Date.now() >= deadline) {
          stopWaiting();
          setWaiting(false);
          setError("No link detected after 5 min. If you authorised it on Discord, try again.");
        }
      },
      POLL_MS,
      // User-started wait capped at 5 min: keeps going even while the game
      // runs (otherwise linking would never complete in-game).
      { immediate: false, pauseWhileGame: false },
    );
    pollRef.current = handle;
  }, [setUser, stopWaiting]);

  /** Opens the Discord page and starts waiting. */
  const link = useCallback(async () => {
    setError(null);
    setLinking(true);
    try {
      await startDiscordLink();
      setWaiting(true);
      startWaiting();
    } catch (err) {
      setError(formatIpcError(err, "Couldn't open the Discord page"));
    } finally {
      setLinking(false);
    }
  }, [startWaiting]);

  /** Reopens the Discord page without restarting the wait. */
  const reopen = useCallback(async () => {
    try {
      await startDiscordLink();
    } catch (err) {
      setError(formatIpcError(err, "Couldn't open the Discord page"));
    }
  }, []);

  const cancel = useCallback(() => {
    stopWaiting();
    setWaiting(false);
  }, [stopWaiting]);

  /** Immediate check ("Refresh" button). */
  const refreshNow = useCallback(async () => {
    setError(null);
    try {
      const fresh = await refreshMe();
      setUser(fresh);
      if (fresh?.discord) cancel();
    } catch (err) {
      setError(formatIpcError(err, "Couldn't check the Discord link"));
    }
  }, [cancel, setUser]);

  return { linking, waiting, error, setError, link, reopen, cancel, refreshNow };
}
