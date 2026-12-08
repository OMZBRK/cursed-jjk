import { invoke, onTauriEvent, type UnlistenFn } from "./tauri";

// Typed wrappers for launch commands and events. Errors rejected by these
// functions are { kind, message } objects: display them with formatIpcError
// (lib/errors.ts), never `err.message ?? ...`.
// Game logs (game:log-batch, snapshot, export) live in lib/logs.ts.

export type PlanReason = "missing" | "hash_mismatch";

export type PlanItem = {
  file: {
    path: string;
    sha256: string;
    size: number;
    url: string;
    required: boolean;
  };
  reason: PlanReason;
};

export type UpdatePreview = {
  version: string;
  minecraftVersion: string;
  plan: PlanItem[];
  bytesTotal: number;
  minLauncherVersion: string;
  launcherVersion: string;
  launcherOutdated: boolean;
};

export type UpdateStatus =
  | { kind: "up_to_date"; version: string }
  | { kind: "updated"; version: string; filesDownloaded: number }
  | { kind: "launcher_outdated"; current: string; required: string };

export type DownloadProgress = {
  completed: number;
  total: number;
  bytesDownloaded: number;
  bytesTotal: number;
  currentFile: string | null;
};

export async function checkUpdate(): Promise<UpdatePreview> {
  return invoke<UpdatePreview>("launcher_check_update");
}

export async function applyUpdate(): Promise<UpdateStatus> {
  return invoke<UpdateStatus>("launcher_apply_update");
}

// ───────────── Optional mods (toggle UI in Mods.tsx) ─────────────

export type OptionalMod = {
  filename: string;
  sizeBytes: number;
  enabled: boolean;
  installed: boolean;
};

export async function listOptionalMods(): Promise<OptionalMod[]> {
  return invoke<OptionalMod[]>("launcher_list_optional_mods");
}

export async function setModPref(filename: string, enabled: boolean): Promise<void> {
  await invoke<void>("launcher_set_mod_pref", { filename, enabled });
}

/** Subscribes to download progress events. Returns the cleanup function. */
export async function onDownloadProgress(
  callback: (p: DownloadProgress) => void,
): Promise<UnlistenFn> {
  return onTauriEvent("manifest:progress", callback);
}

// ──────────────────────────────────────────────────────
//  Game launch
// ──────────────────────────────────────────────────────

/** Return value of launcher_launch_game / launcher_launch_second_instance,
 *  and payload of the `game:started` event (LaunchResult on the Rust side). */
export type LaunchedGame = {
  pid: number;
  javaPath: string;
  minecraftVersion: string;
  fabricVersion: string;
  /** Scope of the play token issued by the API ("play"), or null if the
   *  API didn't send one. */
  scope: "play" | null;
  /** Server the token targets (`aud` claim: "prod", "dev"…), null if the
   *  API doesn't send one. */
  serverId: string | null;
};

/** Payload of `game:window-ready`: empty, emitted once the Minecraft window
 *  is actually open (detected from the logs). */
export type GameWindowReadyEvent = Record<string, never>;

export type TamperingEvent = {
  kind: "file_added" | "file_modified" | "file_removed";
  paths: string[];
};

/** Launch flow progress (steps 1..6), `launch:progress` event.
 *  `current`/`total` are only set for the assets step (the longest). */
export type LaunchProgress = {
  step: number;
  totalSteps: number;
  label: string;
  current: number | null;
  total: number | null;
};

/** Launches the game. Only requires being signed in: the backend fetches a
 *  play token and starts Minecraft, or rejects with { kind, message }
 *  (e.g. session_expired, play_token). */
export async function launchGame(): Promise<LaunchedGame> {
  return invoke<LaunchedGame>("launcher_launch_game");
}

/** Return value of launcher_prepare_game (PreparedGame on the Rust side). */
export type PreparedGame = {
  minecraftVersion: string;
  fabricVersion: string;
};

/** "Prepare the game": installs Java, libraries, assets and Fabric WITHOUT
 *  a play token or starting the game. Progress on `launch:progress`, in
 *  5 steps. */
export async function prepareGame(): Promise<PreparedGame> {
  return invoke<PreparedGame>("launcher_prepare_game");
}

/** Launches a 2nd game instance (dev, staff only) with another saved
 *  Microsoft account. Fire-and-forget on the backend: no lifecycle events,
 *  staff close the window by hand. `altUuid` = minecraftUuid of the
 *  alternate account (carousel). */
export async function launchSecondInstance(altUuid: string): Promise<LaunchedGame> {
  return invoke<LaunchedGame>("launcher_launch_second_instance", { altUuid });
}

export async function onLaunchProgress(
  cb: (p: LaunchProgress) => void,
): Promise<UnlistenFn> {
  return onTauriEvent("launch:progress", cb);
}

/** Kills the running game (deliberate stop: no crash report). */
export async function stopGame(): Promise<void> {
  await invoke<void>("launcher_stop_game");
}

export async function onGameStarted(
  cb: (g: LaunchedGame) => void,
): Promise<UnlistenFn> {
  return onTauriEvent("game:started", cb);
}

export async function onGameWindowReady(cb: () => void): Promise<UnlistenFn> {
  return onTauriEvent("game:window-ready", () => cb());
}

/** `code` = JVM exit code (-1 if unreadable). */
export async function onGameExited(cb: (code: number) => void): Promise<UnlistenFn> {
  return onTauriEvent("game:exited", cb);
}

/** Payload of the `game:crashed` event (unrequested non-zero JVM exit). */
export type GameCrashedEvent = {
  /** Exit code, or null if killed by a signal / unreadable. */
  exitCode: number | null;
  /** Full session log (stdout + stderr): logs/last-crash.log, or
   *  last-stderr.txt if the log was empty. */
  stderrPath: string;
  /** Last ~100 log lines, stdout AND stderr (Minecraft's crash report goes
   *  to stdout), for immediate display. */
  stderrTail: string;
};

/** Subscribes to `game:crashed`. Returns the cleanup function. */
export async function onGameCrashed(
  cb: (c: GameCrashedEvent) => void,
): Promise<UnlistenFn> {
  return onTauriEvent("game:crashed", cb);
}

/** Backend game state: used to resync if the WebView reloads mid-game
 *  (game:* events already emitted are lost). */
export type GameStatus = { running: boolean; pid: number | null };

export async function getGameStatus(): Promise<GameStatus | undefined> {
  return invoke<GameStatus | undefined>("launcher_game_status");
}

export async function onTampering(cb: (t: TamperingEvent) => void): Promise<UnlistenFn> {
  return onTauriEvent("integrity:tampering", cb);
}

// ──────────────────────────────────────────────────────
//  Auto diagnostics + mod cleanup
// ──────────────────────────────────────────────────────

export type DiagnosticSeverity = "warning" | "error" | "fatal";

export type GameDiagnostic = {
  code:
    | "MOD_MC_VERSION_MISMATCH"
    | "FABRIC_MOD_RESOLUTION_FAILED"
    | "JVM_OUT_OF_MEMORY"
    | "JVM_MAIN_CLASS_NOT_FOUND"
    | "SERVER_UNREACHABLE"
    | "MC_INVALID_UUID"
    | "MC_AUTH_INVALID"
    | "MC_CRASH_REPORT"
    | "AUDIO_UNAVAILABLE"
    | "GPU_DRIVER_ISSUE"
    | (string & {});
  severity: DiagnosticSeverity;
  message: string;
  hint: string | null;
  details: string | null;
};

export type ModEntry = {
  fileName: string;
  absolutePath: string;
  modId: string | null;
  modVersion: string | null;
  minecraftConstraint: string | null;
  sizeBytes: number;
  incompatibleWithTarget: boolean;
};

/** Payload of `mods:purged` (same shape for every purge: mods incompatible
 *  with the MC version and manifest orphans). */
export type ModsPurgedEvent = {
  removed: string[];
  targetMcVersion: string;
};

export async function onGameDiagnostic(
  cb: (d: GameDiagnostic) => void,
): Promise<UnlistenFn> {
  return onTauriEvent("game:diagnostic", cb);
}

export async function onModsPurged(
  cb: (e: ModsPurgedEvent) => void,
): Promise<UnlistenFn> {
  return onTauriEvent("mods:purged", cb);
}

export async function listMods(): Promise<ModEntry[]> {
  return invoke<ModEntry[]>("launcher_mods_list");
}

export async function purgeIncompatibleMods(): Promise<string[]> {
  return invoke<string[]>("launcher_mods_purge");
}

// ── Settings › Game tab: install info + actions ──────────────
export type GameInfo = {
  installDir: string;
  mcVersion: string;
  diskFreeGb: number;
  diskTotalGb: number;
};

export async function getGameInfo(): Promise<GameInfo> {
  return invoke<GameInfo>("launcher_game_info");
}

export async function openInstallDir(): Promise<void> {
  await invoke<void>("launcher_open_install_dir");
}

export async function reinstallAll(): Promise<void> {
  await invoke<void>("launcher_reinstall_all");
}

/** "Repair": clears the verification markers; the next "Play" re-checks
 *  Java, libraries, assets and Fabric by hash. */
export async function requestFullVerify(): Promise<void> {
  await invoke<void>("launcher_repair");
}

export type CleanResult = { removed: string[]; freedMb: number };

export async function cleanObsolete(): Promise<CleanResult> {
  return invoke<CleanResult>("launcher_clean_obsolete");
}
