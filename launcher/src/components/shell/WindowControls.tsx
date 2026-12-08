import type { ButtonHTMLAttributes } from "react";
import { Minus, X } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isTauri } from "../../lib/tauri";

// Top-right window controls. No "maximize": the window is resizable:false
// (see tauri.conf.json), so fullscreen/restore makes no sense.
//
// Stacked above the drag region via z-index + absolute positioning. Buttons
// carry .no-drag to stay clickable; the rest of the top strip (.drag-region
// from App.tsx) handles window dragging.
//
// 32×28 per button (12px icons): comfortable mouse/keyboard target within
// the 32px strip. Pages keep content out of this area (top 4 → 32px, 72px
// from the right).
//
// Close: win.close() goes through CloseRequested on the Rust side
// (src-tauri/src/tray.rs), like Alt+F4. With closeToTray on (default) the
// window hides in the tray; otherwise the launcher quits.
export function WindowControls() {
  async function run(action: "minimize" | "close") {
    if (!isTauri) return;
    try {
      const win = getCurrentWindow();
      await (action === "minimize" ? win.minimize() : win.close());
    } catch (e) {
      console.warn(`[window] ${action} failed:`, e);
    }
  }

  return (
    <div className="no-drag absolute right-1.5 top-1 z-50 flex items-center gap-0.5">
      <WindowButton onClick={() => void run("minimize")} aria-label="Minimise" title="Minimise">
        <Minus className="h-3 w-3" strokeWidth={2.5} aria-hidden />
      </WindowButton>
      <WindowButton
        onClick={() => void run("close")}
        aria-label="Close the launcher"
        title="Close"
        variant="danger"
      >
        <X className="h-3 w-3" strokeWidth={2.5} aria-hidden />
      </WindowButton>
    </div>
  );
}

type WindowButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "danger";
};

function WindowButton({ children, variant, ...rest }: WindowButtonProps) {
  return (
    <button
      type="button"
      className={[
        "flex h-7 w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-foreground-muted)] transition-colors focus-visible:outline-offset-[-2px]",
        variant === "danger"
          ? "hover:bg-[var(--color-danger)] hover:text-white focus-visible:bg-[var(--color-danger)] focus-visible:text-white"
          : "hover:bg-white/8 hover:text-[var(--color-foreground)] focus-visible:bg-white/8 focus-visible:text-[var(--color-foreground)]",
      ].join(" ")}
      {...rest}
    >
      {children}
    </button>
  );
}
