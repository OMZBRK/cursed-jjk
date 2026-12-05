import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDownToLine,
  Check,
  Copy,
  Download,
  FolderOpen,
  RefreshCw,
  ScrollText,
  Search,
  X,
} from "lucide-react";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { Portal } from "../system/Portal";
import { formatIpcError } from "../../lib/errors";
import {
  exportLogs,
  formatLogLines,
  formatLogTime,
  LOG_BUFFER_MAX,
  type LogLevel,
} from "../../lib/logs";
import { isTauri } from "../../lib/tauri";
import { useGameRunning, useGameWindowReady } from "../../stores/game-store";
import {
  useFilteredLogs,
  useLogCounts,
  useLogsStore,
  type LogEntry,
  type LogStreamFilter,
} from "../../stores/logs-store";
import { closeLogsPanel, useLogsPanelStore } from "./logs-panel-store";

// "Game log" panel: Minecraft stdout + stderr (LOG_BUFFER_MAX-line buffer
// held by stores/logs-store.ts, synced with the Rust buffer). Opened via
// openLogsPanel() from the diagnostic toast, crash screen or home. Mounted
// once (CrashStub): the host only reads `open`; the dialog (subscribed to
// lines) only exists while open, so nothing re-renders every 250 ms when closed.
//
// Dependency-free virtualised list: fixed-height rows (ROW_H, no wrapping,
// horizontal scroll), only visible rows (+ OVERSCAN) are rendered. Auto-follows
// the end, stops as soon as the player scrolls up, resumes at the bottom; when
// not following, the top row stays put when the buffer shifts or filters change.

const ROW_H = 18;
const OVERSCAN = 12;
/** Beyond this, the line is truncated on screen (copy keeps everything). */
const RENDER_MAX = 2000;
/** Fixed width of time (8ch) + level (6ch) columns + margins. */
const PREFIX_CH = 20;

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]";

const LEVELS: { level: LogLevel; label: string; tag: string; color: string }[] = [
  { level: "error", label: "Errors", tag: "ERROR", color: "var(--color-danger)" },
  { level: "warn", label: "Warnings", tag: "WARN", color: "var(--color-warning)" },
  { level: "info", label: "Infos", tag: "INFO", color: "var(--color-foreground-subtle)" },
  { level: "debug", label: "Debug", tag: "DEBUG", color: "var(--color-foreground-muted)" },
];
const LEVEL_META = Object.fromEntries(LEVELS.map((l) => [l.level, l])) as Record<
  LogLevel,
  (typeof LEVELS)[number]
>;

const STREAMS: { value: LogStreamFilter; label: string; title: string }[] = [
  { value: "all", label: "All", title: "Standard output and error output" },
  { value: "out", label: "stdout", title: "Minecraft standard output" },
  { value: "err", label: "stderr", title: "Minecraft error output" },
];

const nf = new Intl.NumberFormat("en-GB");

/** Panel host: mount once. */
export function LogsPanel() {
  const open = useLogsPanelStore((s) => s.open);
  return (
    <Portal>
      <AnimatePresence>{open && <LogsDialog key="logs-dialog" />}</AnimatePresence>
    </Portal>
  );
}

type Notice =
  | { tone: "error"; text: string }
  | { tone: "exported"; path: string };

function LogsDialog() {
  const openNonce = useLogsPanelStore((s) => s.openNonce);
  const filtered = useFilteredLogs();
  const counts = useLogCounts();
  const total = useLogsStore((s) => s.lines.length);
  const dropped = useLogsStore((s) => s.dropped);
  const levels = useLogsStore((s) => s.levels);
  const stream = useLogsStore((s) => s.stream);
  const query = useLogsStore((s) => s.query);
  const toggleLevel = useLogsStore((s) => s.toggleLevel);
  const setStream = useLogsStore((s) => s.setStream);
  const setQuery = useLogsStore((s) => s.setQuery);
  const resetFilters = useLogsStore((s) => s.resetFilters);
  const running = useGameRunning();
  const windowReady = useGameWindowReady();

  const dialogRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const [follow, setFollow] = useState(true);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewH, setViewH] = useState(400);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  // Top-of-screen row (id + offset): keeps it in place when the list changes
  // while not following.
  const anchorRef = useRef<{ id: number; offset: number } | null>(null);
  const filteredRef = useRef(filtered);
  filteredRef.current = filtered;
  const rafRef = useRef(0);

  const q = query.trim().toLowerCase();
  const filtersActive =
    !!q || stream !== "all" || LEVELS.some(({ level }) => levels[level] === false);

  // On (re)open: follow the end and resync with the Rust buffer (lines received
  // before mount, reloads). The explicit jump covers reopening during the close
  // animation (same instance reused: follow may already be true).
  useEffect(() => {
    setFollow(true);
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    void useLogsStore.getState().hydrate();
  }, [openNonce]);

  // Focus: search on open, previous element on close.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    searchRef.current?.focus({ preventScroll: true });
    return () => {
      if (previous && document.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, []);

  // Global keys (capture phase: runs before the crash Modal's Escape listener
  // on document, so only this panel closes).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        e.preventDefault();
        if (document.activeElement === searchRef.current && useLogsStore.getState().query) {
          useLogsStore.getState().setQuery("");
          return;
        }
        closeLogsPanel();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // Visible list height.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    setViewH(el.clientHeight);
    const ro = new ResizeObserver(() => setViewH(el.clientHeight));
    ro.observe(el);
    return () => {
      ro.disconnect();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Position after every list change: end of log when following, otherwise
  // keep the anchor row. Synchronous setScrollTop (before paint) so a stale
  // row window is never shown.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (follow) {
      el.scrollTop = el.scrollHeight;
    } else {
      const anchor = anchorRef.current;
      if (anchor) {
        const target = lowerBoundById(filtered, anchor.id) * ROW_H + anchor.offset;
        if (Math.abs(el.scrollTop - target) >= 1) el.scrollTop = target;
      }
    }
    setScrollTop(el.scrollTop);
    updateAnchor(el.scrollTop); // only reads refs
  }, [filtered, follow]);

  function updateAnchor(top: number) {
    const list = filteredRef.current;
    const idx = Math.floor(top / ROW_H);
    const line = list[Math.min(idx, list.length - 1)];
    anchorRef.current = line ? { id: line.id, offset: top - idx * ROW_H } : null;
  }

  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    updateAnchor(el.scrollTop);
    // Stop following when the player scrolls up, resume at the bottom.
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= ROW_H * 1.5;
    setFollow(atBottom);
    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        if (scrollRef.current) setScrollTop(scrollRef.current.scrollTop);
      });
    }
  }

  // Rendered row window.
  const start = Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN);
  const end = Math.min(filtered.length, Math.ceil((scrollTop + viewH) / ROW_H) + OVERSCAN);
  const windowLines = filtered.slice(start, end);

  // Content width (ch, mono font): stable while scrolling vertically, otherwise
  // the horizontal scrollbar would jump between windows.
  const widthCh = useMemo(() => {
    let max = 0;
    for (const l of filtered) {
      const len = Math.min(l.text.length, RENDER_MAX) + tabCount(l.text) * 3;
      if (len > max) max = len;
    }
    return max + PREFIX_CH;
  }, [filtered]);

  async function copyVisible() {
    if (!filtered.length) return;
    try {
      await navigator.clipboard.writeText(formatLogLines(filtered));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      setNotice({ tone: "error", text: formatIpcError(err, "Couldn't copy to the clipboard") });
    }
  }

  async function exportAll() {
    if (!isTauri) {
      setNotice({
        tone: "error",
        text: "Log export is only available in the launcher (not in a browser).",
      });
      return;
    }
    setExporting(true);
    setNotice(null);
    try {
      const path = await exportLogs();
      if (!path) throw new Error("the launcher returned no file path");
      setNotice({ tone: "exported", path });
    } catch (err) {
      setNotice({ tone: "error", text: formatIpcError(err, "Couldn't export the log") });
    } finally {
      setExporting(false);
    }
  }

  async function revealExport(path: string) {
    try {
      await revealItemInDir(path);
    } catch (err) {
      setNotice({
        tone: "error",
        text: formatIpcError(err, `Couldn't open the folder for ${path}`),
      });
    }
  }

  function jumpToEnd() {
    setFollow(true);
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }

  // Minimal focus trap: Tab loops inside the panel.
  function onDialogKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Tab" || !dialogRef.current) return;
    const items = Array.from(
      dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [tabindex="0"]',
      ),
    );
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  const status = running
    ? windowReady
      ? "Game running"
      : "Game running · Minecraft is starting…"
    : total > 0
      ? "Last session"
      : "No session yet";
  const countLabel =
    total === 0
      ? ""
      : filtersActive
        ? `${nf.format(filtered.length)} of ${nf.format(total)} line${total === 1 ? "" : "s"} shown`
        : `${nf.format(total)} line${total === 1 ? "" : "s"}`;

  return (
    <motion.div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeLogsPanel();
      }}
    >
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cf-logs-title"
        onKeyDown={onDialogKeyDown}
        initial={{ scale: 0.97, opacity: 0, y: 8 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.98, opacity: 0 }}
        transition={{ type: "spring", stiffness: 340, damping: 28 }}
        className="flex flex-col overflow-hidden rounded-[14px] border bg-[var(--color-surface-elevated)]"
        style={{
          // Fits in the window (including zoomed on small screens).
          height: "min(700px, calc(100vh - 32px))",
          width: "min(1080px, calc(100vw - 32px))",
          borderColor: "var(--color-border-strong)",
          boxShadow: "0 18px 48px -8px rgba(0,0,0,.7), 0 0 0 1px var(--color-accent-soft)",
        }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-[var(--color-border)] px-5 py-3">
          <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md bg-[var(--color-accent-soft)] text-[var(--color-accent-bright)]">
            <ScrollText className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="cf-logs-title"
              className="font-display text-[17px] leading-tight tracking-wide text-[var(--color-foreground)]"
            >
              Game log
            </h2>
            <p className="truncate text-[11px] text-[var(--color-foreground-muted)]">
              <span className="inline-flex items-center gap-1.5">
                {running && (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: "var(--color-success)" }}
                    aria-hidden
                  />
                )}
                {status}
              </span>
              {countLabel && <span> · {countLabel}</span>}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void copyVisible()}
            disabled={!filtered.length}
            title={
              filtersActive
                ? "Copy the visible lines (filters applied)"
                : "Copy the whole log to the clipboard"
            }
            className={`${TOOL_BTN} ${FOCUS_RING}`}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            onClick={() => void exportAll()}
            disabled={exporting}
            title="Save the full log (unfiltered) to a .log file in the launcher's logs folder"
            className={`${TOOL_BTN} ${FOCUS_RING}`}
          >
            {exporting ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {exporting ? "Exporting…" : "Export"}
          </button>
          <button
            type="button"
            onClick={closeLogsPanel}
            aria-label="Close the log"
            title="Close (Esc)"
            className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-[var(--color-foreground-subtle)] transition-colors hover:bg-[var(--color-surface-overlay)] hover:text-[var(--color-foreground)] ${FOCUS_RING}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] px-5 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Visible levels">
            {LEVELS.filter((l) => l.level !== "debug" || counts.debug > 0).map((l) => {
              const on = levels[l.level] !== false;
              return (
                <button
                  key={l.level}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleLevel(l.level)}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] transition-colors ${FOCUS_RING} ${
                    on
                      ? "border-[var(--color-border-strong)] bg-[var(--color-surface-overlay)] text-[var(--color-foreground)]"
                      : "border-[var(--color-border)] bg-transparent text-[var(--color-foreground-muted)] line-through decoration-1"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: on ? l.color : "var(--color-border-strong)" }}
                    aria-hidden
                  />
                  {l.label}
                  <span className="tabular-nums text-[var(--color-foreground-muted)]">
                    {nf.format(counts[l.level] ?? 0)}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className="flex h-7 items-center overflow-hidden rounded-full border border-[var(--color-border)]"
            role="group"
            aria-label="Visible stream"
          >
            {STREAMS.map((s) => (
              <button
                key={s.value}
                type="button"
                aria-pressed={stream === s.value}
                title={s.title}
                onClick={() => setStream(s.value)}
                className={`h-full px-2.5 font-mono text-[10.5px] transition-colors ${FOCUS_RING} ${
                  stream === s.value
                    ? "bg-[var(--color-surface-overlay)] text-[var(--color-foreground)]"
                    : "text-[var(--color-foreground-muted)] hover:text-[var(--color-foreground-subtle)]"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <label className="ml-auto flex h-7 min-w-[180px] flex-1 items-center gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-[var(--color-foreground-muted)] focus-within:border-[var(--color-border-strong)] sm:max-w-[300px]">
            <Search className="h-3.5 w-3.5 flex-shrink-0" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search (Ctrl+F)…"
              aria-label="Search the log"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-[12px] text-[var(--color-foreground)] outline-none placeholder:text-[var(--color-foreground-muted)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  searchRef.current?.focus();
                }}
                aria-label="Clear search"
                className={`flex h-4 w-4 items-center justify-center rounded hover:text-[var(--color-foreground)] ${FOCUS_RING}`}
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </label>

          <button
            type="button"
            aria-pressed={follow}
            onClick={() => (follow ? setFollow(false) : jumpToEnd())}
            title={
              follow
                ? "The log scrolls to new lines automatically. Click to pause."
                : "Resume auto-scroll (jump to the end)"
            }
            className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[11px] transition-colors ${FOCUS_RING} ${
              follow
                ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-foreground)]"
                : "border-[var(--color-border)] text-[var(--color-foreground-subtle)] hover:text-[var(--color-foreground)]"
            }`}
          >
            <ArrowDownToLine className="h-3.5 w-3.5" />
            {follow ? "Auto-scroll" : "Jump to end"}
          </button>
        </div>

        {/* Lines */}
        <div className="relative flex min-h-0 flex-1 flex-col bg-[var(--color-background)]">
          <div
            ref={scrollRef}
            onScroll={onScroll}
            tabIndex={0}
            role="log"
            aria-live="off"
            aria-label="Game log lines"
            className={`min-h-0 flex-1 overflow-auto font-mono text-[11.5px] ${FOCUS_RING} focus-visible:outline-offset-[-2px]`}
            style={{ tabSize: 4, lineHeight: `${ROW_H}px` }}
          >
            <div
              className="relative"
              style={{ height: filtered.length * ROW_H, minWidth: `${widthCh}ch` }}
            >
              <div style={{ transform: `translateY(${start * ROW_H}px)` }}>
                {windowLines.map((l) => (
                  <LogRow key={l.id} line={l} query={q} />
                ))}
              </div>
            </div>
          </div>

          {filtered.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
              <div className="pointer-events-auto max-w-sm text-center">
                <ScrollText className="mx-auto h-7 w-7 text-[var(--color-foreground-muted)]" />
                {total === 0 ? (
                  <>
                    <p className="mt-3 text-sm text-[var(--color-foreground)]">
                      The log is empty.
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--color-foreground-muted)]">
                      It fills up as soon as you launch the game and keeps the last
                      session until the next launch.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-3 text-sm text-[var(--color-foreground)]">
                      No lines match the filters.
                    </p>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className={`mt-3 ${TOOL_BTN} ${FOCUS_RING}`}
                    >
                      Reset filters
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer: export, errors, dropped lines */}
        {(notice || dropped > 0) && (
          <div className="flex flex-col gap-1.5 border-t border-[var(--color-border)] px-5 py-2.5 text-[11.5px]">
            {notice?.tone === "exported" && (
              <div className="flex flex-wrap items-center gap-2 text-[var(--color-foreground-subtle)]">
                <Check className="h-3.5 w-3.5 flex-shrink-0 text-[var(--color-success)]" />
                <span className="min-w-0 flex-1 break-all">
                  Log exported: <span className="font-mono text-[var(--color-foreground)]">{notice.path}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void revealExport(notice.path)}
                  className={`${TOOL_BTN} ${FOCUS_RING}`}
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Open folder
                </button>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  aria-label="Dismiss"
                  className={`flex h-6 w-6 items-center justify-center rounded text-[var(--color-foreground-muted)] hover:text-[var(--color-foreground)] ${FOCUS_RING}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {notice?.tone === "error" && (
              <div role="alert" className="flex items-start gap-2 text-[var(--color-danger)]">
                <span className="min-w-0 flex-1 leading-relaxed">{notice.text}</span>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  aria-label="Dismiss error"
                  className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded opacity-70 hover:opacity-100 ${FOCUS_RING}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {dropped > 0 && (
              <p className="text-[var(--color-foreground-muted)]">
                Only the last {nf.format(LOG_BUFFER_MAX)} lines are kept:{" "}
                {nf.format(dropped)} older line{dropped === 1 ? " was" : "s were"} dropped.
              </p>
            )}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

const TOOL_BTN =
  "inline-flex h-8 flex-shrink-0 items-center gap-1.5 rounded-md border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-[11.5px] text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-surface-overlay)] disabled:cursor-not-allowed disabled:opacity-50";

function LogRow({ line, query }: { line: LogEntry; query: string }) {
  const meta = LEVEL_META[line.level] ?? LEVEL_META.info;
  const raw = line.text.replace(/\t/g, "    ");
  const text =
    raw.length > RENDER_MAX
      ? `${raw.slice(0, RENDER_MAX)} … (+${nf.format(raw.length - RENDER_MAX)} characters, included when copying)`
      : raw;
  const strong = line.level === "error" || line.level === "warn";
  return (
    <div
      className="flex items-center gap-2 whitespace-pre pl-3 pr-4 hover:bg-white/[0.035]"
      style={{
        height: ROW_H,
        boxShadow: strong ? `inset 2px 0 0 ${meta.color}` : undefined,
        background:
          line.level === "error" ? "color-mix(in srgb, var(--color-danger) 7%, transparent)" : undefined,
      }}
    >
      <span className="w-[8ch] flex-shrink-0 text-[var(--color-foreground-muted)]">
        {formatLogTime(line.t)}
      </span>
      <span className="w-[6ch] flex-shrink-0 font-semibold" style={{ color: meta.color }}>
        {meta.tag}
      </span>
      <span
        style={{
          color: strong ? meta.color : line.level === "debug" ? meta.color : "var(--color-foreground)",
        }}
      >
        {highlight(text, query)}
      </span>
    </div>
  );
}

/** Highlights occurrences of `q` (already lower-case) in `text`. */
function highlight(text: string, q: string): ReactNode {
  if (!q) return text;
  const lower = text.toLowerCase();
  // Length-changing case folding (rare): skip highlighting rather than misalign.
  if (lower.length !== text.length) return text;
  const parts: ReactNode[] = [];
  let i = 0;
  let k = 0;
  for (let j = lower.indexOf(q); j >= 0; j = lower.indexOf(q, i)) {
    if (j > i) parts.push(text.slice(i, j));
    parts.push(
      <mark
        key={k++}
        className="rounded-[2px] bg-[var(--color-gold-soft)] text-[var(--color-gold-bright)]"
      >
        {text.slice(j, j + q.length)}
      </mark>,
    );
    i = j + q.length;
  }
  if (!parts.length) return text;
  if (i < text.length) parts.push(text.slice(i));
  return parts;
}

function tabCount(s: string): number {
  let n = 0;
  for (let i = s.indexOf("\t"); i >= 0; i = s.indexOf("\t", i + 1)) n++;
  return n;
}

/** First index whose id is >= `id` (ids are ascending). */
function lowerBoundById(list: readonly LogEntry[], id: number): number {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (list[mid].id < id) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
