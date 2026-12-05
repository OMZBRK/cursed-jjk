import { create } from "zustand";

// Connectivity as seen by the frontend; drives the OfflineBanner. The real
// check is done by lib/network-status.ts, which calls the Tauri command
// network_ping_health every 12s.
export type NetworkStatus = "checking" | "online" | "offline";

type NetworkState = {
  status: NetworkStatus;
  lastCheckedAt: number | null;
  /** True right after going offline → online: the banner stays in its
   *  "success" variant for 4s. Reset by a timer. */
  justRecovered: boolean;
  /** Lets the user hide the offline banner without a network reset.
   *  Reset when going offline again later. */
  dismissed: boolean;
  /** Cause of the last failure ("timed out", "HTTP 502…"), otherwise null. */
  cause: string | null;
  setStatus: (
    status: NetworkStatus,
    opts?: { justRecovered?: boolean; cause?: string | null },
  ) => void;
  setDismissed: (v: boolean) => void;
};

export const useNetworkStore = create<NetworkState>((set) => ({
  status: "checking",
  lastCheckedAt: null,
  justRecovered: false,
  dismissed: false,
  cause: null,
  setStatus: (status, opts) =>
    set((s) => ({
      status,
      lastCheckedAt: Date.now(),
      justRecovered: opts?.justRecovered ?? false,
      cause: status === "offline" ? (opts?.cause ?? s.cause) : null,
      // Going offline again re-enables the banner even if the user dismissed
      // it before. Otherwise (online or checking), keep the current value.
      dismissed: status === "offline" ? false : s.dismissed,
    })),
  setDismissed: (dismissed) => set({ dismissed }),
}));
