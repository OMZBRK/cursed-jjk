# Launcher — how it works

Forked from the Reborn launcher (Tauri 2 + React 19 + Rust) with every roleplay feature removed (whitelist applications, customs sessions, characters, lore, tickets, screenshots feed).

## Sign-in: two-step welcome card

1. **Microsoft** — Rust runs the OAuth flow (Microsoft → Xbox Live → XSTS → Minecraft token), then exchanges the Minecraft token at `POST /v1/auth/login`. The API re-validates it with Mojang and returns `{accessToken, refreshToken, user}`. Tokens stay in the OS keyring, never in the webview.
2. **Discord** — `GET /v1/auth/discord/start` opens the browser; the launcher polls `GET /v1/auth/me` until `user.discord` is set. A linked Discord is required to reach the home screen.

Dev builds show `[DEV] Sign in without Microsoft` (`POST /v1/auth/dev-login`, offline UUID) and `[DEV] Skip the Discord step`.

## Playing

- `POST /v1/play/session` → HMAC play token (`CURSED_PLAY_TOKEN_SECRET`, shared with the server plugin), written to `<game>/.cursed-play-token` and passed to the JVM as `-Dcursed.playTokenPath`. The client mod sends it to the server on join (`cursed:auth` payload) so the server can reject unofficial clients.
- Other sysprops for the client mod: `-Dcursed.server.host/.port`, `-Dcursed.apiUrl`, `-Dcursed.staff`.
- Mods come from the signed manifest (`GET /v1/manifest/current`, Ed25519; public key baked at build time via `MANIFEST_PUBLIC_KEY_HEX_BUILD`).

## Config

All values come from env vars — see [`launcher/.env.example`](../launcher/.env.example). Runtime vars override `*_BUILD` compile-time vars in dev.

## Still to do

- Full English pass on Rust error messages (still French).
- App icons, final fonts (Dela Gothic One per the bible), Discord invite URL.
- Auto-update: disabled until a release server and a Tauri signing key exist (`plugins.updater` in `tauri.conf.json`).
- Closed-beta tester access (the roadmap mentions "whitelist via the launcher" at M6) — a simple tester allow-list, not the old RP application flow.
