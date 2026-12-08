import { useState } from "react";
import { useNavigate } from "react-router";
import { Loader2, LogOut, ShieldCheck, Zap } from "lucide-react";
import pkg from "../../../package.json";
import { useAuthStore } from "../../stores/auth-store";
import { logout } from "../../lib/auth";
import { Card, Row } from "./ui";

export function AccountTab() {
  const user = useAuthStore((s) => s.user);
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } catch (err) {
      // Best-effort: even if API revocation fails (offline…), clear the local
      // session; the refresh token will expire on its own.
      console.warn("[settings] API sign-out failed:", err);
    }
    setSession(null);
    navigate("/login", { replace: true });
  }

  return (
    <>
      <Card
        title="Identifiers"
        description="Details tied to your Microsoft account. They can only be changed on account.microsoft.com."
        icon={<ShieldCheck className="h-4 w-4" />}
      >
        <Row
          label="Minecraft UUID"
          hint="Unique ID assigned by Mojang when the account was created."
        >
          <code className="select-all rounded-md bg-background px-2.5 py-1 font-mono text-[11px] text-foreground-subtle">
            {user?.minecraftUuid ?? "—"}
          </code>
        </Row>
        <Row label="Cursed Floors ID" hint="Your internal account ID.">
          <code className="select-all rounded-md bg-background px-2.5 py-1 font-mono text-[11px] text-foreground-subtle">
            {user?.id ?? "—"}
          </code>
        </Row>
        <Row
          label="Launcher version"
          hint="Updates automatically on next start when a new version is available."
        >
          <span
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 font-mono text-[11px] font-medium"
            style={{ color: "var(--color-foreground-subtle)" }}
          >
            <Zap className="h-3 w-3 text-accent" />v{pkg.version}
          </span>
        </Row>
      </Card>

      <Card
        title="Session"
        description="Deletes local tokens and revokes the session on the server. You'll need to sign in with Microsoft again to play."
        icon={<LogOut className="h-4 w-4" />}
        accent="danger"
      >
        <Row
          label="Sign out"
          hint="Revokes your Cursed Floors session and clears credentials saved in Windows."
        >
          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={loggingOut}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-danger/40 bg-danger/10 px-4 text-xs font-semibold text-danger transition hover:bg-danger/20 hover:shadow-[0_0_18px_-6px_rgba(239,68,68,0.6)] disabled:opacity-60"
          >
            {loggingOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LogOut className="h-3.5 w-3.5" />
            )}
            Sign out
          </button>
        </Row>
      </Card>
    </>
  );
}
