// Thin wrappers around @tauri-apps/api for frontend → Rust backend IPC.
// The frontend NEVER makes direct HTTP calls: everything goes through
// #[tauri::command] handlers on the Rust side.
//
// Errors returned by a command reach the catch as-is: a { kind, message }
// object (IPC contract). Always display them via formatIpcError
// (lib/errors.ts).

import { invoke as tauriInvoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  DownloadProgress,
  GameCrashedEvent,
  GameDiagnostic,
  GameWindowReadyEvent,
  LaunchedGame,
  LaunchProgress,
  ModsPurgedEvent,
  TamperingEvent,
} from "./launcher";
import type { LogBatchEvent } from "./logs";

const isTauriRuntime = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export async function invoke<T = unknown>(
  cmd: string,
  args?: Record<string, unknown>,
): Promise<T> {
  if (!isTauriRuntime) {
    // Browser-only dev mode (vite dev without Tauri): preview fixtures so
    // screens can be designed in a browser; no-op in any other build.
    if (import.meta.env.DEV) {
      const { previewInvoke } = await import("../dev/preview-fixtures");
      return previewInvoke(cmd, args) as T;
    }
    return undefined as T;
  }
  return tauriInvoke<T>(cmd, args);
}

/**
 * Command that receives RAW BYTES: the IPC request body is the `Uint8Array`
 * itself (Rust side: tauri::ipc::Request, InvokeBody::Raw), never a JSON
 * array of numbers, which is three to four times heavier. Metadata travels
 * in `headers` (IPC request headers; Content-Type is reserved by Tauri).
 */
export async function invokeRaw<T = unknown>(
  cmd: string,
  body: Uint8Array,
  headers: Record<string, string>,
): Promise<T> {
  if (!isTauriRuntime) {
    console.warn(`[tauri] invoke('${cmd}') ignored : not running in Tauri.`);
    return undefined as T;
  }
  return tauriInvoke<T>(cmd, body, { headers });
}

export const isTauri = isTauriRuntime;

export type { UnlistenFn };

/** Events emitted by the Rust backend and their payloads (shared contract). */
export type TauriEventMap = {
  "game:started": LaunchedGame;
  "game:window-ready": GameWindowReadyEvent;
  /** JVM exit code (-1 if unreadable). */
  "game:exited": number;
  "game:crashed": GameCrashedEvent;
  "game:diagnostic": GameDiagnostic;
  "game:log-batch": LogBatchEvent;
  "launch:progress": LaunchProgress;
  "manifest:progress": DownloadProgress;
  "mods:purged": ModsPurgedEvent;
  "integrity:tampering": TamperingEvent;
};

export type TauriEventName = keyof TauriEventMap;

const noop: UnlistenFn = () => {};

/**
 * Safe Tauri event subscription:
 *  - outside Tauri (vite dev in a browser), does nothing and returns a no-op;
 *  - the returned function is idempotent and never throws (the native
 *    unlisten is async and may reject if the window is already destroyed).
 */
export function onTauriEvent<K extends TauriEventName>(
  name: K,
  cb: (payload: TauriEventMap[K]) => void,
): Promise<UnlistenFn>;
export function onTauriEvent<T>(name: string, cb: (payload: T) => void): Promise<UnlistenFn>;
export async function onTauriEvent<T>(
  name: string,
  cb: (payload: T) => void,
): Promise<UnlistenFn> {
  if (!isTauriRuntime) return noop;
  const unlisten = await listen<T>(name, (e) => cb(e.payload));
  let done = false;
  return () => {
    if (done) return;
    done = true;
    try {
      void Promise.resolve(unlisten()).catch(() => {});
    } catch {
      // Listener already removed on the plugin side: nothing to do.
    }
  };
}
