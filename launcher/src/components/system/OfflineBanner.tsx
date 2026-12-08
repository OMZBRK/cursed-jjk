import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle,
  ChevronDown,
  RefreshCw,
  Server,
  ShieldAlert,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { pingHealth } from "../../lib/network-status";
import { useNetworkStore } from "../../stores/network-store";

// Banner sliding down from the top of the main area. Two variants:
//   - danger: "server unreachable" (status === "offline" and !dismissed)
//   - success: "connection restored" (justRecovered, reset after 4 s)
// The shell drag region (App.tsx, z-40) stays clickable above the banner
// (z-30); the buttons sit below the drag region.
//
// The /health poll runs on its own (lib/network-status.ts, 12 s); "Retry"
// polls immediately. The "Solutions" popover lists possible causes.

const PING_INTERVAL_S = 12;
const SUCCESS_BANNER_TTL_MS = 4_000;

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current";

export function OfflineBanner() {
  const status = useNetworkStore((s) => s.status);
  const justRecovered = useNetworkStore((s) => s.justRecovered);
  const dismissed = useNetworkStore((s) => s.dismissed);
  const cause = useNetworkStore((s) => s.cause);
  const setDismissed = useNetworkStore((s) => s.setDismissed);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryFailedAt, setRetryFailedAt] = useState<number | null>(null);
  const successTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (successTimer.current !== null) window.clearTimeout(successTimer.current);
    },
    [],
  );

  // Back online: the next banner starts from the base message.
  useEffect(() => {
    if (status === "online") setRetryFailedAt(null);
  }, [status]);

  const visible =
    (status === "offline" && !dismissed) || (status === "online" && justRecovered);
  const variant: "danger" | "success" =
    status === "online" && justRecovered ? "success" : "danger";
  const isSuccess = variant === "success";

  async function retryNow() {
    if (retrying) return;
    setRetrying(true);
    setRetryFailedAt(null);
    const { ok, cause: failure } = await pingHealth();
    const store = useNetworkStore.getState();
    if (ok) {
      store.setStatus("online", { justRecovered: store.status === "offline" });
      if (successTimer.current !== null) window.clearTimeout(successTimer.current);
      successTimer.current = window.setTimeout(() => {
        const cur = useNetworkStore.getState();
        if (cur.status === "online" && cur.justRecovered) {
          cur.setStatus("online", { justRecovered: false });
        }
        successTimer.current = null;
      }, SUCCESS_BANNER_TTL_MS);
      setPopoverOpen(false);
    } else {
      store.setStatus("offline", { cause: failure });
      setRetryFailedAt(Date.now());
    }
    setRetrying(false);
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: -44, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -44, opacity: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 30 }}
          className={[
            "no-drag relative z-30 ml-4 mr-[80px] mt-2 flex items-center gap-3 rounded-md border px-4 py-2 text-sm",
            isSuccess
              ? "border-[var(--color-success)]/40 bg-[var(--color-success-soft)]/40 text-[var(--color-success)]"
              : "border-[var(--color-danger)]/40 bg-[var(--color-danger-soft)]/40 text-[var(--color-danger)]",
          ].join(" ")}
          role="status"
        >
          <span className="flex-shrink-0">
            {isSuccess ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
          </span>
          <div className="min-w-0 flex-1 text-[var(--color-foreground)]">
            {isSuccess ? (
              <span>
                <b>Connection restored.</b> All Cursed Floors services are available again.
              </span>
            ) : (
              <span>
                <b>Cursed Floors server unreachable.</b>{" "}
                {cause && <span className="text-[var(--color-foreground-subtle)]">Cause: {cause}. </span>}
                {retryFailedAt
                  ? "Still no response: check your connection, or the server may be under maintenance."
                  : `The launcher is in offline mode · retrying every ${PING_INTERVAL_S} s.`}
              </span>
            )}
          </div>

          {!isSuccess && (
            <div className="flex flex-shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => void retryNow()}
                disabled={retrying}
                className={`flex items-center gap-1 rounded px-2 py-1 text-xs text-[var(--color-foreground)] transition-colors hover:bg-white/5 disabled:cursor-wait disabled:opacity-70 ${FOCUS_RING}`}
              >
                <RefreshCw className={`h-3 w-3 ${retrying ? "animate-spin" : ""}`} />
                {retrying ? "Checking…" : "Retry"}
              </button>
              <button
                type="button"
                onClick={() => setPopoverOpen((v) => !v)}
                aria-expanded={popoverOpen}
                className={`flex items-center gap-1 rounded px-2 py-1 text-xs text-[var(--color-foreground-subtle)] transition-colors hover:bg-white/5 hover:text-[var(--color-foreground)] ${FOCUS_RING}`}
              >
                <AlertCircle className="h-3 w-3" />
                Solutions
                <ChevronDown
                  className={["h-3 w-3 transition-transform", popoverOpen && "rotate-180"]
                    .filter(Boolean)
                    .join(" ")}
                />
              </button>
              <button
                type="button"
                onClick={() => setDismissed(true)}
                aria-label="Dismiss banner"
                className={`flex h-6 w-6 items-center justify-center rounded text-[var(--color-foreground-subtle)] transition-colors hover:bg-white/5 hover:text-[var(--color-foreground)] ${FOCUS_RING}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <AnimatePresence>
            {popoverOpen && !isSuccess && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                className="absolute right-4 top-[calc(100%_+_6px)] w-[280px] rounded-md border border-[var(--color-border-strong)] bg-[var(--color-surface-elevated)] p-2 shadow-lg"
              >
                <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-[var(--color-foreground-muted)]">
                  Possible causes
                </div>
                <SolutionItem
                  icon={<Wifi className="h-3.5 w-3.5" />}
                  title="Your internet connection"
                  sub="Wi-Fi off, cable unplugged, or hotspot overloaded"
                />
                <SolutionItem
                  icon={<ShieldAlert className="h-3.5 w-3.5" />}
                  title="A VPN, proxy or firewall"
                  sub="Disable them briefly, or allow the Cursed Floors Launcher"
                />
                <SolutionItem
                  icon={<Server className="h-3.5 w-3.5" />}
                  title="The Cursed Floors server"
                  sub="Maintenance or outage: announcements are on the Cursed Floors Discord"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SolutionItem({
  icon,
  title,
  sub,
}: {
  icon: React.ReactNode;
  title: string;
  sub: string;
}) {
  return (
    <div className="flex items-start gap-2 rounded px-2 py-1.5 text-[var(--color-foreground)]">
      <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded bg-[var(--color-surface)] text-[var(--color-foreground-subtle)]">
        {icon}
      </span>
      <div className="flex-1 text-xs">
        <div>{title}</div>
        <div className="text-[10px] leading-snug text-[var(--color-foreground-muted)]">{sub}</div>
      </div>
    </div>
  );
}
