import { useEffect, useState } from "react";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import { useUpdateStore } from "../stores/update-store";
import { useLaunchStore } from "../stores/launch-store";
import { useGameStore } from "../stores/game-store";
import { formatIpcError } from "../lib/errors";

// Poll every 30 min. The check fails silently if the endpoint is down (dev
// without a server, network outage); polling continues and picks up the
// update once the API answers again.
const CHECK_INTERVAL_MS = 30 * 60 * 1000;

export type UpdaterState =
  | { kind: "idle" }
  | { kind: "available"; update: Update }
  | { kind: "downloading"; update: Update; progress: number; downloaded: number; total: number }
  | { kind: "installing"; update: Update }
  | { kind: "error"; message: string };

export type UseUpdater = {
  state: UpdaterState;
  install: () => Promise<void>;
  /** Resets to idle and silences this version for 24 h (logo pulse kept). */
  postpone: () => void;
  /** Silences the offered version until a newer one ships. */
  ignoreVersion: () => void;
};

// The user's choice on the modal is persisted so it doesn't come back on every
// start or every 30-min poll:
//   - "Later"          : silence this version for SNOOZE_MS;
//   - "Skip version"   : silence until a newer version ships.
// Either way the sidebar logo pulse stays as a gentle reminder.
/** Updater plugin errors (tauri-plugin-updater) turned into a readable
 *  sentence; the raw text is appended for staff. */
function describeUpdaterError(err: unknown, context?: string): string {
  const raw = (err instanceof Error ? err.message : typeof err === "string" ? err : "").trim();
  const known: [RegExp, string][] = [
    [/signature|minisign|public key/i, "The update signature is invalid: don't install it and tell the staff."],
    [/platform .* not found|platforms/i, "No update has been published for this system: tell the staff."],
    [/status:?\s*404|not found/i, "The update file wasn't found on the Cursed Floors server: try again later."],
    [/status:?\s*5\d\d/i, "The update server is having trouble: try again later."],
    [/timed? ?out|timeout/i, "The update server is taking too long to respond: check your connection and try again."],
    [/error sending request|connect|dns|network|tcp|tls|certificate/i, "Couldn't reach the update server: check your connection and try again."],
    // "accès refusé" matches French-locale Windows error text.
    [/access is denied|accès refusé|permission|os error 5(?!\d)/i, "Windows blocked the install (access denied): close the game, make sure your antivirus isn't blocking the launcher, then try again."],
  ];
  const hit = known.find(([re]) => re.test(raw));
  if (!hit) return formatIpcError(err, context);
  const ctx = context ? `${context}. ` : "";
  return `${ctx}${hit[1]}${raw ? ` (${raw.length > 160 ? `${raw.slice(0, 159)}…` : raw})` : ""}`;
}

const SNOOZE_KEY = "cursed:updater:snooze"; // JSON { version, until }
const IGNORED_VERSION_KEY = "cursed:updater:ignored-version";
const SNOOZE_MS = 24 * 60 * 60 * 1000;

function isSilenced(version: string): boolean {
  try {
    if (localStorage.getItem(IGNORED_VERSION_KEY) === version) return true;
    const raw = localStorage.getItem(SNOOZE_KEY);
    if (!raw) return false;
    const snooze = JSON.parse(raw) as { version?: string; until?: number };
    return snooze.version === version && (snooze.until ?? 0) > Date.now();
  } catch {
    return false;
  }
}

function silence(version: string, mode: "snooze" | "ignore"): void {
  try {
    if (mode === "ignore") {
      localStorage.setItem(IGNORED_VERSION_KEY, version);
    } else {
      localStorage.setItem(
        SNOOZE_KEY,
        JSON.stringify({ version, until: Date.now() + SNOOZE_MS }),
      );
    }
  } catch {
    // localStorage unavailable: the modal will come back on the next poll.
  }
}

// Remember the version already announced via OS notification so we don't
// spam the user on every 30-min poll for the same release.
const NOTIFIED_VERSION_KEY = "cursed:updater:notified-version";

async function maybeNotifyOs(update: Update): Promise<void> {
  try {
    const lastNotified = localStorage.getItem(NOTIFIED_VERSION_KEY);
    if (lastNotified === update.version) return; // already announced

    let granted = await isPermissionGranted();
    if (!granted) {
      const perm = await requestPermission();
      granted = perm === "granted";
    }
    if (!granted) return;

    sendNotification({
      title: "Cursed Floors Launcher",
      body: `Update available: ${update.version}\nA new launcher version is ready to install.`,
    });
    localStorage.setItem(NOTIFIED_VERSION_KEY, update.version);
  } catch (err) {
    // Non-blocking OS notification. The in-app UpdateModal already covers it;
    // this is a bonus for users with the launcher in the background.
    console.warn("[updater] notif OS skipped:", err);
  }
}

export function useUpdater(): UseUpdater {
  const [state, setState] = useState<UpdaterState>({ kind: "idle" });
  const setAvailable = useUpdateStore((s) => s.setAvailable);
  const setIgnored = useUpdateStore((s) => s.setIgnored);
  const openNonce = useUpdateStore((s) => s.openNonce);

  useEffect(() => {
    let cancelled = false;
    async function poll() {
      try {
        const update = await check();
        if (cancelled) return;
        if (!update) {
          // Already up to date (204): turn off any lingering pulse.
          setAvailable(false);
          return;
        }
        setAvailable(true);
        // Version snoozed/skipped, or game running: no modal, the logo pulse
        // is enough. The next poll will retry.
        const inGame =
          useGameStore.getState().running || useLaunchStore.getState().phase === "running";
        if (isSilenced(update.version) || inGame) {
          setIgnored(true);
          return;
        }
        // If the user is mid download/install, do NOT reset their state —
        // polling is passive.
        setState((current) => {
          if (current.kind === "downloading" || current.kind === "installing") {
            return current;
          }
          return { kind: "available", update };
        });
        // Native OS notification (Windows toast). Idempotent via
        // localStorage: one notification per version.
        void maybeNotifyOs(update);
      } catch (err) {
        // No error toast — silent retry on the next interval.
        console.warn("[updater] check failed:", err);
      }
    }
    void poll();
    const t = window.setInterval(poll, CHECK_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(t);
    };
  }, [setAvailable, setIgnored]);

  // Explicit reopen (logo click): ignore the silence.
  useEffect(() => {
    if (openNonce === 0) return;
    let cancelled = false;
    void check()
      .then((update) => {
        if (cancelled) return;
        if (!update) {
          setAvailable(false);
          return;
        }
        setState((current) =>
          current.kind === "idle" ? { kind: "available", update } : current,
        );
      })
      .catch((err) => console.warn("[updater] reopen check failed:", err));
    return () => {
      cancelled = true;
    };
  }, [openNonce, setAvailable]);

  async function install(): Promise<void> {
    // Get the Update object to install:
    //   - from "available"/"downloading": reuse the one we hold.
    //   - from "error" (retry after a network drop): the previous object may
    //     be in a bad state, so re-check() to start clean.
    let update: Update | null = null;
    if (state.kind === "available" || state.kind === "downloading") {
      update = state.update;
    } else if (state.kind === "error") {
      try {
        update = await check();
      } catch (err) {
        setState({ kind: "error", message: describeUpdaterError(err, "Update check failed") });
        return;
      }
      if (!update) {
        // Nothing left to install (up to date, or the update was pulled).
        setState({ kind: "idle" });
        return;
      }
    }
    if (!update) return;
    setState({ kind: "downloading", update, progress: 0, downloaded: 0, total: 0 });
    try {
      let downloaded = 0;
      let total = 0;
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") {
          total = event.data.contentLength ?? 0;
          setState({ kind: "downloading", update, progress: 0, downloaded: 0, total });
        } else if (event.event === "Progress") {
          downloaded += event.data.chunkLength;
          const progress = total > 0 ? downloaded / total : 0;
          setState({ kind: "downloading", update, progress, downloaded, total });
        } else if (event.event === "Finished") {
          setState({ kind: "installing", update });
        }
      });
      // Install finished — relaunch. This never returns (relaunch exits the
      // current process).
      await relaunch();
    } catch (err) {
      setState({ kind: "error", message: describeUpdaterError(err, "Update failed") });
    }
  }

  function currentVersion(): string | null {
    if (state.kind === "idle" || state.kind === "error") return null;
    return state.update.version;
  }

  function postpone(): void {
    const v = currentVersion();
    if (v) silence(v, "snooze");
    setState({ kind: "idle" });
    setIgnored(true);
  }

  function ignoreVersion(): void {
    // From "error" we no longer hold the Update object: re-check to find
    // the version to skip.
    const v = currentVersion();
    if (v) {
      silence(v, "ignore");
    } else {
      void check()
        .then((u) => u && silence(u.version, "ignore"))
        .catch(() => {});
    }
    setState({ kind: "idle" });
    setIgnored(true);
  }

  return { state, install, postpone, ignoreVersion };
}
