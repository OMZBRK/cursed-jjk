import { useState } from "react";
import { fetchServerStatus, type ServerStatus } from "../lib/content";
import { formatIpcError } from "../lib/errors";
import { usePolling } from "./use-polling";

const POLL_MS = 20_000;

export type ServerStatusState = {
  status: ServerStatus | null;
  failure: string | null;
  pending: boolean;
  online: boolean;
};

/** Live game-server status (API /server/status), polled every 20 s and
 *  paused while a game runs (usePolling). */
export function useServerStatus(): ServerStatusState {
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  usePolling(async (signal) => {
    try {
      const s = await fetchServerStatus();
      if (signal.aborted) return;
      setStatus(s ?? null);
      setFailure(s ? null : "Server status is unavailable outside the launcher.");
    } catch (err) {
      if (signal.aborted) return;
      setFailure(formatIpcError(err, "Server status unavailable"));
    }
  }, POLL_MS);

  const failed = failure !== null;
  return {
    status,
    failure,
    pending: !status && !failed,
    online: !!status?.online && !failed,
  };
}
