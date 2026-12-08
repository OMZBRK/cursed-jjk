import { useState, type ReactNode } from "react";
import { AlertTriangle, Check, Link2, Loader2, Unlink } from "lucide-react";
import { useAuthStore } from "../../stores/auth-store";
import { refreshMe, unlinkDiscord } from "../../lib/auth";
import { formatIpcError } from "../../lib/errors";
import { useDiscordLink } from "../../hooks/use-discord-link";
import { Card, InlineAction } from "./ui";

export function ConnectionsTab() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [unlinking, setUnlinking] = useState(false);
  // Linking + polling shared with the home screen (hooks/use-discord-link).
  const discordLink = useDiscordLink();
  const { error, setError } = discordLink;
  const waitingForCallback = discordLink.waiting;
  const busy: "linking" | "unlinking" | null = discordLink.linking
    ? "linking"
    : unlinking
      ? "unlinking"
      : null;

  async function handleUnlink() {
    setError(null);
    setUnlinking(true);
    try {
      await unlinkDiscord();
      const fresh = await refreshMe();
      setUser(fresh);
    } catch (err) {
      setError(formatIpcError(err, "Couldn't unlink your Discord account"));
    } finally {
      setUnlinking(false);
    }
  }

  const linked = user?.discord ?? null;

  return (
    <>
      <Card
        title="Linked accounts"
        description="A linked Discord account is required to play on the server."
        icon={<Link2 className="h-4 w-4" />}
      >
        <ConnectionRow
          label="Microsoft"
          hint="Main sign-in account. Can't be unlinked."
          status="linked"
          statusLabel="Linked"
          color="#16a34a"
        />

        {linked ? (
          <ConnectionRow
            label="Discord"
            hint={`Linked to @${linked.username} (ID ${linked.userId}) since ${new Date(
              linked.linkedAt,
            ).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" })}.`}
            status="linked"
            statusLabel="Linked"
            color="#5865F2"
            action={
              <button
                type="button"
                onClick={() => void handleUnlink()}
                disabled={busy !== null}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-[11px] font-medium transition hover:border-danger/40 hover:text-danger disabled:opacity-60"
              >
                {busy === "unlinking" ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Unlink className="h-3 w-3" />
                )}
                Unlink
              </button>
            }
          />
        ) : (
          <ConnectionRow
            label="Discord"
            hint="Link it before you can join the server."
            status="unlinked"
            statusLabel="Not linked"
            color="#5865F2"
            action={
              <button
                type="button"
                onClick={() => void discordLink.link()}
                disabled={busy !== null || waitingForCallback}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-[11px] font-semibold text-white transition hover:bg-accent-hover hover:shadow-[0_0_18px_-6px_var(--color-accent-glow-strong)] disabled:opacity-60"
              >
                {busy === "linking" ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Link2 className="h-3 w-3" />
                )}
                Link Discord
              </button>
            }
          />
        )}
      </Card>

      {waitingForCallback && (
        <div
          role="status"
          className="mb-5 rounded-[12px] border border-accent/40 bg-accent/8 p-4 text-xs"
        >
          <p className="flex items-center gap-2 font-semibold text-accent">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Waiting for Discord authorisation…
          </p>
          <p className="mt-1.5 leading-relaxed text-foreground-subtle">
            A Discord page just opened in your browser. Authorise the Cursed Floors app, then come
            back here — the link will show up automatically.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <InlineAction onClick={() => void discordLink.refreshNow()}>
              Refresh manually
            </InlineAction>
            <InlineAction onClick={() => void discordLink.reopen()}>
              Reopen the Discord page
            </InlineAction>
            <InlineAction onClick={discordLink.cancel}>Cancel</InlineAction>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2 rounded-[12px] border border-danger/40 bg-danger/10 p-4 text-xs text-danger"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
          <span className="min-w-0 flex-1 break-words">{error}</span>
        </div>
      )}
    </>
  );
}

function ConnectionRow({
  label,
  hint,
  status,
  statusLabel,
  color,
  action,
}: {
  label: string;
  hint: string;
  status: "linked" | "unlinked" | "soon";
  statusLabel: string;
  color: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 px-6 py-4">
      <div
        aria-hidden="true"
        className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-md font-display text-sm"
        style={{
          background: `color-mix(in oklab, ${color} 10%, transparent)`,
          border: `1px solid color-mix(in oklab, ${color} 30%, transparent)`,
          color,
        }}
      >
        {label.charAt(0)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-[13px] font-semibold text-foreground">{label}</p>
          <span
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-2xs font-semibold tracking-wide"
            style={{
              background: `color-mix(in oklab, ${color} 14%, transparent)`,
              border: `1px solid color-mix(in oklab, ${color} 35%, transparent)`,
              color,
            }}
          >
            {status === "linked" && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
            {statusLabel}
          </span>
        </div>
        <p className="mt-1 text-[11.5px] leading-snug text-foreground-subtle">{hint}</p>
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}
