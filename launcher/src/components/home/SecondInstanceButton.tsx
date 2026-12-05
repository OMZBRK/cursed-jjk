import { useEffect, useState } from "react";
import { Loader2, Users } from "lucide-react";
import { useAuthStore } from "../../stores/auth-store";
import { launchSecondInstance } from "../../lib/launcher";
import { formatIpcError } from "../../lib/errors";

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]";

/** Roles considered staff. Must stay in sync with is_staff_role() on the
 *  Rust side (launcher/game.rs). */
const STAFF_ROLES = ["STAFF", "ADMIN"];

/**
 * Dev "Launch a 2nd instance" button — staff only.
 * Opens a small menu of saved accounts (excluding the current one); clicking
 * an account launches a 2nd game window signed in with it (fire-and-forget
 * on the backend). Used to test with two accounts without changing server
 * settings. Hidden from regular players.
 */
export function SecondInstanceButton() {
  const user = useAuthStore((s) => s.user);
  const savedAccounts = useAuthStore((s) => s.savedAccounts);
  const loadSavedAccounts = useAuthStore((s) => s.loadSavedAccounts);

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Make sure the saved accounts list is loaded (the login carousel fills
  // it, but we can get here without going through it).
  useEffect(() => {
    if (savedAccounts.length === 0) void loadSavedAccounts();
  }, [savedAccounts.length, loadSavedAccounts]);

  // Escape closes the accounts menu.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const isStaff = !!user && STAFF_ROLES.includes(user.role);
  if (!isStaff) return null;

  // Alt accounts = saved ones, excluding the current one. UUIDs are compared
  // normalised (no dashes, lowercase): otherwise the same account stored with
  // a different UUID format looks like an alt → launching it twice → Mojang
  // "Invalid session". The backend re-checks (SameAccount guard).
  const normUuid = (u: string) => u.replace(/-/g, "").toLowerCase();
  const alts = savedAccounts.filter(
    (a) => normUuid(a.minecraftUuid) !== normUuid(user!.minecraftUuid),
  );

  async function launch(uuid: string, pseudo: string) {
    setBusy(uuid);
    setError(null);
    setMsg(null);
    try {
      const r = await launchSecondInstance(uuid);
      setMsg(r ? `2nd instance launched: ${pseudo} (pid ${r.pid})` : `2nd instance requested: ${pseudo}`);
      setOpen(false);
    } catch (err) {
      setError(formatIpcError(err, `Couldn't launch the 2nd instance (${pseudo})`));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface-elevated px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-foreground-subtle transition-colors hover:border-accent/60 hover:text-white ${FOCUS_RING}`}
      >
        <Users className="h-3.5 w-3.5" />
        2nd instance (dev)
      </button>

      {open && (
        <div className="flex w-64 flex-col gap-1 rounded-lg border border-border-strong bg-surface p-2" role="menu">
          {alts.length === 0 ? (
            <div className="px-2 py-2 text-[11px] leading-relaxed text-foreground-muted">
              No other saved account. Add a 2nd Microsoft account from the
              login screen (accounts carousel), then come back here.
            </div>
          ) : (
            alts.map((a) => (
              <button
                key={a.minecraftUuid}
                type="button"
                role="menuitem"
                disabled={busy !== null}
                onClick={() => void launch(a.minecraftUuid, a.pseudo)}
                className={`flex items-center justify-between rounded-md px-3 py-2 text-left text-sm text-foreground-subtle transition-colors hover:bg-surface-elevated hover:text-white disabled:opacity-50 ${FOCUS_RING}`}
              >
                <span className="truncate">{a.pseudo}</span>
                {busy === a.minecraftUuid && (
                  <Loader2 className="h-3.5 w-3.5 flex-shrink-0 animate-spin" />
                )}
              </button>
            ))
          )}
        </div>
      )}

      {msg && <div className="text-[11px] text-success">{msg}</div>}
      {error && (
        <div role="alert" className="max-w-xs text-center text-[11px] leading-relaxed text-danger">
          {error}
        </div>
      )}
    </div>
  );
}
