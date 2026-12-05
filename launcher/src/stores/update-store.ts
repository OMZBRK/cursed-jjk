import { create } from "zustand";

// Store shared by useUpdater (which polls tauri-plugin-updater) and the
// Sidebar (which pulses the logo when an update is available). useUpdater
// owns the technical flow (check, download, install, relaunch); this store
// only broadcasts the flag.
//
// `ignored` is set when the user clicks "Later" or "Skip this version".
// While ignored is true the pulse stays visible as a gentle reminder
// (vs the blocking modal).
type UpdateState = {
  available: boolean;
  ignored: boolean;
  setAvailable: (v: boolean) => void;
  setIgnored: (v: boolean) => void;
  /** Bumped to ask useUpdater to reopen the modal despite "Later"/"Skip"
   *  (click on the pulsing logo). */
  openNonce: number;
  requestOpen: () => void;
};

export const useUpdateStore = create<UpdateState>((set) => ({
  available: false,
  ignored: false,
  setAvailable: (available) => set({ available }),
  setIgnored: (ignored) => set({ ignored }),
  openNonce: 0,
  requestOpen: () => set((s) => ({ openNonce: s.openNonce + 1 })),
}));
