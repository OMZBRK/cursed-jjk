import { invoke } from "./tauri";

// Game preferences persisted on the Rust side (storage/prefs.rs, prefs.json
// in the data folder, serde camelCase). Errors are { kind, message } objects:
// display them with formatIpcError (lib/errors.ts).

/** Launcher window behaviour when the game starts. */
export type OnGameStart = "minimize" | "stay";

export type Preferences = {
  ramMb: number;
  width: number;
  height: number;
  autoConnect: boolean;
  discordRichPresence: boolean;
  language: string;
  /** "minimize" (default): the launcher minimises when the game starts;
   *  "stay": it stays visible (handy for following the logs). */
  onGameStart: OnGameStart;
  /** true (default): closing the window (X, Alt+F4) hides it in the system
   *  tray instead of quitting (src-tauri/src/tray.rs); "Quit" in the tray
   *  menu really closes the launcher. */
  closeToTray: boolean;
};

/** Mirror of `Preferences::default()` on the Rust side. */
export const DEFAULT_PREFERENCES: Preferences = {
  ramMb: 4096,
  width: 1280,
  height: 720,
  autoConnect: true,
  discordRichPresence: true,
  language: "en",
  onGameStart: "minimize",
  closeToTray: true,
};

/** Fills a partial object (old prefs.json, outdated backend, browser mode)
 *  with defaults, field by field. */
function withDefaults(value: Partial<Preferences> | null | undefined): Preferences {
  const merged = { ...DEFAULT_PREFERENCES, ...(value ?? {}) };
  if (merged.onGameStart !== "minimize" && merged.onGameStart !== "stay") {
    merged.onGameStart = DEFAULT_PREFERENCES.onGameStart;
  }
  if (typeof merged.closeToTray !== "boolean") {
    merged.closeToTray = DEFAULT_PREFERENCES.closeToTray;
  }
  return merged;
}

export async function getPrefs(): Promise<Preferences> {
  return withDefaults(await invoke<Partial<Preferences> | undefined>("prefs_get"));
}

export async function setPrefs(value: Preferences): Promise<Preferences> {
  const saved = await invoke<Partial<Preferences> | undefined>("prefs_set", { value });
  return withDefaults(saved ?? value);
}
