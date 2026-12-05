import { lazy, Suspense, useEffect, type ComponentType } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { MotionConfig } from "framer-motion";
import { AuthenticatedLayout } from "./components/AuthenticatedLayout";
import { ResumeSplash } from "./components/ResumeSplash";
import { WindowControls } from "./components/shell/WindowControls";
import { RouteErrorBoundary, RouteFallback } from "./components/shell/RouteBoundary";
import { UpdateController } from "./components/system/UpdateController";
import { useAuthStore } from "./stores/auth-store";
import { useSettingsStore } from "./stores/settings-store";
import { resumeSession } from "./lib/auth";
import { formatIpcError, isIpcErrorKind } from "./lib/errors";

// Lazy-loaded pages: the startup bundle only holds the shell (layout,
// sidebar, splash). Each page has its own chunk; `preload` starts its import
// without rendering. Login + Home preload during session resume (one shows
// right after), the rest when the browser is idle, so navigation is instant.
type PageModule<K extends string> = Record<K, ComponentType>;

function page<M extends PageModule<K>, K extends string>(load: () => Promise<M>, name: K) {
  let pending: Promise<{ default: ComponentType }> | null = null;
  // Promise shared by preload() and React.lazy: a single import.
  const factory = () => (pending ??= load().then((m) => ({ default: m[name] })));
  return Object.assign(lazy(factory), { preload: factory });
}

const Login = page(() => import("./routes/Login"), "Login");
const Home = page(() => import("./routes/Home"), "Home");
const Mods = page(() => import("./routes/Mods"), "Mods");
const Rules = page(() => import("./routes/Rules"), "Rules");
const RuleDetail = page(() => import("./routes/RuleDetail"), "RuleDetail");
const Patchnotes = page(() => import("./routes/Patchnotes"), "Patchnotes");
const Settings = page(() => import("./routes/Settings"), "Settings");

const IDLE_PAGES = [Mods, Rules, RuleDetail, Patchnotes, Settings];

/** Preloads the remaining pages when the main thread is idle. */
function preloadWhenIdle(): () => void {
  const run = () => {
    for (const p of IDLE_PAGES) {
      p.preload().catch((e: unknown) => console.warn("[ui] page preload failed:", e));
    }
  };
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(run, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 1500);
  return () => window.clearTimeout(id);
}

// Sidebar rail width, used to place the non-draggable spacer above the
// sidebar when signed in (its top 32px hold the clickable brand lockup, which
// the drag area must not swallow). Must match .cf-rail in globals.css (232px).
const SIDEBAR_WIDTH = 232;
const DRAG_HEIGHT = 32;

export function App() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isResuming = useAuthStore((s) => s.isResuming);
  const user = useAuthStore((s) => s.user);
  const discordGateSkipped = useAuthStore((s) => s.discordGateSkipped);
  const location = useLocation();
  const setSession = useAuthStore((s) => s.setSession);
  const setResuming = useAuthStore((s) => s.setResuming);
  const loadSavedAccounts = useAuthStore((s) => s.loadSavedAccounts);
  const font = useSettingsStore((s) => s.ui.font);

  // Applies the chosen display font (localStorage UI pref) on <html>.
  // A single data-font attribute drives the --font-sans swap (see globals.css
  // :root[data-font="arcade"]). Runs at boot and on every toggle change.
  useEffect(() => {
    const root = document.documentElement;
    if (font === "arcade") root.dataset.font = "arcade";
    else delete root.dataset.font;
  }, [font]);

  useEffect(() => {
    let cancelled = false;
    // One of these pages shows right after resume: load their code while the
    // splash is on screen.
    void Login.preload().catch(() => {});
    void Home.preload().catch(() => {});
    (async () => {
      const loadAccounts = loadSavedAccounts().catch(() => {
        // First boot: no saved-accounts.json, start with savedAccounts = [].
        // Nothing to report.
      });
      try {
        const session = await resumeSession();
        if (!cancelled) setSession(session);
      } catch (e) {
        // Resume failed (session expired, API unreachable…): fall back to
        // /login with the real cause shown at the Microsoft step (otherwise
        // the player would redo OAuth only to hit it again). Stay silent only
        // when there's simply nothing to resume.
        console.warn("[auth] session resume failed:", e);
        if (!cancelled && !isIpcErrorKind(e, "no_stored_credentials", "stored_credentials_expired")) {
          useAuthStore.getState().setError(formatIpcError(e, "Could not resume your session"));
        }
      } finally {
        await loadAccounts;
        if (!cancelled) setResuming(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setSession, setResuming, loadSavedAccounts]);

  // Top drag-region strip: transparent, 32px, full width on screens without
  // a sidebar (login + resume), with a non-interactive spacer above the
  // sidebar on signed-in screens so the logo click isn't swallowed.
  // WindowControls sit above at z-50 (see component).
  // Welcome screen (two steps): Microsoft AND Discord accounts are required.
  // Until Discord is linked, an authenticated user stays on /login (step 2
  // of the welcome card).
  const needsDiscord = isAuthenticated && !user?.discord && !discordGateSkipped;
  const canEnter = isAuthenticated && !needsDiscord;
  const showSidebarSpacer = canEnter && !isResuming && location.pathname !== "/login";

  // Once inside the launcher, remaining pages load when idle.
  useEffect(() => {
    if (!canEnter || isResuming) return;
    return preloadWhenIdle();
  }, [canEnter, isResuming]);

  return (
    // reducedMotion="user": framer-motion disables movement / scale animations
    // when Windows asks for reduced motion.
    <MotionConfig reducedMotion="user">
      <div className="relative h-screen overflow-hidden bg-background">
        <div className="relative flex h-full min-h-0 flex-col">
          {isResuming ? (
            <ResumeSplash />
          ) : (
            <RouteErrorBoundary resetKey={location.pathname}>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route path="/login" element={<Login />} />

                  <Route
                    element={canEnter ? <AuthenticatedLayout /> : <Navigate to="/login" replace />}
                  >
                    <Route path="/home" element={<Home />} />
                    <Route path="/shop" element={<PlaceholderPage title="Shop" />} />
                    <Route path="/mods" element={<Mods />} />
                    <Route path="/rules" element={<Rules />} />
                    <Route path="/rules/:slug" element={<RuleDetail />} />
                    <Route path="/patchnotes" element={<Patchnotes />} />
                    <Route path="/docs" element={<PlaceholderPage title="Guide" />} />
                    <Route path="/settings" element={<Settings />} />
                  </Route>

                  <Route path="*" element={<Navigate to={canEnter ? "/home" : "/login"} replace />} />
                </Routes>
              </Suspense>
            </RouteErrorBoundary>
          )}
        </div>

        {/* Drag region + WindowControls: top-level, visible on every screen
            (login, resume, authenticated). */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-40 flex"
          style={{ height: DRAG_HEIGHT }}
          aria-hidden
        >
          {showSidebarSpacer && <div style={{ width: SIDEBAR_WIDTH }} aria-hidden />}
          <div className="drag-region pointer-events-auto flex-1" />
        </div>
        <WindowControls />

        {/* Updater mounted top-level to poll from boot, even on login /
            resume, otherwise a user who doesn't sign in right away never sees
            the update modal. It renders null while state.kind === 'idle'. */}
        <UpdateController />
      </div>
    </MotionConfig>
  );
}

// Sections announced but not built yet (Shop, Guide).
function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="cf-radial-bg-strong cf-pattern-overlay flex h-full items-center justify-center px-8">
      <div className="max-w-md text-center">
        <span className="inline-block rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 text-2xs font-bold uppercase tracking-[0.14em] text-accent">
          Soon
        </span>
        <h1 className="mt-4 font-display text-4xl tracking-wide text-foreground">{title}</h1>
        <p className="mt-3 text-[13px] leading-relaxed text-foreground-subtle">
          This section arrives in a future launcher update.
        </p>
      </div>
    </div>
  );
}
