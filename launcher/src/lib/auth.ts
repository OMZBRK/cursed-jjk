import { invoke } from "./tauri";
import type { LauncherUser } from "../stores/auth-store";

/** Rust response of auth_login_microsoft / auth_resume_session. The Cursed
 *  Floors JWT never crosses IPC: it stays in the Windows vault, Rust side. */
export type AuthSession = {
  user: LauncherUser;
};

/** Serialised Rust error (see auth/error.rs). `message` is a complete
 *  sentence: display it via formatIpcError (lib/errors.ts). `code` = Xbox/XSTS
 *  code, OAuth error (e.g. invalid_grant) or HTTP status. */
export type AuthErrorPayload = {
  kind:
    | "config"
    | "http"
    | "io"
    | "microsoft_response"
    | "minecraft_services"
    | "xbox"
    | "xsts"
    | "no_minecraft_license"
    | "user_canceled"
    | "timeout"
    | "storage"
    | "api"
    | "browser"
    | "internal"
    // Only emitted by auth_login_with_saved_account — the frontend handler
    // falls back to loginWithMicrosoft() (interactive OAuth) on these two.
    | "no_stored_credentials"
    | "stored_credentials_expired";
  message: string;
  code?: string | null;
};

export async function loginWithMicrosoft(): Promise<AuthSession> {
  return invoke<AuthSession>("auth_login_microsoft");
}

/** Silent switch: tries to sign in the account identified by its Mojang
 *  UUID without reopening the OAuth window. The caller must catch
 *  `no_stored_credentials` / `stored_credentials_expired` and fall back to
 *  `loginWithMicrosoft()` (interactive OAuth). */
export async function loginWithSavedAccount(uuid: string): Promise<AuthSession> {
  return invoke<AuthSession>("auth_login_with_saved_account", { uuid });
}

/** Deletes an account's per-uuid keyring slots (MS refresh + API refresh).
 *  Doesn't affect the current session if the forgotten account is the active
 *  user — removing it from the carousel (store's removeSavedAccount) is
 *  done separately. */
export async function forgetAccount(uuid: string): Promise<void> {
  await invoke<void>("auth_forget_account", { uuid });
}

/** Dev only: fake login (see docs/adr/0001-...). */
export async function devLogin(username: string): Promise<AuthSession> {
  return invoke<AuthSession>("auth_dev_login", { username });
}

export async function resumeSession(): Promise<AuthSession | null> {
  return invoke<AuthSession | null>("auth_resume_session");
}

/** Keepalive: rotates the API access token (15 min TTL) on the Rust side.
 *  Called periodically by AuthenticatedLayout. Returns the up-to-date account
 *  (its role may have changed during the session). */
export async function refreshAccess(): Promise<LauncherUser | null> {
  return (await invoke<LauncherUser | null | undefined>("auth_refresh_access")) ?? null;
}

export async function logout(): Promise<void> {
  await invoke<void>("auth_logout");
}

/** Re-fetches /v1/auth/me and updates the user on the Rust side. Useful
 *  after linking Discord in the browser. */
export async function refreshMe(): Promise<LauncherUser> {
  return invoke<LauncherUser>("auth_me");
}

/** Starts the Discord OAuth flow: opens the browser and returns the state.
 *  Completion is detected by polling `refreshMe()`. */
export async function startDiscordLink(): Promise<{ url: string; state: string }> {
  return invoke<{ url: string; state: string }>("discord_link_start");
}

export async function unlinkDiscord(): Promise<void> {
  await invoke<void>("discord_unlink");
}
