import type { ReactNode } from "react";
import { createPortal } from "react-dom";

// Renders full-screen overlays (lightbox, modals) directly under <body>.
// Pages set `isolation: isolate` (.cf-pattern-overlay): a `position: fixed`
// rendered inside the page stays trapped in that stacking context and ends up
// UNDER the rail (z-index 2), whatever its own z-index.
export function Portal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body);
}
