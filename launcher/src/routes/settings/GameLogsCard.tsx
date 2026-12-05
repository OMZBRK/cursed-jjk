import { useState } from "react";
import { Copy, Download, FolderOpen, Loader2, ScrollText } from "lucide-react";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { exportLogs } from "../../lib/logs";
import { formatIpcError } from "../../lib/errors";
import { cn } from "../../lib/cn";
import { useLogCounts, useLogsStore } from "../../stores/logs-store";
import { useGameRunning } from "../../stores/game-store";
import { openLogsPanel } from "../../components/game-log/logs-panel-store";
import { Card, COMPACT_BUTTON, InlineAction, plural, StatusLine } from "./ui";

// "Game log" card (Game tab): summary of the log buffer (current or last
// session), opens the logs panel (components/game-log/LogsPanel.tsx) and
// exports to a file to share with staff.

export function GameLogsCard() {
  const total = useLogsStore((s) => s.lines.length);
  const counts = useLogCounts();
  const running = useGameRunning();

  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runExport() {
    if (exporting) return;
    setExporting(true);
    setError(null);
    setExported(null);
    setCopied(false);
    try {
      const path = await exportLogs();
      setExported(path || null);
    } catch (err) {
      setError(formatIpcError(err, "Couldn't export the log"));
    } finally {
      setExporting(false);
    }
  }

  async function reveal(path: string) {
    setError(null);
    try {
      await revealItemInDir(path);
    } catch (err) {
      setError(formatIpcError(err, "Couldn't show the file in Explorer"));
    }
  }

  async function copyPath(path: string) {
    try {
      await navigator.clipboard.writeText(path);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setError(
        "Couldn't copy to the clipboard: select the path and press Ctrl+C.",
      );
    }
  }

  const summary =
    total === 0
      ? "Log is empty: it fills up as soon as the game starts."
      : `${running ? "Current session" : "Last session"}: ${plural(total, "line")} · ${plural(counts.error, "error")} · ${plural(counts.warn, "warning")}.`;

  return (
    <Card
      title="Game log"
      description="Everything Minecraft prints while you play. Handy for diagnosing a crash: export it and send the file to staff."
      icon={<ScrollText className="h-4 w-4" />}
    >
      <div className="px-6 py-5">
        <p
          className={cn(
            "text-xs leading-snug",
            counts.error > 0 ? "text-foreground" : "text-foreground-subtle",
          )}
        >
          {summary}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openLogsPanel}
            className="inline-flex items-center gap-1.5 rounded-md border border-accent/30 bg-accent/10 px-3 py-2.5 text-xs font-medium text-accent transition hover:bg-accent/20"
          >
            <ScrollText className="h-3.5 w-3.5" />
            Open log
          </button>
          <button
            type="button"
            onClick={() => void runExport()}
            disabled={exporting || total === 0}
            className={COMPACT_BUTTON}
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            Export to file
          </button>
        </div>

        {exported && (
          <StatusLine
            tone="success"
            action={
              <span className="flex flex-shrink-0 items-center gap-1.5">
                <InlineAction onClick={() => void reveal(exported)} icon={FolderOpen}>
                  Show
                </InlineAction>
                <InlineAction onClick={() => void copyPath(exported)} icon={Copy}>
                  {copied ? "Copied" : "Copy path"}
                </InlineAction>
              </span>
            }
          >
            Log saved:{" "}
            <span className="select-all break-all font-mono text-[11.5px] text-foreground-subtle">
              {exported}
            </span>
          </StatusLine>
        )}
        {error && <StatusLine tone="error">{error}</StatusLine>}
      </div>
    </Card>
  );
}
