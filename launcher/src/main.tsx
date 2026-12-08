import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router";
import "./styles/globals.css";
import "./styles/cursed.css";

async function start(): Promise<void> {
  const { App } = await import("./App");
  const tree = (
    <BrowserRouter>
      <App />
    </BrowserRouter>
  );
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>{tree}</React.StrictMode>,
  );

  // Once React is mounted, fade out the preload splash from index.html.
  // Short delay so the app's first frame can paint, avoiding a flash between
  // the splash disappearing and the React UI appearing.
  const preloadEl = document.getElementById("cf-preload");
  if (preloadEl) {
    // Double requestAnimationFrame to wait for React's first paint before
    // removing the splash.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        preloadEl.classList.add("is-hidden");
        // Remove from the DOM after the transition (280ms in CSS) to free
        // the nodes.
        window.setTimeout(() => {
          preloadEl.remove();
        }, 320);
      });
    });
  }
}

start().catch((e: unknown) => console.error("[boot] could not start the UI:", e));
