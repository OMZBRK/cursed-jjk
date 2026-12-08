import { create } from "zustand";
import type { GameDiagnostic } from "../lib/launcher";

// Keeps the LAST mod-related diagnostic emitted during the current run
// (LogAnalyzer game:diagnostic). Used to suggest a likely cause in the crash
// report (GameCrashModal.suspectedMod): a MOD_MC_VERSION_MISMATCH right
// before a crash is very likely the culprit.
//
// Fed by CrashStub (game:diagnostic listener) and reset by PlayButton at each
// launch so a previous run's diagnostic doesn't leak into the next report.

const MOD_DIAGNOSTIC_CODES = new Set([
  "MOD_MC_VERSION_MISMATCH",
  "FABRIC_MOD_RESOLUTION_FAILED",
  "MODS_PURGED",
]);

/** True if the diagnostic code points to a mod-related problem. */
export function isModDiagnostic(code: string): boolean {
  return MOD_DIAGNOSTIC_CODES.has(code);
}

/**
 * Derives a suspectedMod {filename, reason} from a mod diagnostic.
 * GameDiagnostic has no dedicated filename field, so a .jar name is extracted
 * from message/details when possible, otherwise a generic label.
 */
export function toSuspectedMod(
  d: GameDiagnostic,
): { filename: string; reason: string } {
  const haystack = `${d.details ?? ""}\n${d.message}`;
  const jar = haystack.match(/[\w.\-+]+\.jar/);
  return {
    filename: jar ? jar[0] : "Incompatible mod",
    reason: d.message,
  };
}

type DiagnosticsState = {
  lastModDiagnostic: GameDiagnostic | null;
  setModDiagnostic: (d: GameDiagnostic) => void;
  clear: () => void;
};

export const useDiagnosticsStore = create<DiagnosticsState>((set) => ({
  lastModDiagnostic: null,
  setModDiagnostic: (d) => set({ lastModDiagnostic: d }),
  clear: () => set({ lastModDiagnostic: null }),
}));
