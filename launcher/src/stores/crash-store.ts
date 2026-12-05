import { create } from "zustand";

// Frontend crash report. Fed by the Tauri `game:crashed` event emitted by the
// backend (src-tauri/src/launcher/game.rs::await_game_end) when the JVM exits
// with an unrequested non-zero status. Event → report mapping lives in
// CrashStub.tsx. In dev, window.__cursed.crash (DevHelpers.tsx) can also
// trigger the modal manually.
export type GameCrashReport = {
  /** JVM exit code (e.g. 255 = fatal crash). null = unknown (process killed
   *  by a signal, or unreadable status). */
  exitCode: number | null;
  /** Short message shown as the modal subtitle. */
  summary: string;
  /** Raw exception that closed the game (`java.lang.Foo: …`), shown in
   *  monospace under the summary. Missing or null if unknown. */
  details?: string | null;
  /** Mod blamed by LogAnalyzer (filename + version), or null. */
  suspectedMod: { filename: string; reason: string } | null;
  /** Full log file path (last-stderr.txt), for Copy / Show. */
  logPath: string | null;
  /** Last ~100 stderr lines, shown right away in the modal without
   *  re-reading the file. null if unavailable. */
  stderrTail: string | null;
};

type CrashState = {
  report: GameCrashReport | null;
  open: (report: GameCrashReport) => void;
  close: () => void;
};

export const useCrashStore = create<CrashState>((set) => ({
  report: null,
  open: (report) => set({ report }),
  close: () => set({ report: null }),
}));
