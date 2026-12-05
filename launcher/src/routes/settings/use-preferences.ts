import { useCallback, useEffect, useRef, useState } from "react";
import { getPrefs, setPrefs, type Preferences } from "../../lib/prefs";
import { formatIpcError } from "../../lib/errors";

// Read/write game preferences (prefs.json on the Rust side) for the Game tab:
//   - writes are serialised (one at a time, always with the latest value), so
//     two quick clicks can't land out of order and overwrite the newer one;
//   - the RAM slider is debounced (debounceMs) instead of writing on every
//     pixel; a pending write still goes out on unmount;
//   - a failed write doesn't blank the tab: real message + "Retry", settings
//     stay visible.

export type SaveState = "idle" | "saving" | "saved";

export type PreferencesEditor = {
  prefs: Preferences | null;
  loadError: string | null;
  loading: boolean;
  saveState: SaveState;
  saveError: string | null;
  reload: () => void;
  update: (patch: Partial<Preferences>, opts?: { debounceMs?: number }) => void;
  retrySave: () => void;
};

export function usePreferences(): PreferencesEditor {
  const [prefs, setPrefsState] = useState<Preferences | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);

  const mounted = useRef(false);
  const latest = useRef<Preferences | null>(null);
  const debounce = useRef<number | null>(null);
  const savedTimer = useRef<number | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const p = await getPrefs();
      if (!mounted.current) return;
      latest.current = p;
      setPrefsState(p);
    } catch (err) {
      // No context here: prefs_get / prefs_set already carry it.
      if (mounted.current) setLoadError(formatIpcError(err));
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  // A write sends the latest value at the time it runs; writes are chained in
  // `queue` (never two prefs_set in parallel).
  const persist = useCallback(() => {
    if (debounce.current !== null) {
      window.clearTimeout(debounce.current);
      debounce.current = null;
    }
    pending.current += 1;
    if (mounted.current) {
      setSaveState("saving");
      setSaveError(null);
    }
    queue.current = queue.current.then(async () => {
      const value = latest.current;
      let error: unknown = null;
      try {
        if (value) await setPrefs(value);
      } catch (err) {
        error = err;
      }
      pending.current -= 1;
      if (!mounted.current) return;
      if (error !== null) {
        setSaveState("idle");
        setSaveError(formatIpcError(error));
      } else if (pending.current === 0) {
        setSaveState("saved");
        if (savedTimer.current !== null) window.clearTimeout(savedTimer.current);
        savedTimer.current = window.setTimeout(() => {
          if (mounted.current) setSaveState("idle");
        }, 1500);
      }
    });
  }, []);

  const update = useCallback(
    (patch: Partial<Preferences>, opts?: { debounceMs?: number }) => {
      const current = latest.current;
      if (!current) return;
      const next = { ...current, ...patch };
      latest.current = next;
      setPrefsState(next);
      const delay = opts?.debounceMs ?? 0;
      if (delay > 0) {
        if (debounce.current !== null) window.clearTimeout(debounce.current);
        debounce.current = window.setTimeout(persist, delay);
      } else {
        persist();
      }
    },
    [persist],
  );

  useEffect(() => {
    mounted.current = true;
    void load();
    return () => {
      mounted.current = false;
      if (savedTimer.current !== null) window.clearTimeout(savedTimer.current);
      // Change still pending (slider released just before leaving the tab):
      // write it anyway.
      if (debounce.current !== null) persist();
    };
  }, [load, persist]);

  return {
    prefs,
    loadError,
    loading,
    saveState,
    saveError,
    reload: () => void load(),
    update,
    retrySave: persist,
  };
}
