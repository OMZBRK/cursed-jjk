import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, Loader2, RefreshCw, RotateCcw } from "lucide-react";
import { formatIpcError } from "../../lib/errors";

// Shell for lazy-loaded pages (App.tsx + AuthenticatedLayout):
//   - RouteFallback: subtle indicator while a page chunk loads (hidden for
//     the first 200 ms, see .cf-route-fallback);
//   - RouteErrorBoundary: a page that crashes (or whose chunk fails to load)
//     shows the real cause + what to do instead of a blank window.
//     Navigation (resetKey = pathname) resets it.

export function RouteFallback() {
  return (
    <div className="cf-route-fallback" role="status" aria-live="polite">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      <span>Loading page…</span>
    </div>
  );
}

// Page chunk not found: launcher file missing, locked or quarantined
// (antivirus), or the launcher was updated under the open page.
const CHUNK_ERROR_RE =
  /dynamically imported module|importing a module script failed|error loading dynamically imported module|failed to fetch dynamically/i;

/** Display message for a page render or load error. */
export function describeRouteError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  if (CHUNK_ERROR_RE.test(raw)) {
    return "Part of the launcher failed to load (a file is missing or blocked, often by your antivirus). Reload the launcher; if it keeps happening, reinstall it from the Cursed Floors website.";
  }
  return formatIpcError(error, "This page ran into an unexpected error");
}

type BoundaryProps = {
  /** Changes on every navigation: the error is cleared when switching pages. */
  resetKey: string;
  children: ReactNode;
};

type BoundaryState = { failed: boolean; error: unknown };

export class RouteErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false, error: null };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { failed: true, error };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("[ui] page error:", error, info.componentStack);
  }

  componentDidUpdate(prev: BoundaryProps) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) {
      this.setState({ failed: false, error: null });
    }
  }

  private retry = () => this.setState({ failed: false, error: null });

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="cf-route-error">
        <div className="cf-route-error-card" role="alert">
          <AlertTriangle className="h-6 w-6 text-[var(--color-warning)]" aria-hidden />
          <h1 className="cf-route-error-title">Page unavailable</h1>
          <p className="cf-route-error-message">{describeRouteError(this.state.error)}</p>
          <div className="cf-route-error-actions">
            <button
              type="button"
              className="cf-head-btn cf-head-btn--primary"
              onClick={this.retry}
            >
              <RotateCcw className="h-3 w-3" aria-hidden />
              Retry
            </button>
            {/* Go back to the root rather than reload() the deep URL: session
                resume replays the whole startup flow. */}
            <button
              type="button"
              className="cf-head-btn"
              onClick={() => window.location.replace("/")}
            >
              <RefreshCw className="h-3 w-3" aria-hidden />
              Reload launcher
            </button>
          </div>
        </div>
      </div>
    );
  }
}
