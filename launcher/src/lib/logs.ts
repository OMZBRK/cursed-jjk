import { invoke, onTauriEvent, type UnlistenFn } from "./tauri";
import { useTauriEvent } from "../hooks/use-tauri-event";

// Game logs (JVM stdout + stderr). The backend batches them on
// `game:log-batch` (at most every 250 ms) and keeps a ring buffer of
// LOG_BUFFER_MAX lines (current or last session), readable at any time via
// launcher_logs_snapshot. The frontend buffer lives in stores/logs-store.ts.

export type LogStream = "out" | "err";
export type LogLevel = "info" | "warn" | "error" | "debug";

export type LogLine = {
  /** Receive timestamp (ms since epoch). */
  t: number;
  stream: LogStream;
  level: LogLevel;
  text: string;
};

/** Payload of `game:log-batch`. */
export type LogBatchEvent = { lines: LogLine[] };

/** Ring buffer size (same on the Rust and frontend sides). */
export const LOG_BUFFER_MAX = 5000;

export const LOG_LEVELS: readonly LogLevel[] = ["error", "warn", "info", "debug"];

/** Full backend buffer (current or last session). */
export async function getLogsSnapshot(): Promise<LogLine[]> {
  const lines = await invoke<LogLine[] | undefined>("launcher_logs_snapshot");
  return Array.isArray(lines) ? lines : [];
}

/** Writes the buffer to <data>/logs/cf-YYYY-MM-DD_HH-MM-SS.log and returns
 *  the file path. */
export async function exportLogs(): Promise<string> {
  return invoke<string>("launcher_logs_export");
}

/** Non-React subscription to log batches. */
export async function onLogBatch(cb: (lines: LogLine[]) => void): Promise<UnlistenFn> {
  return onTauriEvent("game:log-batch", (p) => cb(Array.isArray(p?.lines) ? p.lines : []));
}

/** React subscription to log batches (auto-unsubscribes). */
export function useLogBatch(cb: (lines: LogLine[]) => void, enabled = true): void {
  useTauriEvent(
    "game:log-batch",
    (p) => cb(Array.isArray(p?.lines) ? p.lines : []),
    enabled,
  );
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** "14:03:27" (local time). */
export function formatLogTime(t: number): string {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Copy-ready line: "[14:03:27] [WARN] text". */
export function formatLogLine(line: LogLine): string {
  return `[${formatLogTime(line.t)}] [${line.level.toUpperCase()}] ${line.text}`;
}

/** Text block ready to copy to the clipboard. */
export function formatLogLines(lines: readonly LogLine[]): string {
  return lines.map(formatLogLine).join("\n");
}
