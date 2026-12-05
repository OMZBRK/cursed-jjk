// DEV-ONLY: answers IPC commands when the UI runs in a plain browser
// (`pnpm --filter @cursed/launcher dev`, no Tauri), so screens can be
// previewed and screenshotted. Never bundled in release: lib/tauri.ts only
// imports it behind `import.meta.env.DEV`.
//
//   http://localhost:1420/home          signed in
//   http://localhost:1420/login?signedout  login card

const now = Date.now();
const iso = (daysAgo: number) => new Date(now - daysAgo * 86_400_000).toISOString();

const USER = {
  id: "preview",
  minecraftUuid: "069a79f4-44e9-4726-a5be-fca90e38aaf5",
  minecraftUsername: "Sorcerer",
  displayName: null,
  avatarUrl: null,
  role: "ADMIN",
  discord: { userId: "0", username: "sorcerer", linkedAt: iso(1) },
};

const PATCHES = [
  {
    id: "p1",
    version: "0.1.0",
    title: "Pre-production — launcher v0.1",
    thumbnail: null,
    pinned: true,
    publishedAt: iso(0),
    excerpt: "First pre-production build: Microsoft sign-in, Discord linking, signed game files.",
    content: "# Pre-production\n\nFirst build of the **Cursed Floors** launcher.",
  },
  {
    id: "p2",
    version: "0.0.9",
    title: "Kyoto blockout walkable",
    thumbnail: null,
    pinned: false,
    publishedAt: iso(4),
    excerpt: "Kyoto Station, the Academy and Gion are walkable in grey.",
    content: "Kyoto in grey.",
  },
  {
    id: "p3",
    version: "0.0.8",
    title: "Knockout & Black Flash prototype",
    thumbnail: null,
    pinned: false,
    publishedAt: iso(9),
    excerpt: "Knockout state, revive window and the first Black Flash timing.",
    content: "Combat prototype.",
  },
];

export function previewInvoke(cmd: string, args?: Record<string, unknown>): unknown {
  const signedOut = new URLSearchParams(window.location.search).has("signedout");
  switch (cmd) {
    case "auth_resume_session":
      return signedOut ? null : { user: USER };
    case "auth_me":
    case "auth_refresh_access":
      return USER;
    case "patchnotes_list":
      return { items: PATCHES.slice(0, Number(args?.size ?? 10)), total: PATCHES.length };
    case "patchnotes_detail":
      return PATCHES.find((p) => p.id === args?.id) ?? PATCHES[0];
    case "rules_current":
      return { version: "0.1.0", content: "Rules", publishedAt: iso(0) };
    case "server_status":
      return {
        online: true,
        players: { online: 37, max: 500 },
        version: "26.2",
        motd: "Cursed Floors",
        latencyMs: 24,
        fetchedAt: new Date().toISOString(),
      };
    case "network_ping_health":
      return { ok: true, latencyMs: 24 };
    case "launcher_check_update":
      return {
        version: "0.1.0-dev",
        minecraftVersion: "26.2",
        plan: [],
        bytesTotal: 0,
        minLauncherVersion: "0.1.0",
        launcherVersion: "0.1.0",
        launcherOutdated: false,
      };
    case "launcher_game_status":
      return { running: false, pid: null };
    case "launcher_list_optional_mods":
    case "launcher_mods_list":
      return [];
    default:
      return undefined;
  }
}
