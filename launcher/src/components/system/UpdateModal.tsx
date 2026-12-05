import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, Download, RefreshCw } from "lucide-react";
import { getVersion } from "@tauri-apps/api/app";
import type { Update } from "@tauri-apps/plugin-updater";
import { Modal } from "./Modal";
import type { UpdaterState } from "../../hooks/use-updater";
import { isTauri } from "../../lib/tauri";
import { formatIpcError } from "../../lib/errors";

type Props = {
  state: UpdaterState;
  onInstall: () => void;
  onPostpone: () => void;
  onIgnoreVersion: () => void;
};

// h-10 (40) + gap-1.5 (6) + h-7 (28): primary button + secondary link.
const ACTION_ZONE_H = 74;

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]";

// Auto-update modal: compact card (340px), title on the left + subtle X on
// the right, CURRENT -> NEW version cards side by side.
//
// FIXED layout across states: the card never resizes going available ->
// downloading -> installing (or on error). Three zones always rendered at
// constant height, only their content changes:
//   1. message banner (2 lines reserved)
//   2. version card + "Release notes" row
//   3. action zone (ACTION_ZONE_H): buttons / bar + bytes / spinner
//
// The sidebar logo pulse is still fed by setIgnored(true) in the hook when
// the user clicks "Later".
export function UpdateModal({
  state,
  onInstall,
  onPostpone,
  onIgnoreVersion,
}: Props) {
  const currentVersion = useCurrentLauncherVersion();
  // The "error" state no longer carries the update: keep the last one seen so
  // the version card stays in place.
  const lastUpdate = useRef<Update | null>(null);
  if (state.kind !== "idle" && state.kind !== "error") {
    lastUpdate.current = state.update;
  }

  if (state.kind === "idle") return null;

  const isError = state.kind === "error";
  const isDownloading = state.kind === "downloading";
  const isInstalling = state.kind === "installing";
  const dismissable = state.kind === "available";
  const update = lastUpdate.current;

  const title =
    state.kind === "available"
      ? "Update available"
      : isDownloading
        ? "Downloading…"
        : isInstalling
          ? "Installing…"
          : "Update failed";

  // Error: real updater plugin message, formatted (never empty).
  const bannerText = isError
    ? formatIpcError(state.message)
    : isDownloading
      ? "The update will install as soon as the download finishes."
      : isInstalling
        ? "The launcher will restart automatically. Don't close Cursed Floors."
        : "A new version is ready to install, with a few improvements waiting for you.";

  const bannerStyle = isError
    ? {
        background: "var(--color-danger-soft)",
        borderColor: "var(--color-danger)",
        color: "var(--color-danger)",
      }
    : state.kind === "available"
      ? {
          background: "var(--color-accent-soft)",
          borderColor: "var(--color-accent)",
          color: "var(--color-accent)",
        }
      : {
          background: "var(--color-surface-overlay)",
          borderColor: "var(--color-border)",
          color: "var(--color-foreground-subtle)",
        };

  const percent = isDownloading
    ? Math.round(state.progress * 100)
    : isInstalling
      ? 100
      : 0;

  return (
    <Modal
      open
      onClose={dismissable ? onPostpone : undefined}
      variant={isError ? "danger" : "info"}
      size="sm"
    >
      {/* Header: title left, X from Modal on the right (pt-1 aligns with the
          close button). */}
      <h2 className="pr-7 pt-1 font-display text-[17px] font-semibold leading-tight tracking-wide">
        {title}
      </h2>

      {/* 1. Banner: 2 lines reserved whatever the text. */}
      <div
        className="mt-3 flex h-[46px] items-start gap-2 rounded-md border-l-2 px-3 py-2 text-[11.5px] leading-snug transition-colors"
        style={bannerStyle}
      >
        {isError && <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />}
        <span className="line-clamp-2" title={bannerText}>
          {bannerText}
        </span>
      </div>

      {/* 2. Version card: CURRENT -> NEW, ratio 1:auto:1. The centre arrow
          shows the upgrade direction. */}
      <div
        className="mt-4 grid grid-cols-[1fr_auto_1fr] items-stretch overflow-hidden rounded-md border"
        style={{
          background: "var(--color-surface-overlay)",
          borderColor: "var(--color-border)",
        }}
      >
        <div className="flex flex-col items-center px-3 py-2.5">
          <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--color-foreground-muted)]">
            Current
          </span>
          <span className="mt-0.5 font-mono text-[15px] font-semibold tabular-nums text-[var(--color-foreground-subtle)]">
            v{currentVersion ?? "—"}
          </span>
        </div>
        <div className="flex items-center justify-center px-1 text-[var(--color-foreground-muted)]">
          <ArrowRight className="h-3.5 w-3.5" />
        </div>
        <div
          className="flex flex-col items-center px-3 py-2.5"
          style={{ background: "var(--color-accent-soft)" }}
        >
          <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--color-accent)]">
            New
          </span>
          <span className="mt-0.5 font-mono text-[15px] font-semibold tabular-nums text-[var(--color-accent)]">
            v{update?.version ?? "—"}
          </span>
        </div>
      </div>

      {/* Release notes: the row stays in every state; it only expands on
          user action. */}
      <div className="mt-2.5 min-h-[16px]">
        {update?.body && (
          <details>
            <summary className="cursor-pointer text-[10.5px] font-medium text-[var(--color-foreground-muted)] hover:text-[var(--color-foreground-subtle)]">
              Release notes
            </summary>
            <p className="mt-1.5 line-clamp-4 whitespace-pre-line text-[11px] leading-relaxed text-[var(--color-foreground-subtle)]">
              {update.body}
            </p>
          </details>
        )}
      </div>

      {/* 3. Action zone: fixed height. */}
      <div
        className="mt-4 flex flex-col gap-1.5"
        style={{ height: ACTION_ZONE_H }}
      >
        {(state.kind === "available" || isError) && (
          <>
            <button
              type="button"
              onClick={onInstall}
              className={`flex h-10 flex-shrink-0 items-center justify-center gap-2 rounded-md bg-[var(--color-accent)] text-[13px] font-semibold tracking-wide text-white shadow-sm transition-colors hover:bg-[var(--color-accent-hover)] ${FOCUS_RING}`}
            >
              {isError ? (
                <RefreshCw className="h-4 w-4" strokeWidth={2.4} />
              ) : (
                <Download className="h-4 w-4" strokeWidth={2.4} />
              )}
              {isError ? "Retry" : "Install"}
            </button>
            <button
              type="button"
              onClick={isError ? onIgnoreVersion : onPostpone}
              className={`h-7 flex-shrink-0 rounded text-[11px] text-[var(--color-foreground-muted)] transition-colors hover:text-[var(--color-foreground)] ${FOCUS_RING}`}
            >
              {isError ? "Skip this version" : "Later"}
            </button>
          </>
        )}

        {(isDownloading || isInstalling) && (
          <>
            {/* The bar replaces the primary button (h-10). */}
            <div className="flex h-10 flex-shrink-0 flex-col justify-center">
              <div className="cf-update-progress">
                <div
                  className="cf-update-progress-fill"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
            <div className="flex h-7 flex-shrink-0 items-center justify-between text-[10.5px] text-[var(--color-foreground-subtle)]">
              {isDownloading ? (
                <>
                  <span className="font-medium tabular-nums">{percent}%</span>
                  {state.total > 0 && (
                    <span className="font-mono tabular-nums">
                      {formatBytes(state.downloaded)} / {formatBytes(state.total)}
                    </span>
                  )}
                </>
              ) : (
                <span className="flex w-full items-center justify-center gap-2">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                  Verifying · extracting · finishing
                </span>
              )}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Reads the launcher version (Cargo.toml -> tauri.conf.json -> package.json,
// synced at release). In the browser (vite dev outside Tauri) returns null to
// avoid getVersion() crashing; the component shows a "—" placeholder.
function useCurrentLauncherVersion(): string | null {
  const [version, setVersion] = useState<string | null>(null);
  useEffect(() => {
    if (!isTauri) return;
    let cancelled = false;
    void getVersion().then((v) => {
      if (!cancelled) setVersion(v);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return version;
}
