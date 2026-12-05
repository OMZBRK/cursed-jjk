import { create } from "zustand";

// Open state of the "Game log" panel (LogsPanel). One panel for the whole
// launcher, mounted once in the authenticated layout; any component opens it
// with openLogsPanel() (diagnostic toast, crash screen, home, DevTools console).

type LogsPanelState = {
  open: boolean;
  /** Bumped on every open: the panel resyncs (end of log, Rust buffer
   *  re-read) even if it was already open. */
  openNonce: number;
};

export const useLogsPanelStore = create<LogsPanelState>(() => ({
  open: false,
  openNonce: 0,
}));

export function openLogsPanel(): void {
  useLogsPanelStore.setState((s) => ({ open: true, openNonce: s.openNonce + 1 }));
}

export function closeLogsPanel(): void {
  useLogsPanelStore.setState({ open: false });
}
