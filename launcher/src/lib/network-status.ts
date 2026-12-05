import { invoke } from "./tauri";
import { useNetworkStore } from "../stores/network-store";

const PING_INTERVAL_MS = 12_000;
const SUCCESS_BANNER_TTL_MS = 4_000;

let pingTimer: number | null = null;
let successTimer: number | null = null;

/** Result of network_ping_health: `cause` only on failure. */
export type HealthPing = { ok: boolean; cause: string | null };

/**
 * One /health ping. network_ping_health never rejects (error wrapped on the
 * Rust side); the catch is only a safety net for browser-only mode, where
 * invoke() returns undefined. Tolerates the legacy boolean return.
 */
export async function pingHealth(): Promise<HealthPing> {
  try {
    const r = await invoke<HealthPing | boolean | undefined>("network_ping_health");
    if (typeof r === "boolean") return { ok: r, cause: null };
    if (r && typeof r === "object") {
      return { ok: r.ok === true, cause: typeof r.cause === "string" && r.cause ? r.cause : null };
    }
    return { ok: false, cause: null };
  } catch (e) {
    console.warn("[network] ping failed:", e);
    return { ok: false, cause: null };
  }
}

async function tick(): Promise<void> {
  const prev = useNetworkStore.getState().status;
  const { ok, cause } = await pingHealth();
  const next = ok ? "online" : "offline";

  if (next === prev) {
    // Status unchanged: only update lastCheckedAt (and the cause).
    useNetworkStore.getState().setStatus(next, { cause });
    return;
  }

  // Transition. On offline → online, show the "Connection restored" banner
  // for SUCCESS_BANNER_TTL_MS.
  const justRecovered = prev === "offline" && next === "online";
  useNetworkStore.getState().setStatus(next, { justRecovered, cause });

  if (justRecovered) {
    if (successTimer !== null) window.clearTimeout(successTimer);
    successTimer = window.setTimeout(() => {
      // Only reset the flag, not the status (it may have changed since).
      const current = useNetworkStore.getState();
      if (current.status === "online") {
        current.setStatus("online", { justRecovered: false });
      }
      successTimer = null;
    }, SUCCESS_BANNER_TTL_MS);
  }
}

export function startNetworkStatusPolling(): () => void {
  if (pingTimer !== null) return stopNetworkStatusPolling;

  void tick();
  pingTimer = window.setInterval(() => {
    void tick();
  }, PING_INTERVAL_MS);

  return stopNetworkStatusPolling;
}

export function stopNetworkStatusPolling(): void {
  if (pingTimer !== null) {
    window.clearInterval(pingTimer);
    pingTimer = null;
  }
  if (successTimer !== null) {
    // This timer was meant to hide "Connection restored": without it the
    // banner would stay until polling resumes (end of session). Clear the
    // flag right away.
    window.clearTimeout(successTimer);
    successTimer = null;
    if (useNetworkStore.getState().justRecovered) {
      useNetworkStore.setState({ justRecovered: false });
    }
  }
}
