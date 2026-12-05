import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { motion } from "framer-motion";
import { Check, Copy, FolderOpen, Package, RefreshCw, ScrollText, X } from "lucide-react";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { Modal } from "./Modal";
import { formatIpcError } from "../../lib/errors";
import { isTauri } from "../../lib/tauri";
import { openLogsPanel } from "../game-log/logs-panel-store";
import { useCrashStore, type GameCrashReport } from "../../stores/crash-store";
import { useLaunchStore } from "../../stores/launch-store";

type Props = {
  /** Optional: drive the state from the parent. Otherwise the modal reads
   *  useCrashStore itself. */
  report?: GameCrashReport | null;
  onClose?: () => void;
  onRelaunch?: () => void;
};

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]";

const SECONDARY_BTN = `flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-surface-elevated)] disabled:opacity-50 ${FOCUS_RING}`;

// Common Windows exit codes (unsigned 32-bit) and their meaning. The JVM
// reports them as negative (-1073741819 = 0xC0000005).
const WINDOWS_EXIT_CODES: Record<number, string> = {
  0xc0000005:
    "memory access violation, usually caused by the graphics driver (update it)",
  0xc0000017: "out of memory (close other programs or lower the RAM allocated to the game)",
  0xc000001d: "instruction not supported by the CPU (incompatible mod or Java)",
  0xc00000fd: "stack overflow in the game or a mod",
  0xc0000142: "Java failed to start (library blocked by your antivirus?)",
  0xc000013a: "Minecraft was force-closed (Ctrl+C or Windows sign-out)",
  0xc0000409: "critical Java failure, often caused by the graphics driver or antivirus",
  0xcfffffff: "force-closed: Minecraft stopped responding",
};

/** Human-readable "exit code" line of the crash report.
 *  -1 is an ordinary Minecraft crash: the game writes its report then calls
 *  System.exit(-1). Windows reports it as -1, unsigned (4294967295) or,
 *  truncated to 8 bits, 255. */
function describeExitCode(code: number | null): string {
  if (code === null) {
    return "Unknown exit code: the launcher couldn't tell how Minecraft closed.";
  }
  if (code === -1 || code === 255 || code === 0xffffffff) {
    return "Exit code -1: crash reported by Minecraft.";
  }
  if (code === 0) return "Minecraft closed normally (code 0).";
  if (code === 1) return "Minecraft stopped on an error (code 1).";
  const unsigned = code >>> 0;
  const hex = `0x${unsigned.toString(16).toUpperCase()}`;
  const known = WINDOWS_EXIT_CODES[unsigned];
  if (known) return `Exit code ${hex} (${code}): ${known}.`;
  // NTSTATUS codes (0xC…): hex is the form found online; small codes stay decimal.
  return unsigned > 0xffff ? `Exit code ${hex} (${code}).` : `Exit code ${code}.`;
}

// Post-game crash report. Stays open until an action (Relaunch, close, Esc):
// the crash may be serious and should be seen. The log tail (~100 lines,
// stdout + stderr) shows right away; "Open log" opens the full panel
// (filters, search, export) above the modal, "Show file" reveals the log on
// disk (logs/last-crash.log) in Explorer.
export function GameCrashModal({ report: reportProp, onClose, onRelaunch }: Props) {
  const reportFromStore = useCrashStore((s) => s.report);
  const closeFromStore = useCrashStore((s) => s.close);

  const requestRelaunch = useLaunchStore((s) => s.requestRelaunch);

  const report = reportProp !== undefined ? reportProp : reportFromStore;
  const handleClose = onClose ?? closeFromStore;

  // Relaunch: use the parent's onRelaunch if given, otherwise close the modal
  // and ask PlayButton to replay its launch (file check + phases) via the
  // nonce; PlayButton waits for any running check and consumes the request
  // once. The Play button only lives on home, so bring the player back there,
  // otherwise the request would fire on their next home visit.
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const handleRelaunch =
    onRelaunch ??
    (() => {
      handleClose();
      if (pathname !== "/home") navigate("/home");
      requestRelaunch();
    });

  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const reportKey = report ? `${report.exitCode}-${report.logPath}-${report.summary}` : null;
  useEffect(() => {
    setCopied(false);
    setActionError(null);
  }, [reportKey]);

  const logText = report?.stderrTail ?? null;
  const logPath = report?.logPath ?? null;

  // The excerpt opens at its end: the stack trace and "Game crashed!" are at
  // the bottom; the top is just chat and harmless warnings.
  const preRef = useRef<HTMLPreElement>(null);
  useLayoutEffect(() => {
    if (preRef.current) preRef.current.scrollTop = preRef.current.scrollHeight;
  }, [logText]);

  if (!report) return null;

  async function copyLog() {
    const text = logText ?? logPath;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      setActionError(formatIpcError(err, "Couldn't copy to the clipboard"));
    }
  }

  async function revealLog() {
    if (!logPath) return;
    setActionError(null);
    try {
      await revealItemInDir(logPath);
    } catch (err) {
      setActionError(formatIpcError(err, `Couldn't open the folder for ${logPath}`));
    }
  }

  return (
    <Modal open onClose={handleClose} variant="danger">
      <div className="mb-4 flex justify-center">
        {/* Shake via framer-motion rather than CSS keyframes: the Modal's parent
            motion.div already applies a transform for the scale-in, which would
            override a CSS transform every frame. The key changes with the
            report to re-trigger the animation. */}
        <motion.div
          key={`${report.exitCode}-${report.summary}`}
          initial={{ x: 0 }}
          animate={{ x: [0, -5, 5, -4, 4, -2, 2, 0] }}
          transition={{ duration: 0.6, ease: "easeInOut", delay: 0.15 }}
          className="flex h-14 w-14 items-center justify-center rounded-full"
          style={{
            background: "var(--color-danger-soft)",
            color: "var(--color-danger)",
          }}
        >
          <X className="h-8 w-8" strokeWidth={2.5} />
        </motion.div>
      </div>

      <h2 className="text-center font-display text-2xl tracking-wide">The game crashed</h2>
      {/* pre-line: message and hint come on two lines (CrashStub);
          break-words: a long Java class name doesn't overflow. */}
      <p className="mt-2 whitespace-pre-line break-words text-center text-sm leading-relaxed text-[var(--color-foreground-subtle)]">
        {report.summary}
      </p>
      {report.details && (
        <p className="mt-2 break-words text-center font-mono text-[11px] leading-snug text-[var(--color-foreground-muted)]">
          {report.details}
        </p>
      )}
      <p className="mt-1.5 text-center font-mono text-[11px] leading-snug text-[var(--color-danger)]">
        {describeExitCode(report.exitCode)}
      </p>

      {report.suspectedMod && (
        <div className="mt-5">
          <div className="text-[10px] uppercase tracking-wider text-[var(--color-foreground-muted)]">
            Suspected cause
          </div>
          <div
            className="mt-2 flex items-center gap-3 rounded-md border p-3"
            style={{
              background: "var(--color-surface-overlay)",
              borderColor: "var(--color-border)",
            }}
          >
            <span
              className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md"
              style={{
                background: "var(--color-warning-soft)",
                color: "var(--color-warning)",
              }}
            >
              <Package className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <div className="truncate font-medium" title={report.suspectedMod.filename}>
                {report.suspectedMod.filename}
              </div>
              <div className="line-clamp-2 text-xs text-[var(--color-foreground-subtle)]">
                {report.suspectedMod.reason}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mt-5">
        <div className="text-[10px] uppercase tracking-wider text-[var(--color-foreground-muted)]">
          Last log lines
        </div>
        {/* overflow-wrap:anywhere: break at spaces first, only split a word
            (path, class name) if it doesn't fit on the line. */}
        {logText ? (
          <pre
            ref={preRef}
            className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere] rounded-md border p-3 font-mono text-[11px] leading-relaxed text-[var(--color-foreground-subtle)]"
            style={{
              background: "var(--color-surface-overlay)",
              borderColor: "var(--color-border)",
            }}
            tabIndex={0}
          >
            {logText}
          </pre>
        ) : (
          <p className="mt-2 rounded-md border border-dashed border-[var(--color-border-strong)] p-3 text-xs leading-relaxed text-[var(--color-foreground-muted)]">
            The game wrote nothing before closing. If it happens again, check that
            your antivirus isn't blocking Java, then report it on Discord.
          </p>
        )}
        {logPath && (
          <div className="mt-1.5 flex items-start gap-2">
            <p className="min-w-0 flex-1 break-all font-mono text-[10px] leading-snug text-[var(--color-foreground-muted)]">
              {logPath}
            </p>
            {isTauri && (
              <button
                type="button"
                onClick={() => void revealLog()}
                title="Show the log file in Explorer so you can attach it to a bug report"
                className={`inline-flex flex-shrink-0 items-center gap-1 rounded px-1 text-[10.5px] text-[var(--color-foreground-subtle)] underline-offset-2 hover:text-[var(--color-foreground)] hover:underline ${FOCUS_RING}`}
              >
                <FolderOpen className="h-3 w-3" />
                Show file
              </button>
            )}
          </div>
        )}
      </div>

      {actionError && (
        <p role="alert" className="mt-3 text-xs leading-relaxed text-[var(--color-danger)]">
          {actionError}
        </p>
      )}

      <div className="mt-5 flex flex-col gap-2">
        <button
          type="button"
          onClick={handleRelaunch}
          className={`flex h-10 items-center justify-center gap-2 rounded-md bg-[var(--color-accent)] font-medium text-white transition-colors hover:bg-[var(--color-accent-hover)] disabled:opacity-50 ${FOCUS_RING}`}
        >
          <RefreshCw className="h-4 w-4" />
          Relaunch game
        </button>
        <div className="flex gap-2">
          <button type="button" onClick={openLogsPanel} className={SECONDARY_BTN}>
            <ScrollText className="h-3 w-3" />
            Open log
          </button>
          <button
            type="button"
            onClick={() => void copyLog()}
            disabled={!logText && !logPath}
            className={SECONDARY_BTN}
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copied" : "Copy log tail"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
