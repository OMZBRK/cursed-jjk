/**
 * Shared frontend types.
 *
 * SavedAccount: entry persisted via tauri-plugin-store (JSON in AppData)
 * feeding the "saved Microsoft accounts" carousel on the login screen.
 * No sensitive data is stored here — refresh tokens live in Windows
 * Credential Manager (see src-tauri/src/storage/secrets.rs).
 */
export type SavedAccount = {
  /** Mojang username shown on the card. */
  pseudo: string;
  /** ISO 8601 — last successful sign-in with this account. */
  lastSeen: string;
  /** Deterministic seed for the MinecraftHead pixel avatar (= minecraftUuid). */
  seed: string;
  /** Mojang UUID without dashes — key for the per-account keyring slots. */
  minecraftUuid: string;
};
