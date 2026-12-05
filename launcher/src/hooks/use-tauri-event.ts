import { useEffect, useLayoutEffect, useRef } from "react";
import { onTauriEvent, type TauriEventMap, type TauriEventName, type UnlistenFn } from "../lib/tauri";

// Leak-free React subscription to a Tauri event:
//   - `listen` is async: if the component unmounts before it resolves, the
//     listener is removed as soon as it does (otherwise it would stay active
//     forever and every remount would stack another);
//   - the callback is read through a ref: always the latest version, without
//     resubscribing on every render (no useCallback needed by callers);
//   - outside Tauri (vite dev in a browser), does nothing.
//
// Known names (TauriEventMap) type the payload automatically:
//   useTauriEvent("game:log-batch", (p) => append(p.lines));
// For an event not in the map: useTauriEvent<MyPayload>("x:y", cb).

export function useTauriEvent<K extends TauriEventName>(
  name: K,
  cb: (payload: TauriEventMap[K]) => void,
  enabled?: boolean,
): void;
export function useTauriEvent<T>(name: string, cb: (payload: T) => void, enabled?: boolean): void;
export function useTauriEvent<T>(name: string, cb: (payload: T) => void, enabled = true): void {
  const cbRef = useRef(cb);
  // Layout effect: the ref is up to date before any event can be handled
  // after the render that changed the callback.
  useLayoutEffect(() => {
    cbRef.current = cb;
  });

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let unlisten: UnlistenFn | null = null;
    onTauriEvent<T>(name, (payload) => {
      if (!cancelled) cbRef.current(payload);
    })
      .then((fn) => {
        if (cancelled) fn();
        else unlisten = fn;
      })
      .catch((e: unknown) => console.warn(`[tauri] couldn't listen to "${name}":`, e));
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [name, enabled]);
}
