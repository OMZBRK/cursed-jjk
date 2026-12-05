import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { AlertTriangle, Download, Lock, LogIn, Play, RefreshCw, Square, X } from "lucide-react";
import { LiquidProgress } from "./LiquidProgress";
import { Modal } from "../system/Modal";
import { useLaunchStore } from "../../stores/launch-store";
import { useAuthStore } from "../../stores/auth-store";
import { useDiagnosticsStore } from "../../stores/diagnostics-store";
import { useGameRunning, useGameStore, useGameWindowReady } from "../../stores/game-store";
import { useUpdateStore } from "../../stores/update-store";
import { logout } from "../../lib/auth";
import { formatIpcError, ipcErrorKind } from "../../lib/errors";
import { applyUpdate, checkUpdate, launchGame, stopGame, type UpdatePreview } from "../../lib/launcher";

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]";

/** Safety net: if `game:started` never arrives after a successful launch
 *  (lost event), the button doesn't stay stuck on "Preparing". */
const STARTED_EVENT_GRACE_MS = 5_000;

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

const BUSY_PHASES = new Set(["blocked", "running", "launching", "downloading", "checking"]);

/** Error shown under the button, with its IPC `kind` (null if not an IPC
 *  error): it decides the error box's action button. */
type ShownError = { message: string; kind: string | null };

const shownError = (err: unknown): ShownError => ({
  message: formatIpcError(err),
  kind: ipcErrorKind(err),
});

/** Errors fixed by signing in again: the box offers "Sign in again". */
const RELOGIN_KINDS = new Set([
  "mc_session_expired",
  "stored_credentials_expired",
  "not_authenticated",
  "session_expired",
  "unauthorized",
]);

// The player can leave Home during a long preparation (first launch,
// download): the call keeps running in Rust, but this button unmounts. Its
// outcome then goes through the launch-store (phase) and this pending
// error, picked up by the next button instance.
let stashedError: ShownError | null = null;
function takeStashedError(): ShownError | null {
  const e = stashedError;
  stashedError = null;
  return e;
}

// Sequence number of the latest check, across all instances: only the most
// recent decides the phase. A check whose button unmounted (player went to
// Settings) still concludes it, otherwise the phase would stay "checking"
// and lock game maintenance.
let lastCheckSeq = 0;

export function PlayButton() {
  const phase = useLaunchStore((s) => s.phase);
  const setPhase = useLaunchStore((s) => s.setPhase);
  const relaunchNonce = useLaunchStore((s) => s.relaunchNonce);
  const demoProgress = useLaunchStore((s) => s.demoProgress);
  // Latest progress packets, held by the launch-store (filled by CrashStub):
  // they survive leaving Home and coming back.
  const progress = useLaunchStore((s) => s.downloadProgress);
  const launch = useLaunchStore((s) => s.launchProgress);
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();
  const gameRunning = useGameRunning();
  const windowReady = useGameWindowReady();

  const [preview, setPreview] = useState<UpdatePreview | null>(null);
  const [error, setError] = useState<ShownError | null>(null);
  // Tells "the check failed" (network, session, API: the button becomes
  // "Retry") apart from the real "launcher too old" block.
  const [checkFailed, setCheckFailed] = useState(false);
  const [stopConfirm, setStopConfirm] = useState(false);
  const [stopping, setStopping] = useState(false);

  const hasUpdate = !!preview && preview.plan.length > 0;

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Game in progress: game-store state (backend events), or "running" phase
  // (e.g. backend answers already_running after a window reload, when the
  // store lost track of the game).
  const isRunning = gameRunning || phase === "running";

  // Pre-check: manifest, signature, diff. This is what tells "Play" from
  // "Update". During a game it runs silently (the phase follows the game,
  // the backend skips the purge).
  const runCheck = useCallback(async (keepError = false) => {
    const seq = ++lastCheckSeq;
    const inGame = () => useGameStore.getState().running || useLaunchStore.getState().phase === "running";
    // Button unmounted: only touch the phase if it still belongs to this
    // check (nothing else took it over meanwhile).
    const conclude = (next: "idle" | "ready" | "blocked") => {
      if (mounted.current || useLaunchStore.getState().phase === "checking") setPhase(next);
    };
    if (!inGame()) setPhase("checking");
    if (!keepError) setError(null);
    setCheckFailed(false);
    try {
      const p = await checkUpdate();
      if (seq !== lastCheckSeq) return;
      if (mounted.current) setPreview(p ?? null);
      if (inGame()) return;
      if (!p) conclude("idle");
      else if (p.launcherOutdated) conclude("blocked");
      else conclude(p.plan.length === 0 ? "ready" : "idle");
    } catch (err) {
      if (seq !== lastCheckSeq || inGame()) return;
      if (mounted.current) {
        setError(shownError(err));
        setCheckFailed(true);
      }
      conclude("idle");
    }
  }, [setPhase]);

  // Mount: run the check, unless a preparation started by a previous
  // instance is still running (don't overwrite its phase).
  useEffect(() => {
    const stashed = takeStashedError();
    if (stashed) setError(stashed);
    const ph = useLaunchStore.getState().phase;
    if (ph === "launching" || ph === "downloading") return;
    void runCheck(!!stashed);
  }, [runCheck]);

  // End of a preparation tracked by a previous instance: pick up its error
  // if any and re-run the check (no preview here).
  const prevPhase = useRef(phase);
  useEffect(() => {
    const was = prevPhase.current;
    prevPhase.current = phase;
    if ((was !== "launching" && was !== "downloading") || (phase !== "idle" && phase !== "ready")) {
      return;
    }
    const stashed = takeStashedError();
    if (stashed) setError(stashed);
    if (!preview) void runCheck(!!stashed);
  }, [phase, preview, runCheck]);

  // Game start / end. The phase itself is owned by CrashStub (always
  // mounted); here we clean up the display and, at the end, re-run the
  // check: the manifest may have changed during the game.
  const wasRunning = useRef(isRunning);
  useEffect(() => {
    if (isRunning) {
      useLaunchStore.getState().setLaunchProgress(null);
    } else if (wasRunning.current) {
      setStopConfirm(false);
      setStopping(false);
      void runCheck();
    }
    wasRunning.current = isRunning;
  }, [isRunning, runCheck]);

  // Relaunch requested from outside (crash modal's "Relaunch" button, which
  // returns to Home): requestRelaunch() bumps relaunchNonce, and any
  // non-zero value is a pending request. It's CONSUMED in the store (reset
  // to 0) right before the click, not tracked in a local ref: StrictMode's
  // double effects, a Home remount or a re-render only see an already
  // consumed request and never relaunch the game on their own. A running
  // check or download is awaited (the effect re-runs on every phase
  // change), then we click exactly once.
  const handleClickRef = useRef<() => Promise<void>>(async () => {});
  const tryPendingRelaunch = useCallback(() => {
    const store = useLaunchStore.getState();
    if (store.relaunchNonce === 0) return;
    const ph = store.phase;
    if (ph === "checking" || ph === "downloading" || ph === "launching") return;
    useLaunchStore.setState({ relaunchNonce: 0 });
    void handleClickRef.current();
  }, []);

  useEffect(() => {
    tryPendingRelaunch();
  }, [relaunchNonce, phase, tryPendingRelaunch]);

  async function handleClick() {
    if (useGameStore.getState().running || BUSY_PHASES.has(useLaunchStore.getState().phase)) return;
    if (checkFailed || !preview) {
      await runCheck();
      return;
    }
    setError(null);
    // New game: forget the previous game's mod diagnostic so it isn't
    // wrongly linked to a crash of this one.
    useDiagnosticsStore.getState().clear();

    if (preview.plan.length === 0) {
      // The game is prepared (Java, libraries, assets, Fabric) BEFORE it
      // starts: "launching" phase with step progress.
      useLaunchStore.getState().setLaunchProgress(null);
      setPhase("launching");
      try {
        await launchGame();
        window.setTimeout(() => {
          if (
            useLaunchStore.getState().phase === "launching" &&
            !useGameStore.getState().running
          ) {
            useLaunchStore.getState().setPhase("ready");
          }
        }, STARTED_EVENT_GRACE_MS);
      } catch (err) {
        const shown = shownError(err);
        const store = useLaunchStore.getState();
        if (shown.kind === "already_running") {
          // The backend already has a game (window reloaded mid-game): show
          // the "in game" state so it can be stopped.
          store.setPhase("running");
        } else if (!useGameStore.getState().running && store.phase === "launching") {
          store.setPhase("ready");
        }
        store.setLaunchProgress(null);
        if (!mounted.current) {
          stashedError = shown;
          return;
        }
        setError(shown);
      }
      return;
    }

    setPhase("downloading");
    useLaunchStore.getState().setDownloadProgress(null);
    try {
      const result = await applyUpdate();
      if (result?.kind === "launcher_outdated") {
        const outdated: ShownError = {
          message: `Your launcher (v${result.current}) is too old: version ${result.required} or later is required to play. Install the launcher update, then try again.`,
          kind: null,
        };
        useLaunchStore.getState().setPhase("blocked");
        if (mounted.current) setError(outdated);
        else stashedError = outdated;
        return;
      }
      if (!mounted.current) {
        // The next instance will re-run the check (see prevPhase).
        useLaunchStore.getState().setPhase("idle");
        return;
      }
      await runCheck();
    } catch (err) {
      const shown = shownError(err);
      useLaunchStore.getState().setPhase("idle");
      if (mounted.current) setError(shown);
      else stashedError = shown;
    }
  }
  handleClickRef.current = handleClick;

  // "Sign in again": same exit as the user menu (log out, then the login
  // screen), without the player having to look for it.
  async function relogin() {
    try {
      await logout();
    } catch (err) {
      console.warn("[play] logout failed:", err);
    } finally {
      setSession(null);
      navigate("/login", { replace: true });
    }
  }

  async function confirmStop() {
    setStopping(true);
    setError(null);
    try {
      // Returns once the process has really exited (10 s max); game:exited
      // follows and resets the button to "Play".
      await stopGame();
      if (mounted.current) setStopConfirm(false);
    } catch (err) {
      if (!mounted.current) return;
      setStopConfirm(false);
      if (ipcErrorKind(err) === "not_running") {
        // Already closed (or out-of-sync state): back to normal.
        if (useLaunchStore.getState().phase === "running") setPhase("ready");
        void runCheck();
      } else {
        setError(shownError(err));
      }
    } finally {
      if (mounted.current) setStopping(false);
    }
  }

  const isBlocked = phase === "blocked";
  const isDownloading = phase === "downloading";
  const isLaunching = phase === "launching" && !isRunning;
  const isChecking = phase === "checking" && !isRunning;

  const percent = progress
    ? Math.min(
        100,
        Math.round((progress.bytesDownloaded / Math.max(progress.bytesTotal, 1)) * 100),
      )
    : 0;

  // % of the assets step (the only one with sub-progress). null for the
  // other steps -> the bar sits at mid-step without a fixed value.
  const launchPercent =
    launch && launch.total
      ? Math.min(100, Math.round(((launch.current ?? 0) / Math.max(launch.total, 1)) * 100))
      : null;

  // Overall launch progress for the liquid bar: each step weighs
  // 1/totalSteps. Only the assets step has sub-progress: it first announces
  // itself with current=0 and no total (game.rs), counted as 0 (at mid-step
  // the bar went backwards on the first real packet); other steps count as
  // half-done while running.
  const launchOverall = (() => {
    if (!launch) return 0;
    const sub = launch.total
      ? Math.min(1, (launch.current ?? 0) / launch.total)
      : launch.current != null
        ? 0
        : 0.5;
    return Math.min(1, (launch.step - 1 + sub) / Math.max(launch.totalSteps, 1));
  })();

  const needsRelogin = !!error?.kind && RELOGIN_KINDS.has(error.kind);

  const caption = (() => {
    if (isRunning) {
      if (!windowReady && gameRunning) return "Opening Minecraft…";
      return "In game";
    }
    // Download and preparation: their progress comes first.
    if (isDownloading) {
      const dl = progress ? formatBytes(progress.bytesDownloaded) : "0 MB";
      const tot = progress
        ? formatBytes(progress.bytesTotal)
        : preview
          ? formatBytes(preview.bytesTotal)
          : "";
      return `${preview?.version ? `Patch ${preview.version} · ` : ""}${dl}${tot ? ` / ${tot}` : ""}`;
    }
    if (isLaunching) {
      if (!launch) return "Preparing launch…";
      const pct = launchPercent != null ? ` ${launchPercent}%` : "…";
      return `Step ${launch.step}/${launch.totalSteps} · ${launch.label}${pct}`;
    }
    if (isBlocked) return "Launcher too old, update required";
    if (isChecking) return "Checking files…";
    // Before "ready to launch" or "Check failed", which would contradict the
    // "session expired" box just below.
    if (needsRelogin) return "Sign-in required";
    if (checkFailed) return "Check failed";
    if (hasUpdate && preview) return `Update ${preview.version} · ${formatBytes(preview.bytesTotal)}`;
    if (preview) return `v${preview.version} · ready to launch`;
    return " ";
  })();

  const label = isChecking
    ? "Checking"
    : checkFailed
      ? "RETRY"
      : isRunning
        ? "IN GAME"
        : hasUpdate
          ? "UPDATE"
          : "PLAY";

  // Layout: the stack takes the (fixed) width of Home's action column; the
  // caption and error box stay within it and wrap instead of widening it.
  return (
    <div className="flex w-full min-w-0 flex-col items-center gap-3">
      {/* The liquid bar's height (84 px) is reserved for the button too:
          going from "Play" to "Preparing" shifts nothing. */}
      <div className="flex min-h-[84px] w-full items-center justify-center">
        {demoProgress != null ? (
          <LiquidProgress progress={demoProgress} title="Downloading" />
        ) : isBlocked && !isRunning ? (
          <LockedButton label="Locked" />
        ) : isDownloading ? (
          <LiquidProgress progress={percent / 100} title="Downloading" />
        ) : isLaunching ? (
          <LiquidProgress progress={launchOverall} title="Preparing" />
        ) : (
          <PrimaryButton
            label={label}
            disabled={isChecking || isRunning}
            checking={isChecking}
            onClick={() => void handleClick()}
          />
        )}
      </div>

      <div
        className="min-h-5 max-w-full text-center text-[11px] uppercase tracking-[0.18em] text-foreground-muted"
        aria-live="polite"
      >
        {caption}
      </div>

      {/* Fixed-height slot under the caption: "Stop game", the error box
          (two lines max) or "Update the launcher", otherwise nothing. Ready,
          in-game and error states keep the same height: since the column is
          centred, every state change used to make the button jump and push
          the News down. */}
      <div className="flex min-h-[52px] w-full items-start justify-center">
        {error ? (
          <div
            role="alert"
            className="flex w-full items-start gap-2 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-left text-xs leading-snug text-danger"
          >
            <AlertTriangle className="mt-px h-3.5 w-3.5 flex-shrink-0" />
            <span className="line-clamp-2 min-w-0 flex-1 break-words" title={error.message}>
              {error.message}
            </span>
            {needsRelogin ? (
              <ErrorAction icon={<LogIn className="h-3 w-3" />} onClick={() => void relogin()}>
                Sign in again
              </ErrorAction>
            ) : phase === "blocked" && !isRunning ? (
              <ErrorAction
                icon={<Download className="h-3 w-3" />}
                onClick={() => useUpdateStore.getState().requestOpen()}
              >
                Update
              </ErrorAction>
            ) : isRunning ? (
              // "Stop game" failed: the box replaces the button, so keep a
              // way to retry.
              <ErrorAction
                icon={<Square className="h-2.5 w-2.5" fill="currentColor" />}
                onClick={() => setStopConfirm(true)}
              >
                Stop
              </ErrorAction>
            ) : null}
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded opacity-70 hover:opacity-100 ${FOCUS_RING}`}
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : isRunning ? (
          <button
            type="button"
            onClick={() => setStopConfirm(true)}
            disabled={stopping}
            className={`inline-flex items-center gap-2 rounded-lg border border-danger/40 bg-danger/10 px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-danger transition-colors hover:border-danger/70 hover:bg-danger/20 disabled:cursor-wait disabled:opacity-70 ${FOCUS_RING}`}
          >
            {stopping ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Square className="h-3 w-3" fill="currentColor" />
            )}
            {stopping ? "Stopping…" : "Stop game"}
          </button>
        ) : phase === "blocked" ? (
          <button
            type="button"
            onClick={() => useUpdateStore.getState().requestOpen()}
            className={`inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface-elevated px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-foreground-subtle transition-colors hover:border-accent/60 hover:text-white ${FOCUS_RING}`}
          >
            <Download className="h-3.5 w-3.5" />
            Update the launcher
          </button>
        ) : null}
      </div>

      <Modal
        open={stopConfirm}
        onClose={stopping ? undefined : () => setStopConfirm(false)}
        variant="warning"
        size="sm"
      >
        <h2 className="pr-7 pt-1 font-display text-[17px] font-semibold leading-tight tracking-wide">
          Stop the game?
        </h2>
        <p className="mt-3 text-[12.5px] leading-relaxed text-[var(--color-foreground-subtle)]">
          Minecraft will be closed immediately, like a force quit. When you can, quit from
          the in-game menu instead.
        </p>
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => setStopConfirm(false)}
            disabled={stopping}
            autoFocus
            className={`flex h-9 flex-1 items-center justify-center rounded-md border border-[var(--color-border-strong)] bg-[var(--color-surface)] text-xs text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-surface-overlay)] disabled:opacity-50 ${FOCUS_RING}`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void confirmStop()}
            disabled={stopping}
            className={`flex h-9 flex-1 items-center justify-center gap-2 rounded-md bg-[var(--color-danger)] text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-70 ${FOCUS_RING}`}
          >
            {stopping ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Square className="h-3 w-3" fill="currentColor" />
            )}
            {stopping ? "Stopping…" : "Stop game"}
          </button>
        </div>
      </Modal>
    </div>
  );
}

/** Action button inside the error box (sign in again, update). */
function ErrorAction({
  icon,
  onClick,
  children,
}: {
  icon: ReactNode;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex flex-shrink-0 items-center gap-1.5 self-center whitespace-nowrap rounded border border-danger/50 px-2 py-1 text-[11px] font-medium leading-none text-danger transition-colors hover:border-danger/80 hover:bg-danger/20 ${FOCUS_RING}`}
    >
      {icon}
      {children}
    </button>
  );
}

function LockedButton({ label }: { label: string }) {
  return (
    <div className="group relative inline-block">
      <button
        type="button"
        disabled
        className="inline-flex items-center gap-3 rounded-[14px] border border-border-strong bg-surface-elevated px-9 py-4 font-display text-[28px] tracking-[0.08em] text-foreground-muted"
        style={{ minWidth: 240, cursor: "not-allowed" }}
      >
        <Lock className="h-[22px] w-[22px]" strokeWidth={2.2} />
        <span>{label}</span>
      </button>
    </div>
  );
}

function PrimaryButton({
  label,
  disabled,
  checking,
  onClick,
}: {
  label: string;
  disabled: boolean;
  checking: boolean;
  onClick: () => void;
}) {
  // Icon is absolutely positioned on the left so it doesn't shift the
  // label's centring.
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`cf-pulse-glow group relative flex items-center justify-center rounded-[14px] px-12 py-4 font-display text-[28px] tracking-[0.08em] text-white transition-transform duration-200 hover:-translate-y-0.5 disabled:cursor-default disabled:opacity-80 disabled:hover:translate-y-0 ${FOCUS_RING} focus-visible:outline-[var(--color-gold-bright)]`}
      style={{
        background: "linear-gradient(180deg, var(--color-accent-hover) 0%, var(--color-accent) 100%)",
        border: "1px solid rgba(255,255,255,0.08)",
        minWidth: 240,
      }}
    >
      <span className="absolute left-5 flex items-center">
        {checking ? (
          <RefreshCw className="h-[26px] w-[26px] animate-spin" strokeWidth={2} />
        ) : (
          <Play className="h-[26px] w-[26px]" strokeWidth={2} fill="currentColor" />
        )}
      </span>
      <span className="text-center">{label}</span>
    </button>
  );
}

