import { useMemo } from "react";
import { create } from "zustand";
import {
  getLogsSnapshot,
  LOG_BUFFER_MAX,
  onLogBatch,
  type LogLevel,
  type LogLine,
  type LogStream,
} from "../lib/logs";
import { onTauriEvent, type UnlistenFn } from "../lib/tauri";

// Frontend game log buffer (LOG_BUFFER_MAX lines, oldest dropped first) + Logs
// view filters. Fed by game:log-batch via initLogsFeed(), started by
// initGameStore(), so lines are collected even when the Logs view is closed.
// The Rust buffer stays the source of truth: at startup and on each new
// session we resync with launcher_logs_snapshot.

/** Stored line: unique ascending `id` for React keys. */
export type LogEntry = LogLine & { id: number };

export type LogStreamFilter = LogStream | "all";

type LogsState = {
  lines: LogEntry[];
  /** Lines dropped from the buffer (too old) since the last clear. */
  dropped: number;
  levels: Record<LogLevel, boolean>;
  stream: LogStreamFilter;
  query: string;
  append: (lines: LogLine[]) => void;
  /** Replaces the whole buffer (backend snapshot). */
  replace: (lines: LogLine[]) => void;
  clear: () => void;
  /** Resyncs with the backend buffer without losing lines received while
   *  reading. Silent on failure (keeps the frontend buffer). */
  hydrate: () => Promise<void>;
  setLevel: (level: LogLevel, visible: boolean) => void;
  toggleLevel: (level: LogLevel) => void;
  setStream: (stream: LogStreamFilter) => void;
  setQuery: (query: string) => void;
  resetFilters: () => void;
};

const ALL_LEVELS: Record<LogLevel, boolean> = { error: true, warn: true, info: true, debug: true };

let seq = 0;
const tag = (lines: LogLine[]): LogEntry[] => lines.map((l) => ({ ...l, id: ++seq }));

// Lines received during an ongoing hydrate() (null otherwise), and a
// generation so a stale snapshot doesn't overwrite a newer one.
let pending: LogLine[] | null = null;
let hydrateGen = 0;

const lineKey = (l: LogLine) => `${l.t}|${l.stream}|${l.text}`;

/** Snapshot + lines received while reading it, without duplicates at the
 *  seam (several lines can share a timestamp). */
function mergeSnapshot(snapshot: LogLine[], received: LogLine[]): LogLine[] {
  if (!snapshot.length) return received;
  const lastT = snapshot[snapshot.length - 1].t;
  const boundary = new Map<string, number>();
  for (let i = snapshot.length - 1; i >= 0 && snapshot[i].t === lastT; i--) {
    const k = lineKey(snapshot[i]);
    boundary.set(k, (boundary.get(k) ?? 0) + 1);
  }
  const extra: LogLine[] = [];
  for (const l of received) {
    if (l.t < lastT) continue;
    if (l.t === lastT) {
      const k = lineKey(l);
      const n = boundary.get(k) ?? 0;
      if (n > 0) {
        boundary.set(k, n - 1);
        continue;
      }
    }
    extra.push(l);
  }
  return extra.length ? snapshot.concat(extra) : snapshot;
}

export const useLogsStore = create<LogsState>((set, get) => ({
  lines: [],
  dropped: 0,
  levels: { ...ALL_LEVELS },
  stream: "all",
  query: "",

  append: (incoming) => {
    if (!incoming.length) return;
    if (pending) pending.push(...incoming);
    set((s) => {
      const next = s.lines.concat(tag(incoming));
      const over = next.length - LOG_BUFFER_MAX;
      return over > 0
        ? { lines: next.slice(over), dropped: s.dropped + over }
        : { lines: next };
    });
  },

  replace: (all) => {
    const over = Math.max(0, all.length - LOG_BUFFER_MAX);
    set({ lines: tag(over ? all.slice(over) : all), dropped: 0 });
  },

  clear: () => set({ lines: [], dropped: 0 }),

  hydrate: async () => {
    const gen = ++hydrateGen;
    pending = [];
    try {
      const snapshot = await getLogsSnapshot();
      if (gen !== hydrateGen) return;
      const received = pending ?? [];
      // Backend has no buffer (missing command or no session yet): keep
      // what the frontend already received.
      if (snapshot.length || !get().lines.length) get().replace(mergeSnapshot(snapshot, received));
    } catch (e) {
      console.warn("[logs] could not read the launcher buffer:", e);
    } finally {
      if (gen === hydrateGen) pending = null;
    }
  },

  setLevel: (level, visible) => set((s) => ({ levels: { ...s.levels, [level]: visible } })),
  toggleLevel: (level) => set((s) => ({ levels: { ...s.levels, [level]: !s.levels[level] } })),
  setStream: (stream) => set({ stream }),
  setQuery: (query) => set({ query }),
  resetFilters: () => set({ levels: { ...ALL_LEVELS }, stream: "all", query: "" }),
}));

/** Visible lines per filters (level, stream, case-insensitive text). */
export function filterLogs(
  lines: readonly LogEntry[],
  levels: Record<LogLevel, boolean>,
  stream: LogStreamFilter,
  query: string,
): LogEntry[] {
  const q = query.trim().toLowerCase();
  const allLevels = levels.error && levels.warn && levels.info && levels.debug;
  if (allLevels && stream === "all" && !q) return lines as LogEntry[];
  return lines.filter(
    (l) =>
      levels[l.level] !== false &&
      (stream === "all" || l.stream === stream) &&
      (!q || l.text.toLowerCase().includes(q)),
  );
}

/** Filtered lines, recomputed only when the buffer or a filter changes. */
export function useFilteredLogs(): LogEntry[] {
  const lines = useLogsStore((s) => s.lines);
  const levels = useLogsStore((s) => s.levels);
  const stream = useLogsStore((s) => s.stream);
  const query = useLogsStore((s) => s.query);
  return useMemo(() => filterLogs(lines, levels, stream, query), [lines, levels, stream, query]);
}

/** Line count per level in the buffer (filter badges). */
export function useLogCounts(): Record<LogLevel, number> {
  const lines = useLogsStore((s) => s.lines);
  return useMemo(() => {
    const c: Record<LogLevel, number> = { error: 0, warn: 0, info: 0, debug: 0 };
    for (const l of lines) c[l.level] = (c[l.level] ?? 0) + 1;
    return c;
  }, [lines]);
}

/**
 * Wires the buffer to game:log-batch and resyncs it with the backend (at
 * startup then on each new session). Called by initGameStore(); returns the
 * stop function.
 */
export function initLogsFeed(): () => void {
  let cancelled = false;
  const unlistens: UnlistenFn[] = [];
  const keep = (p: Promise<UnlistenFn>) =>
    p
      .then((fn) => (cancelled ? fn() : unlistens.push(fn)))
      .catch((e: unknown) => console.warn("[logs] listen failed:", e));

  keep(onLogBatch((lines) => useLogsStore.getState().append(lines)));
  keep(
    onTauriEvent("game:started", () => {
      // New session: empty buffer. game.rs clears its own at spawn and emits
      // game:started before the session's first batch, so anything the
      // frontend still holds is from the previous one. Then resync with the
      // backend: an empty frontend buffer lets hydrate() take the snapshot,
      // or the lines received while reading it.
      const st = useLogsStore.getState();
      st.clear();
      void st.hydrate();
    }),
  );
  void useLogsStore.getState().hydrate();

  return () => {
    cancelled = true;
    for (const fn of unlistens.splice(0)) fn();
  };
}
