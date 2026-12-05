import { Suspense, useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router";
import { Rail } from "./shell/Rail";
import { TopBar } from "./shell/TopBar";
import { StatusBar } from "./shell/StatusBar";
import { DiagnosticToast } from "./DiagnosticToast";
import { OfflineBanner } from "./system/OfflineBanner";
import { GameCrashModal } from "./system/GameCrashModal";
import { CrashStub } from "./system/CrashStub";
import { DevHelpers } from "./system/DevHelpers";
import { RouteErrorBoundary, RouteFallback } from "./shell/RouteBoundary";
import { startNetworkStatusPolling } from "../lib/network-status";
import { initGameStore, useGameRunning } from "../stores/game-store";
import { usePolling } from "../hooks/use-polling";
import { refreshAccess } from "../lib/auth";
import { useAuthStore } from "../stores/auth-store";

// The API access token lives 15 min: rotate it every 10 min, and on focus if
// the window stayed in the background longer (WebView timers are throttled
// while hidden).
const ACCESS_REFRESH_MS = 10 * 60_000;

// AppShell: 72px icon rail + main (top bar, page, status bar). WindowControls + drag region are rendered
// from App.tsx (top-level).
//
// System modals and the offline banner live here as they only make sense
// for a signed-in user:
//   - OfflineBanner: driven by network-store (API /health ping, 12s)
//   - GameCrashModal: driven by crash-store, fed by the Tauri game:crashed
//     event (and window.__cursed.crash in dev via DevHelpers)
//   - CrashStub: invisible; wires game:crashed -> crash-store.
//   - DiagnosticToast: in-app LogAnalyzer toasts during launch.
//
// While a game runs (game-store.running), periodic polls pause (no network
// or CPU taken from the game) and one round fires when it ends. Only the
// access token refresh continues: a session can outlive the token.
//
// UpdateController is rendered top-level in App.tsx to poll from boot, even
// on the login screen.
export function AuthenticatedLayout() {
  const { pathname } = useLocation();
  const gameRunning = useGameRunning();
  const mainRef = useRef<HTMLDivElement>(null);

  // "Game running" state + log collection (ref-counted: CrashStub calls it
  // too, without duplicate listeners).
  useEffect(() => initGameStore(), []);

  // <html data-game="running"> freezes looping CSS animations during the
  // game (see globals.css).
  useEffect(() => {
    const root = document.documentElement;
    if (gameRunning) root.dataset.game = "running";
    else delete root.dataset.game;
    return () => {
      delete root.dataset.game;
    };
  }, [gameRunning]);

  // Ping /v1/health every 12s for the OfflineBanner. Paused during a game,
  // restarted (with an immediate ping) when it ends.
  useEffect(() => {
    if (gameRunning) return;
    return startNetworkStatusPolling();
  }, [gameRunning]);

  // Access token rotation: never paused (see header).
  const lastRefreshAt = useRef(Date.now());
  const refreshNow = usePolling(
    async () => {
      lastRefreshAt.current = Date.now();
      try {
        const fresh = await refreshAccess();
        if (fresh) useAuthStore.getState().setUser(fresh);
      } catch (e) {
        // No immediate impact: the next rejected request will return an
        // explicit "session expired, sign in again".
        console.warn("[auth] access token refresh failed:", e);
      }
    },
    ACCESS_REFRESH_MS,
    { pauseWhileGame: false, immediate: false },
  );
  useEffect(() => {
    const onFocus = () => {
      if (Date.now() - lastRefreshAt.current > ACCESS_REFRESH_MS) refreshNow();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshNow]);

  return (
    <div className="cf-app-shell flex h-full w-full overflow-hidden">
      <button
        type="button"
        className="cf-skip-link"
        onClick={() => mainRef.current?.focus()}
      >
        Skip to content
      </button>
      <Rail />
      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-transparent">
        <TopBar />
        <OfflineBanner />
        {/* Suspense and error boundary ABOVE the keyed container: during a
            navigation the current page stays visible until the next chunk is
            ready instead of a blank screen. A crashing page only takes down
            the content area; the sidebar stays usable. */}
        <RouteErrorBoundary resetKey={pathname}>
          <Suspense fallback={<RouteFallback />}>
            {/* key = pathname: each page starts at the top (the scroll container
                was shared) + short fade-in. Opacity only: no transform that
                would trap the pages' position:fixed elements. */}
            <div
              key={pathname}
              ref={mainRef}
              id="cf-main"
              tabIndex={-1}
              className="cf-route-view flex-1 overflow-y-auto"
            >
              <Outlet />
            </div>
          </Suspense>
        </RouteErrorBoundary>
        <StatusBar />
      </main>
      <DiagnosticToast />
      <GameCrashModal />
      <CrashStub />
      <DevHelpers />
    </div>
  );
}
