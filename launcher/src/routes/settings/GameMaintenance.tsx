import { useState } from "react";
import { Loader2, RefreshCw, ShieldCheck, Trash2, Wrench } from "lucide-react";
import {
  checkUpdate,
  cleanObsolete,
  reinstallAll,
  type CleanResult,
  type DownloadProgress,
} from "../../lib/launcher";
import { formatIpcError } from "../../lib/errors";
import { cn } from "../../lib/cn";
import { useTauriEvent } from "../../hooks/use-tauri-event";
import { useGameRunning } from "../../stores/game-store";
import { useLaunchStore } from "../../stores/launch-store";
import { repairGameFiles } from "./repair";
import {
  Card,
  formatBytes,
  InlineAction,
  plural,
  RetryAction,
  StatusLine,
  WIDE_BUTTON,
} from "./ui";

// Game tab maintenance cards: integrity (verify / repair), cleanup, reinstall.
// All disabled during a launch or a session: jars are locked by the JVM and
// the backend would refuse anyway (kind `game_running`); we say so up front.

/** Sentence explaining why maintenance is unavailable (and what to do to
 *  `action`), or null. The home-screen check ("checking", a few seconds at
 *  startup) isn't a launch: we just ask the user to wait. */
function useMaintenanceLock(action: string): string | null {
  const running = useGameRunning();
  const phase = useLaunchStore((s) => s.phase);
  if (running || phase === "running") return `The game is open: close it to ${action}.`;
  if (phase === "downloading" || phase === "launching") {
    return `The game is starting: close it once it's open to ${action}.`;
  }
  if (phase === "checking") {
    return `Checking files: wait a few seconds to ${action}.`;
  }
  return null;
}

function outdatedMessage(current: string, required: string): string {
  return `This launcher (v${current}) is too old for the current modpack (v${required} minimum): restart it to install the update.`;
}

// ──────────────────────────────────────────────────────
//  Integrity: verify / repair
// ──────────────────────────────────────────────────────

type VerifyState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "ok" }
  | { kind: "needs"; count: number; bytes: number }
  | { kind: "outdated"; current: string; required: string }
  | { kind: "error"; message: string };

type RepairState =
  | { kind: "idle" }
  | { kind: "working"; progress: DownloadProgress | null }
  | { kind: "done"; files: number; fullVerify: boolean }
  | { kind: "outdated"; current: string; required: string }
  | { kind: "error"; message: string };

export function IntegrityCard() {
  const lock = useMaintenanceLock("verify or repair files");
  const [verify, setVerify] = useState<VerifyState>({ kind: "idle" });
  const [repair, setRepair] = useState<RepairState>({ kind: "idle" });
  const working = verify.kind === "checking" || repair.kind === "working";

  // Re-download progress (emitted by download_plan), only during a repair
  // started from here.
  useTauriEvent(
    "manifest:progress",
    (p) => setRepair((r) => (r.kind === "working" ? { kind: "working", progress: p } : r)),
    repair.kind === "working",
  );

  async function runVerify() {
    if (working || lock) return;
    setVerify({ kind: "checking" });
    setRepair({ kind: "idle" });
    try {
      const preview = await checkUpdate();
      if (preview?.launcherOutdated) {
        setVerify({
          kind: "outdated",
          current: preview.launcherVersion,
          required: preview.minLauncherVersion,
        });
      } else if (!preview || preview.plan.length === 0) {
        setVerify({ kind: "ok" });
      } else {
        setVerify({ kind: "needs", count: preview.plan.length, bytes: preview.bytesTotal });
      }
    } catch (err) {
      setVerify({ kind: "error", message: formatIpcError(err, "Verification failed") });
    }
  }

  async function runRepair() {
    if (working || lock) return;
    setRepair({ kind: "working", progress: null });
    setVerify({ kind: "idle" });
    try {
      const { status, fullVerify } = await repairGameFiles();
      if (status?.kind === "launcher_outdated") {
        setRepair({ kind: "outdated", current: status.current, required: status.required });
      } else {
        setRepair({
          kind: "done",
          files: status?.kind === "updated" ? status.filesDownloaded : 0,
          fullVerify,
        });
      }
    } catch (err) {
      setRepair({ kind: "error", message: formatIpcError(err, "Repair failed") });
    }
  }

  return (
    <Card
      title="File integrity"
      description="Checks that every game file is present and intact, and re-downloads damaged ones."
      icon={<ShieldCheck className="h-4 w-4" />}
    >
      <div className="px-6 py-5">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void runVerify()}
            disabled={working || lock !== null}
            className={WIDE_BUTTON}
          >
            {verify.kind === "checking" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            Verify files
          </button>
          <button
            type="button"
            onClick={() => void runRepair()}
            disabled={working || lock !== null}
            className={WIDE_BUTTON}
          >
            {repair.kind === "working" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Wrench className="h-4 w-4" />
            )}
            Repair game files
          </button>
        </div>

        {lock && <StatusLine tone="info">{lock}</StatusLine>}

        {verify.kind === "ok" && (
          <StatusLine tone="success">All modpack files are present and intact.</StatusLine>
        )}
        {verify.kind === "needs" && (
          <StatusLine
            tone="warning"
            action={
              !lock && (
                <InlineAction onClick={() => void runRepair()} icon={Wrench}>
                  Repair now
                </InlineAction>
              )
            }
          >
            {plural(verify.count, "file")} to repair ({formatBytes(verify.bytes)}): repair now or
            restart the game and they'll be re-downloaded.
          </StatusLine>
        )}
        {verify.kind === "outdated" && (
          <StatusLine tone="warning">{outdatedMessage(verify.current, verify.required)}</StatusLine>
        )}
        {verify.kind === "error" && (
          <StatusLine
            tone="error"
            action={!lock && <RetryAction onClick={() => void runVerify()} />}
          >
            {verify.message}
          </StatusLine>
        )}

        {repair.kind === "working" && <RepairProgress progress={repair.progress} />}
        {repair.kind === "done" && (
          <StatusLine tone="success">
            {repair.files > 0
              ? `Repair complete: ${plural(repair.files, "file re-downloaded", "files re-downloaded")}.`
              : "Repair complete: modpack files were already intact."}
            {repair.fullVerify &&
              " Java, libraries and Minecraft assets will be fully re-verified on the next \"Play\" (a few extra seconds)."}
          </StatusLine>
        )}
        {repair.kind === "outdated" && (
          <StatusLine tone="warning">{outdatedMessage(repair.current, repair.required)}</StatusLine>
        )}
        {repair.kind === "error" && (
          <StatusLine
            tone="error"
            action={!lock && <RetryAction onClick={() => void runRepair()} />}
          >
            {repair.message}
          </StatusLine>
        )}
      </div>
    </Card>
  );
}

function RepairProgress({ progress }: { progress: DownloadProgress | null }) {
  const pct =
    progress && progress.bytesTotal > 0
      ? Math.min(100, (progress.bytesDownloaded / progress.bytesTotal) * 100)
      : null;
  return (
    <div role="status" className="mt-3">
      <p className="text-xs leading-snug text-foreground-subtle">
        {progress && progress.total > 0
          ? `Downloading: ${progress.completed} / ${plural(progress.total, "file")} · ${formatBytes(progress.bytesDownloaded)} of ${formatBytes(progress.bytesTotal)}`
          : "Scanning modpack files…"}
      </p>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-border">
        <div
          className={cn("h-full rounded-full transition-[width] duration-200", pct === null && "animate-pulse")}
          style={{
            width: `${pct ?? 100}%`,
            opacity: pct === null ? 0.35 : 1,
            background:
              "linear-gradient(90deg, var(--color-accent) 0%, var(--color-accent-hover) 100%)",
          }}
        />
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────
//  Cleanup
// ──────────────────────────────────────────────────────

type CleanState =
  | { kind: "idle" }
  | { kind: "working" }
  | { kind: "done"; result: CleanResult }
  | { kind: "error"; message: string };

export function CleanCard() {
  const lock = useMaintenanceLock("run a cleanup");
  const [cleaning, setCleaning] = useState<CleanState>({ kind: "idle" });

  async function runClean() {
    if (cleaning.kind === "working" || lock) return;
    setCleaning({ kind: "working" });
    try {
      const result = await cleanObsolete();
      setCleaning({ kind: "done", result: result ?? { removed: [], freedMb: 0 } });
    } catch (err) {
      setCleaning({ kind: "error", message: formatIpcError(err, "Cleanup failed") });
    }
  }

  const removed = cleaning.kind === "done" ? cleaning.result.removed.length : 0;

  return (
    <Card
      title="Cleanup"
      description="Removes obsolete leftovers (MCEF caches, old versions, crash reports). Also runs automatically on every update."
      icon={<RefreshCw className="h-4 w-4" />}
    >
      <div className="px-6 py-5">
        <button
          type="button"
          onClick={() => void runClean()}
          disabled={cleaning.kind === "working" || lock !== null}
          className={WIDE_BUTTON}
        >
          {cleaning.kind === "working" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Clean obsolete files
        </button>
        {lock && <StatusLine tone="info">{lock}</StatusLine>}
        {cleaning.kind === "done" && (
          <StatusLine tone="success">
            {removed === 0
              ? "Nothing to clean: already tidy."
              : `${plural(removed, "item removed", "items removed")} · ${cleaning.result.freedMb.toLocaleString("en-GB", { maximumFractionDigits: 0 })} MB freed.`}
          </StatusLine>
        )}
        {cleaning.kind === "error" && (
          <StatusLine
            tone="error"
            action={!lock && <RetryAction onClick={() => void runClean()} />}
          >
            {cleaning.message}
          </StatusLine>
        )}
      </div>
    </Card>
  );
}

// ──────────────────────────────────────────────────────
//  Reinstall
// ──────────────────────────────────────────────────────

export function ReinstallCard() {
  const lock = useMaintenanceLock("reinstall everything");
  const [confirm, setConfirm] = useState(false);
  const [state, setState] = useState<"idle" | "working" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function runReinstall() {
    if (state === "working" || lock) return;
    setState("working");
    setError(null);
    try {
      await reinstallAll();
      setState("done");
      setConfirm(false);
    } catch (err) {
      setError(formatIpcError(err, "Reinstall failed"));
      setState("idle");
    }
  }

  return (
    <Card
      title="Reinstall"
      description="Deletes game files (mods, libraries, versions, assets) and triggers a full download on next launch. Your options, worlds and Cursed Floors settings are kept."
      icon={<Trash2 className="h-4 w-4" />}
      accent="danger"
    >
      <div className="px-6 py-5">
        {state === "done" ? (
          <StatusLine tone="success" className="mt-0">
            Files deleted: everything will be re-downloaded on next launch.
          </StatusLine>
        ) : confirm ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void runReinstall()}
              disabled={state === "working" || lock !== null}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-md border border-danger/50 bg-danger/10 px-4 py-3 text-[13px] font-semibold text-danger transition hover:bg-danger/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {state === "working" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              Confirm reinstall
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirm(false);
                setError(null);
              }}
              disabled={state === "working"}
              className="rounded-md border border-border-strong bg-surface px-4 py-3 text-[13px] font-medium text-foreground-subtle transition hover:text-foreground disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirm(true)}
            disabled={lock !== null}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-danger/40 bg-transparent px-4 py-3 text-[13px] font-medium text-danger transition hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent"
          >
            <Trash2 className="h-4 w-4" />
            Reinstall everything
          </button>
        )}
        {lock && state !== "done" && <StatusLine tone="info">{lock}</StatusLine>}
        {error && <StatusLine tone="error">{error}</StatusLine>}
      </div>
    </Card>
  );
}
