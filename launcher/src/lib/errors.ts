// Single formatter for errors coming from Tauri IPC (and JS errors).
//
// Contract: every failing Rust command rejects with { kind, message }, where
// `message` is already a complete sentence (real cause + what to do). This
// module makes it presentable (capital, punctuation, length) and only fills
// in when needed:
//   - empty or useless message → sentence specific to the `kind`;
//   - message without an instruction → `kind`-specific hint appended;
//   - legacy "API a repondu 401 : {json}" format → NestJS message extracted.
// Never a bare "Error". Use it in every catch that displays something:
//   catch (err) { setError(formatIpcError(err, "Couldn't send the message")); }

/** Shape of an IPC error (contract shared with Rust). `code` is only set
 *  by some auth errors (Xbox / XSTS). */
export type IpcError = { kind: string; message: string; code?: string | null };

type KindText = { text: string; hint?: string };

const NET_HINT = "Check your internet connection and try again.";
const DL_HINT = "Check your connection and free disk space, then try again.";
const STAFF_HINT = "Try again; if it keeps happening, export the logs and send them to staff.";
const RELOGIN_HINT = "Sign in again to continue.";

// Known kinds (AuthError, ContentError, GameError, LauncherError enums on
// the Rust side, plus a few generic API kinds). `text` is used when the
// message is empty, `hint` when the message doesn't say what to do.
const KINDS: Record<string, KindText> = {
  // ── Common ──
  not_authenticated: { text: "You're not signed in.", hint: RELOGIN_HINT },
  session_expired: { text: "Session expired.", hint: RELOGIN_HINT },
  unauthorized: { text: "Session expired.", hint: RELOGIN_HINT },
  forbidden: {
    text: "The Cursed Floors server denied access.",
    hint: "If you think this is a mistake, contact staff.",
  },
  not_found: {
    text: "Item not found on the Cursed Floors server.",
    hint: "It may have been deleted: refresh the page.",
  },
  payload_too_large: {
    text: "File too large for the Cursed Floors server.",
    hint: "Choose a smaller image or resize it before uploading.",
  },
  rate_limited: {
    text: "Too many requests sent to the Cursed Floors server.",
    hint: "Wait a few seconds and try again.",
  },
  api: {
    text: "The Cursed Floors server returned an error.",
    hint: "Try again in a moment; if it keeps happening, contact staff.",
  },
  network: { text: "Can't reach the Cursed Floors server.", hint: NET_HINT },
  http: { text: "Can't reach the server.", hint: NET_HINT },
  timeout: { text: "The server took too long to respond.", hint: NET_HINT },
  io: {
    text: "Couldn't read or write a file.",
    hint: "Make sure the folder isn't read-only or blocked by your antivirus or OneDrive, then try again.",
  },
  storage: {
    text: "Windows Credential Manager is unavailable.",
    hint: "Restart the launcher; if it keeps happening, sign in again.",
  },
  internal: { text: "Internal launcher error.", hint: STAFF_HINT },
  config: { text: "The launcher is misconfigured.", hint: "Contact staff." },

  // ── Microsoft / Xbox sign-in ──
  microsoft_response: {
    text: "Unexpected response from Microsoft.",
    hint: "Try signing in again in a moment.",
  },
  xbox: {
    text: "Xbox Live rejected the sign-in.",
    hint: "Make sure your Xbox profile exists (xbox.com) and try again.",
  },
  xsts: {
    text: "Xbox Live denied access to this account.",
    hint: "Check the account's restrictions (age, country) on account.xbox.com.",
  },
  no_minecraft_license: {
    text: "No Minecraft Java licence is linked to this Microsoft account.",
    hint: "Sign in with the account that owns the game.",
  },
  user_canceled: { text: "Sign-in cancelled.", hint: "Try again whenever you're ready." },
  no_stored_credentials: {
    text: "No saved credentials for this account.",
    hint: "Sign in again with Microsoft.",
  },
  stored_credentials_expired: {
    text: "The saved credentials for this account have expired.",
    hint: "Sign in again with Microsoft.",
  },

  // ── Game launch ──
  not_staff: { text: "Staff only." },
  already_running: { text: "The game is already running.", hint: "Close Minecraft before launching it again." },
  not_running: { text: "No game is running." },
  runtime: { text: "Couldn't install Minecraft's Java runtime.", hint: DL_HINT },
  mojang: { text: "Couldn't fetch Minecraft version info.", hint: NET_HINT },
  libraries: { text: "Couldn't download Minecraft libraries.", hint: DL_HINT },
  assets: { text: "Couldn't download Minecraft assets.", hint: DL_HINT },
  fabric: { text: "Couldn't install Fabric Loader.", hint: DL_HINT },
  watcher: {
    text: "File integrity monitoring couldn't start.",
    hint: "Restart the launcher, then the game.",
  },
  play_token: {
    text: "Couldn't get play authorisation from the Cursed Floors server.",
    hint: "Check your connection; if it keeps happening, sign in again.",
  },
  same_account: {
    text: "This account is already used by the main game.",
    hint: "Choose another account.",
  },
  game_running: { text: "The game is open.", hint: "Close the game and try again." },
  mc_session_expired: {
    text: "Your Minecraft session has expired.",
    hint: "Sign in again with Microsoft.",
  },
  mc_session_unreachable: {
    text: "Couldn't refresh your Minecraft session with Microsoft.",
    hint: NET_HINT,
  },
  spawn: {
    text: "Minecraft failed to start.",
    hint: "Restart the launcher; if it keeps happening, run \"Repair game files\" in Settings › Game.",
  },
  kill: {
    text: "Couldn't stop the game.",
    hint: "Close the game window, or end \"javaw.exe\" in Task Manager.",
  },
  logs_empty: { text: "No logs to export: launch the game at least once." },
  alt_account: {
    text: "Couldn't prepare the secondary account.",
    hint: "Sign this account in again from the login screen.",
  },

  // ── Game file updates ──
  manifest: { text: "The game file list is unavailable.", hint: NET_HINT },
  signature: {
    text: "The game file list signature is invalid.",
    hint: "Don't launch the game and let staff know.",
  },
  download: { text: "Couldn't download the game files.", hint: DL_HINT },
  manifest_expired: {
    text: "The game file list has expired.",
    hint: "Restart the launcher later or let staff know.",
  },
  manifest_rollback: {
    text: "The game file list received is older than the last accepted one.",
    hint: "Don't launch the game and let staff know.",
  },

  // ── Minecraft services / browser (sign-in) ──
  minecraft_services: {
    text: "Minecraft services rejected the sign-in.",
    hint: "Try again in a moment.",
  },
  browser: {
    text: "Couldn't open the browser.",
    hint: "Make sure a default browser is set in Windows.",
  },

  // ── API responses (content) ──
  conflict: {
    text: "This action isn't possible right now.",
    hint: "Refresh the page and try again.",
  },
  server_error: { text: "The Cursed Floors server has a problem.", hint: "Try again later." },
  unexpected_response: {
    text: "Unexpected response from the Cursed Floors server.",
    hint: "Update the launcher; if it keeps happening, contact staff.",
  },
  invalid_input: { text: "Invalid value.", hint: "Fix the input and try again." },
};

const GENERIC = `Something went wrong and no details were returned. ${STAFF_HINT}`;
const MAX_LEN = 500;

/** Strips accents and lowercases (lenient comparisons). */
function fold(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// The message already says what to do: don't add a hint on top.
// Tested on the lowercased text. English verbs, plus the legacy French
// ones while the backend still emits French messages.
const ACTION_RE =
  /(?:^|[^\p{L}])(check|make sure|try again|retry|sign in again|restart|contact|let staff know|report it|wait|choose|update the launcher|refresh|export|free up|close the game|close minecraft|don't launch|v[eé]rifie|r[eé]essaie|reconnecte|relance|red[eé]marre|contacte|pr[eé]viens|patiente|mets [aà] jour)(?![\p{L}])/u;

const USELESS = new Set(["", "erreur", "error", "echec", "failed", "undefined", "null", "[object object]", "unknown error", "erreur inconnue"]);

function isUseless(text: string, kind: string | null): boolean {
  const f = fold(text).replace(/[\s.!…]+$/, "").trim();
  return USELESS.has(f) || (kind !== null && f === kind);
}

/** JSON error strings (rare: re-serialised error) are parsed back. */
function parseMaybeJson(err: unknown): unknown {
  if (typeof err !== "string") return err;
  const t = err.trim();
  if (!t.startsWith("{")) return err;
  try {
    return JSON.parse(t) as unknown;
  } catch {
    return err;
  }
}

export function isIpcError(err: unknown): err is IpcError {
  return (
    typeof err === "object" &&
    err !== null &&
    typeof (err as { kind?: unknown }).kind === "string" &&
    "message" in err
  );
}

/** `kind` of the IPC error, or null if it isn't one. */
export function ipcErrorKind(err: unknown): string | null {
  const e = parseMaybeJson(err);
  return isIpcError(e) ? e.kind : null;
}

/** True if the error is an IPC error of one of the given kinds. */
export function isIpcErrorKind(err: unknown, ...kinds: string[]): boolean {
  const k = ipcErrorKind(err);
  return k !== null && kinds.includes(k);
}

function truncate(s: string, max: number): string {
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

/** Extracts the `message` field (string or array) from a NestJS body. */
function nestBodyMessage(body: string): string | null {
  const t = body.trim();
  if (!t) return null;
  try {
    const j = JSON.parse(t) as { message?: unknown; error?: unknown };
    if (typeof j.message === "string" && j.message.trim()) return j.message.trim();
    if (Array.isArray(j.message)) {
      const parts = j.message.filter((m): m is string => typeof m === "string" && !!m.trim());
      if (parts.length) return parts.join("; ");
    }
    if (typeof j.error === "string" && j.error.trim()) return j.error.trim();
  } catch {
    // Not JSON: plain text or a proxy's HTML page.
  }
  if (t.startsWith("<")) return "unexpected HTML response (server down or under maintenance?)";
  return truncate(t, 200);
}

// Legacy Rust ApiError format ("API a repondu 401 : {body}" / "API responded
// 401: {body}"), kept until every backend emits the new message.
const LEGACY_STATUS_RE = /API (?:a r[eé]pondu|responded) (\d{3})\s*:\s*([\s\S]*)$/i;

function rewriteLegacy(text: string): string {
  if (/^command \S+ not found$/i.test(text.trim())) {
    return "This feature doesn't exist in this launcher version. Update the launcher.";
  }
  const m = LEGACY_STATUS_RE.exec(text);
  if (!m) return text;
  const status = Number(m[1]);
  if (status === 401) return "Session expired: sign in again.";
  const detail = nestBodyMessage(m[2]);
  const prefix = text.slice(0, m.index).replace(/[\s:]+$/, "");
  const core = `the Cursed Floors server responded ${status}${detail ? `: ${detail}` : ""}`;
  return prefix ? `${prefix}: ${core}` : core;
}

/** Path, URL or file name: no forced capital, no trailing full stop. */
const isPathLike = (token: string) => /[\/]|:\/\/|\.[a-z0-9]{1,5}$/i.test(token);

/** Initial capital, normalised spaces, bounded length, final full stop
 *  (unless the sentence starts/ends with a path, URL or file). */
function asSentence(raw: string): string {
  let s = raw.replace(/\s+/g, " ").trim();
  const stripped = s.replace(/^(uncaught\s+)?(error|erreur)\s*:\s*/i, "");
  if (stripped) s = stripped;
  s = truncate(s, MAX_LEN);
  if (!isPathLike(s.split(" ", 1)[0])) s = s.charAt(0).toLocaleUpperCase("en-GB") + s.slice(1);
  if (/[\p{L}\p{N})\]»"']$/u.test(s) && !isPathLike(s.split(" ").pop() ?? "")) s += ".";
  return s;
}

/** Appends the hint; " — " if the sentence ends with a path (no full stop). */
function withHint(text: string, hint: string): string {
  if (/[.!?…]$/.test(text)) return `${text} ${hint}`;
  return `${text} — ${hint.charAt(0).toLocaleLowerCase("en-GB")}${hint.slice(1)}`;
}

/** Raw message + kind extracted from any rejected value. */
function extract(err: unknown): { kind: string | null; message: string } {
  const e = parseMaybeJson(err);
  if (e === null || e === undefined) return { kind: null, message: "" };
  if (typeof e === "string") return { kind: null, message: e };
  if (typeof e === "number" || typeof e === "boolean") return { kind: null, message: String(e) };
  if (e instanceof Error) return { kind: null, message: e.message };
  if (isIpcError(e)) {
    const m = e.message;
    return { kind: e.kind, message: typeof m === "string" ? m : m == null ? "" : JSON.stringify(m) };
  }
  if (typeof e === "object") {
    const o = e as Record<string, unknown>;
    for (const key of ["message", "error", "detail", "reason", "description"]) {
      const v = o[key];
      if (typeof v === "string" && v.trim()) return { kind: null, message: v };
    }
    try {
      const json = truncate(JSON.stringify(e), 300);
      return { kind: "internal", message: `Unexpected error response: ${json}` };
    } catch {
      return { kind: "internal", message: "" };
    }
  }
  return { kind: null, message: String(e) };
}

/**
 * Turns any error (invoke rejection, JS Error, string, unknown object) into
 * a readable sentence: the real cause returned by the backend, plus a
 * `kind`-specific hint when needed.
 *
 * @param context action that failed, prepended ("Couldn't send the
 *   message") — optional.
 */
export function formatIpcError(err: unknown, context?: string): string {
  const { kind, message } = extract(err);
  const known = kind ? KINDS[kind] : undefined;

  let text: string;
  if (isUseless(message, kind)) {
    if (known) {
      text = known.hint ? `${known.text} ${known.hint}` : known.text;
    } else if (kind) {
      text = `Something unexpected went wrong (${kind}). ${STAFF_HINT}`;
    } else {
      text = GENERIC;
    }
  } else {
    text = asSentence(rewriteLegacy(message));
    if (known?.hint && !ACTION_RE.test(text.toLocaleLowerCase("en-GB"))) text = withHint(text, known.hint);
  }

  const ctx = context?.trim().replace(/[\s.:;,]+$/, "");
  return ctx ? `${ctx}. ${text}` : text;
}
