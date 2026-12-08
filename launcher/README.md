# @cursed/launcher

Cursed Floors desktop launcher — Tauri 2 (Rust) + React 19 + TypeScript + Vite 7 + Tailwind 4.

How sign-in and launch work: [`docs/launcher.md`](../docs/launcher.md).

## Develop

```bash
pnpm install                     # from the repo root
cp launcher/.env.example .env    # repo-root .env, loaded by dev builds
pnpm api:dev                     # the launcher needs the API to sign in
pnpm launcher:dev
```

## Check

```bash
pnpm --filter @cursed/launcher exec tsc -b       # types
pnpm --filter @cursed/launcher build             # tsc + vite build
cd launcher/src-tauri && cargo check && cargo test --lib
```

## Layout

- `src/routes/` — pages: `Login` (two-step Microsoft → Discord card), `Home`, `Mods`, `Patchnotes`, `Rules`, `Settings`.
- `src/components/` — UI; `src/lib/` — typed `invoke` wrappers (the webview never does HTTP itself).
- `src-tauri/src/` — `auth/` (Microsoft → Xbox → Minecraft → API), `api/`, `launcher/` (Java runtime, Mojang files, JVM args, play tokens), `manifest/` (signed mods manifest), `storage/` (OS keyring, prefs), `tray.rs`, `discord_rpc.rs`.
