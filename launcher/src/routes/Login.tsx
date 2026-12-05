import { useEffect, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate } from "react-router";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import pkg from "../../package.json";
import { useAuthStore } from "../stores/auth-store";
import type { LauncherUser } from "../stores/auth-store";
import {
  devLogin,
  forgetAccount,
  loginWithMicrosoft,
  loginWithSavedAccount,
  logout,
} from "../lib/auth";
import { formatIpcError, isIpcErrorKind } from "../lib/errors";
import { MicrosoftLoginButton } from "../components/login/MicrosoftLoginButton";
import { SavedAccountsCarousel } from "../components/login/SavedAccountsCarousel";
import { MinecraftHead } from "../components/login/MinecraftHead";
import { DiscordGlyph } from "../lib/discord";
import { DomainSeal } from "../components/home/DomainSeal";
import { useDiscordLink } from "../hooks/use-discord-link";
import type { SavedAccount } from "../lib/types";

// Sign-in screen as a two-step welcome card:
//   1. Microsoft account → auth_login_microsoft / auth_login_with_saved_account
//   2. Discord account   → discord_link_start + auth_me polling (useDiscordLink,
//      same flow as Settings > Connections)
// Once both are done the player goes to /home. App.tsx sends every
// authenticated user without a linked Discord back here.

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

type Phase = "microsoft" | "discord" | "waiting" | "done";

export function Login() {
  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);
  const authError = useAuthStore((s) => s.error);
  const accounts = useAuthStore((s) => s.savedAccounts);
  const setSession = useAuthStore((s) => s.setSession);
  const setLoading = useAuthStore((s) => s.setLoading);
  const setError = useAuthStore((s) => s.setError);
  const addSavedAccount = useAuthStore((s) => s.addSavedAccount);
  const removeSavedAccount = useAuthStore((s) => s.removeSavedAccount);
  const setDiscordGateSkipped = useAuthStore((s) => s.setDiscordGateSkipped);
  const discord = useDiscordLink();

  const authed = isAuthenticated && !!user;
  const phase: Phase = !authed
    ? "microsoft"
    : user?.discord
      ? "done"
      : discord.waiting
        ? "waiting"
        : "discord";
  const error = phase === "microsoft" ? authError : discord.error;
  const busy = isLoading || discord.linking;
  const btnState: "idle" | "loading" | "error" = busy ? "loading" : authError ? "error" : "idle";

  // Both accounts linked → into the launcher.
  useEffect(() => {
    if (phase !== "done") return;
    const t = window.setTimeout(() => navigate("/home", { replace: true }), 1400);
    return () => window.clearTimeout(t);
  }, [phase, navigate]);

  async function runInteractiveLogin() {
    setLoading(true);
    setError(null);
    try {
      const session = await loginWithMicrosoft();
      await persistAccount(session.user, addSavedAccount);
      setSession(session);
    } catch (err) {
      // Microsoft window closed on purpose: not an error worth showing.
      setError(
        isIpcErrorKind(err, "user_canceled") ? null : formatIpcError(err, "Microsoft sign-in failed"),
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleDevLogin() {
    setLoading(true);
    setError(null);
    try {
      const session = await devLogin("DevSorcerer");
      await persistAccount(session.user, addSavedAccount);
      setSession(session);
    } catch (err) {
      setError(formatIpcError(err, "Dev sign-in failed"));
    } finally {
      setLoading(false);
    }
  }

  async function handleRemoveSaved(account: SavedAccount) {
    // Best effort: per-uuid keyring slots (Rust), then the plugin-store entry.
    try {
      await forgetAccount(account.minecraftUuid);
    } catch {
      // Slots already empty or keyring unavailable: still remove the chip.
    }
    try {
      await removeSavedAccount(account.pseudo);
    } catch (err) {
      setError(formatIpcError(err, `Could not remove ${account.pseudo}`));
    }
  }

  async function handlePickSaved(account: SavedAccount) {
    setLoading(true);
    setError(null);
    try {
      const session = await loginWithSavedAccount(account.minecraftUuid);
      await persistAccount(session.user, addSavedAccount);
      setSession(session);
    } catch (err) {
      if (isIpcErrorKind(err, "no_stored_credentials", "stored_credentials_expired")) {
        // No usable refresh token → interactive OAuth.
        setLoading(false);
        await runInteractiveLogin();
        return;
      }
      setError(formatIpcError(err, `Could not sign in as ${account.pseudo}`));
    } finally {
      setLoading(false);
    }
  }

  async function handleSwitchAccount() {
    discord.cancel();
    discord.setError(null);
    try {
      await logout();
    } catch (err) {
      // Server-side revoke failed (offline…): the local session is still
      // cleared, switching account must not be blocked.
      console.warn("[auth] incomplete logout:", err);
    } finally {
      setSession(null);
    }
  }

  return (
    <div className="cf-welcome">
      <WelcomeBackdrop />

      <aside className="cf-welcome-brand">
        <div className="cf-welcome-kicker">
          <span className="cf-tag">Season 0</span>
          <span>Closed beta · Pre-production</span>
        </div>
        <h1 className="cf-welcome-logo">
          Cursed<span>Floors</span>
        </h1>
        <p className="cf-welcome-tagline">
          Japan is sealed into 49 Floors. Sorcerers climb them together, floor by floor.
          Die once and your character is gone for good.
        </p>
        <ul className="cf-welcome-facts">
          <li>
            <b>01</b>
            <span>Life</span>
          </li>
          <li>
            <b>49</b>
            <span>Floors</span>
          </li>
          <li>
            <b>F1</b>
            <span>Kyoto</span>
          </li>
        </ul>
      </aside>

      <div className="cf-welcome-center">
        <motion.section
          className="cf-welcome-card no-drag"
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
        >
          <div className="cf-welcome-head">
            <h2 className="cf-welcome-title">{phase === "done" ? "Ready" : "Sign in"}</h2>
          </div>
          <p className="cf-welcome-sub">
            {phase === "done"
              ? "You're all set. Survive the Floors."
              : "A Microsoft and a Discord account are required."}
          </p>

          <ol className="cf-welcome-steps">
            <StepRow
              n={1}
              state={phase === "microsoft" ? "current" : "done"}
              title="Microsoft account"
              hint="Must own Minecraft: Java Edition"
              done={
                user && (
                  <span className="cf-welcome-done">
                    <MinecraftHead seed={user.minecraftUuid} size={16} />
                    <span className="cf-welcome-done-name">{user.minecraftUsername}</span>
                  </span>
                )
              }
            />
            <StepRow
              n={2}
              state={phase === "done" ? "done" : phase === "microsoft" ? "todo" : "current"}
              title="Discord account"
              hint="Needed to join the server"
              done={
                user?.discord && (
                  <span className="cf-welcome-done">
                    <DiscordGlyph className="h-3.5 w-3.5" />
                    <span className="cf-welcome-done-name">@{user.discord.username}</span>
                  </span>
                )
              }
            />
          </ol>

          <div className="cf-welcome-action">
            <AnimatePresence mode="wait" initial={false}>
              {phase === "microsoft" && (
                <Fade key="ms">
                  <MicrosoftLoginButton state={btnState} onClick={runInteractiveLogin} />
                </Fade>
              )}
              {phase === "discord" && (
                <Fade key="dc">
                  <button
                    type="button"
                    className="cf-welcome-cta"
                    onClick={() => discord.link()}
                    disabled={busy}
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <DiscordGlyph className="h-[18px] w-[18px]" />
                    )}
                    <span>Link my Discord account</span>
                  </button>
                </Fade>
              )}
              {phase === "waiting" && (
                <Fade key="wait">
                  <div className="cf-welcome-wait">
                    <div className="cf-welcome-wait-line">
                      <Loader2 className="h-4 w-4 animate-spin text-[var(--color-accent)]" />
                      <span>Waiting for Discord…</span>
                    </div>
                    <p className="cf-welcome-wait-hint">
                      Authorize Cursed Floors in your browser, we'll handle the rest.
                    </p>
                    <div className="cf-welcome-wait-links">
                      <button type="button" className="cf-welcome-link" onClick={() => discord.reopen()}>
                        Reopen the page
                      </button>
                      <span aria-hidden>·</span>
                      <button
                        type="button"
                        className="cf-welcome-link is-muted"
                        onClick={() => discord.cancel()}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </Fade>
              )}
              {phase === "done" && (
                <Fade key="ok">
                  <button
                    type="button"
                    className="cf-welcome-cta is-done"
                    onClick={() => navigate("/home", { replace: true })}
                  >
                    <Check className="h-4 w-4" strokeWidth={3} />
                    <span>Enter the Floors</span>
                  </button>
                </Fade>
              )}
            </AnimatePresence>

            {error && (
              <motion.p
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="cf-welcome-error"
                role="alert"
              >
                <AlertCircle className="mt-px h-3.5 w-3.5 flex-shrink-0" aria-hidden />
                <span>{error}</span>
              </motion.p>
            )}
          </div>
        </motion.section>

        {/* Under the card, quiet: saved accounts (step 1) or account switch (step 2). */}
        <div className="cf-welcome-below no-drag">
          {phase === "microsoft" && (
            <SavedAccountsCarousel
              accounts={accounts}
              onPick={handlePickSaved}
              onRemove={handleRemoveSaved}
            />
          )}
          {(phase === "discord" || phase === "waiting") && (
            <button type="button" className="cf-welcome-link is-muted" onClick={handleSwitchAccount}>
              Not you? Use another Microsoft account
            </button>
          )}

          {import.meta.env.DEV && phase === "microsoft" && (
            <button type="button" className="cf-welcome-dev" onClick={handleDevLogin} disabled={busy}>
              [DEV] Sign in without Microsoft
            </button>
          )}
          {import.meta.env.DEV && (phase === "discord" || phase === "waiting") && (
            <button type="button" className="cf-welcome-dev" onClick={() => setDiscordGateSkipped(true)}>
              [DEV] Skip the Discord step
            </button>
          )}
        </div>
      </div>

      <p className="cf-welcome-foot">
        v{pkg.version} — Not affiliated with Mojang, Microsoft or Discord
      </p>
    </div>
  );
}

/** CSS/SVG-only backdrop: the domain seal (same as Home) on a fine grid.
 *  No third-party artwork. */
function WelcomeBackdrop() {
  return (
    <div className="cf-welcome-bg" aria-hidden>
      <DomainSeal className="cf-welcome-seal" />
    </div>
  );
}

function StepRow({
  n,
  state,
  title,
  hint,
  done,
}: {
  n: number;
  state: "todo" | "current" | "done";
  title: string;
  hint: string;
  done?: ReactNode;
}) {
  return (
    <li className={`cf-welcome-step is-${state}`}>
      <span className="cf-welcome-num">
        {state === "done" ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : n}
      </span>
      <span className="cf-welcome-step-text">
        <span className="cf-welcome-step-title">{title}</span>
        {state === "done" && done ? done : <span className="cf-welcome-step-hint">{hint}</span>}
      </span>
    </li>
  );
}

function Fade({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
      className="flex w-full flex-col items-center"
    >
      {children}
    </motion.div>
  );
}

async function persistAccount(
  user: LauncherUser,
  add: (a: SavedAccount) => Promise<void>,
): Promise<void> {
  try {
    await add({
      pseudo: user.minecraftUsername,
      lastSeen: new Date().toISOString(),
      seed: user.minecraftUuid,
      minecraftUuid: user.minecraftUuid,
    });
  } catch {
    // plugin-store write failed: do not block sign-in.
  }
}
