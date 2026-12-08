import { create } from "zustand";
import type { DownloadProgress, LaunchProgress } from "../lib/launcher";

export type LaunchPhase =
  | "idle"
  | "checking"
  | "downloading"
  | "launching"
  | "ready"
  | "running"
  | "blocked";

type LaunchState = {
  phase: LaunchPhase;
  progress: number;
  serverOnline: number;
  /** Latest `launch:progress` (launch preparation) and `manifest:progress`
   *  ("Update" download). Kept here and filled by CrashStub (always
   *  mounted), not in PlayButton's local state: otherwise returning to home
   *  mid-preparation reset the bar to 0% until the next chunk. Reset to null
   *  when the phase returns to ready/idle, and at game start and end. */
  launchProgress: LaunchProgress | null;
  downloadProgress: DownloadProgress | null;
  /** Bumped to request a game relaunch from outside PlayButton (e.g. the
   *  crash modal's "Relaunch" button). PlayButton watches this nonce and
   *  replays its launch logic; it remains the sole owner of the flow
   *  (update check + phases). */
  relaunchNonce: number;
  /** Dev only (window.__cursed.download.demo): forces the download bar to
   *  show this 0..1 value. null = normal. */
  demoProgress: number | null;
  setDemoProgress: (p: number | null) => void;
  setPhase: (p: LaunchPhase) => void;
  setProgress: (p: number) => void;
  setLaunchProgress: (p: LaunchProgress | null) => void;
  setDownloadProgress: (p: DownloadProgress | null) => void;
  requestRelaunch: () => void;
};

export const useLaunchStore = create<LaunchState>((set) => ({
  phase: "idle",
  progress: 0,
  serverOnline: 0,
  launchProgress: null,
  downloadProgress: null,
  relaunchNonce: 0,
  demoProgress: null,
  setDemoProgress: (demoProgress) => set({ demoProgress }),
  setPhase: (phase) =>
    set(
      phase === "ready" || phase === "idle"
        ? { phase, launchProgress: null, downloadProgress: null }
        : { phase },
    ),
  setProgress: (progress) => set({ progress }),
  setLaunchProgress: (launchProgress) => set({ launchProgress }),
  setDownloadProgress: (downloadProgress) => set({ downloadProgress }),
  requestRelaunch: () => set((s) => ({ relaunchNonce: s.relaunchNonce + 1 })),
}));
