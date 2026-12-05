# @cursed/api — Cursed Floors launcher API

Minimal NestJS 11 + Prisma 6 (PostgreSQL) backend for the **Cursed Floors** desktop
launcher (Jujutsu Kaisen themed, permadeath Minecraft MMORPG). It only covers what the
launcher needs for sign-in and the home screen: Microsoft/Minecraft login, JWT sessions,
Discord linking, live server status, patch notes, rules, the signed launch manifest and
short-lived play tokens.

All routes are served under the `/v1` prefix (default port `3000`).

## Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/v1/health` | — | Liveness: `{ "ok": true }` |
| POST | `/v1/auth/login` | — | `{ mcAccessToken }` → validated against Mojang `/minecraft/profile`, user upserted → `{ accessToken, refreshToken, user }` |
| POST | `/v1/auth/dev-login` | — | `{ username }` → fake account with the offline-mode UUID (MD5 `OfflinePlayer:<name>`, UUIDv3). **403 when `NODE_ENV=production`** |
| POST | `/v1/auth/refresh` | — | `{ refreshToken }` → rotated token pair (replay revokes that token's family) |
| POST | `/v1/auth/logout` | JWT | Revokes the account's active sessions (204) |
| GET | `/v1/auth/me` | JWT | Public user (`id, minecraftUuid, minecraftUsername, displayName, avatarUrl, role, discord`) |
| GET | `/v1/auth/discord/start` | JWT | `{ url, state }` — Discord OAuth2 authorization URL (state kept in RAM, 5 min TTL) |
| GET | `/v1/auth/discord/callback` | — | OAuth2 redirect target; stores the link and renders an HTML page |
| DELETE / POST | `/v1/auth/discord/unlink` | JWT | Removes the Discord link (204). The launcher uses `DELETE` |
| GET | `/v1/me/profile` | JWT | Same payload as `/auth/me` |
| PATCH | `/v1/me/profile` | JWT | `{ displayName }` (2–24 chars) → `{ displayName }` |
| GET | `/v1/server/status` | — | Minecraft Server List Ping: `{ online, players: {online,max}, version, motd, latencyMs, fetchedAt }` (10 s cache) |
| GET | `/v1/patchnotes?page=1&size=10` | JWT | `{ items: [{ id, version, title, thumbnail, pinned, publishedAt, excerpt }], total }` |
| GET | `/v1/patchnotes/:id` | JWT | Patch note with full markdown `content` |
| GET | `/v1/rules/current` | JWT | `{ version, content, publishedAt }` |
| GET | `/v1/manifest/current` | JWT | Signed launch manifest, returned exactly as stored (`issuedAt` / `expiresAt` are the signed values) |
| POST | `/v1/play/session` | JWT | Optional `{ serveur }` → `{ playToken, expiresAt, scope: "play", aud, adresse }` (HMAC-SHA256, 5 min) |

Errors use the standard NestJS shape `{ statusCode, message, error }` with English messages.

### Play tokens

`<base64url(JSON payload)>.<base64url(HMAC-SHA256(CURSED_PLAY_TOKEN_SECRET, payloadB64))>`
with payload `{ sub, mcUuid, mcUsername, iat, exp, scope: "play", aud? }`. Any
authenticated, non-banned account gets a token; the server plugin verifies it with the same
secret. `aud` is the requested server (`serveur`, must be in `CURSED_SERVER_IDS`) or
`CURSED_SERVER_ID`; `adresse` is `{ host, port }` from `CURSED_SERVER_ADDRESSES`, or `null`.

### Manifest publishing

There is no publish endpoint. Insert a signed manifest into the `Manifest` table
(set `isCurrent = true` on the new row and `false` on the others) with the exact
`issuedAt` / `expiresAt` values that were signed.

### Roles

`User.role` is `PLAYER` (default), `STAFF` or `ADMIN`. `RolesGuard` + `@Roles('STAFF')`
are available for future staff routes (ADMIN always passes); no current route uses them.

## Running locally

Prerequisites: Node 20+, pnpm 10, Docker.

```bash
# 1. Postgres 16 + Redis 7 (from the workspace root)
docker compose -f infra/docker-compose.yml up -d

# 2. Environment
cd api
cp .env.example .env          # then set JWT_SECRET and CURSED_PLAY_TOKEN_SECRET

# 3. Dependencies, Prisma client, database
pnpm install
pnpm prisma:generate
pnpm exec prisma migrate deploy   # or: pnpm prisma:migrate (dev, creates new migrations)
pnpm seed                         # one patch note + placeholder rules (idempotent)

# 4. Run
pnpm start:dev                    # http://localhost:3000/v1/health
```

Other scripts: `pnpm build` (→ `dist/`), `pnpm start:prod`, `pnpm test` (Jest unit tests),
`pnpm typecheck`.

Environment files are loaded from `api/.env` first, then the workspace root `.env`.
The Prisma CLI reads `api/.env`.

For launcher development without a Microsoft app registration, use
`POST /v1/auth/dev-login`; a Paper server in `online-mode=false` will see the same UUID.

## Environment variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | — | PostgreSQL connection string |
| `JWT_SECRET` | yes | — | HS256 signing secret for access tokens |
| `JWT_ISSUER` | no | `cursed-floors` | JWT `iss` |
| `JWT_AUDIENCE` | no | `cursed-floors` | JWT `aud` |
| `JWT_ACCESS_TTL` | no | `15m` | Access-token lifetime (refresh tokens: 30 days) |
| `CURSED_PLAY_TOKEN_SECRET` | yes | — | Play-token HMAC secret shared with the server plugin (32+ chars) |
| `CURSED_SERVER_ID` | no | — | Default play-token `aud` |
| `CURSED_SERVER_IDS` | no | — | Comma-separated server ids a launcher may request |
| `CURSED_SERVER_ADDRESSES` | no | — | `id=host:port,...` returned as `adresse` |
| `CURSED_SERVER_HOST` | no | — | Minecraft host for `/server/status` (empty = always offline) |
| `CURSED_SERVER_PORT` | no | `25565` | Minecraft port for `/server/status` |
| `DISCORD_CLIENT_ID` | for linking | — | Discord application id |
| `DISCORD_CLIENT_SECRET` | for linking | — | Discord application secret |
| `DISCORD_REDIRECT_URI` | for linking | — | e.g. `http://localhost:3000/v1/auth/discord/callback` |
| `PORT` | no | `3000` | HTTP port |
| `NODE_ENV` | no | — | `production` disables dev-login and Nest-side CORS |
| `REDIS_URL` | no | — | Reserved; not used by the API yet |

## Layout

```
api/
├── prisma/
│   ├── schema.prisma          # User, Session, Manifest, PatchNote, Rules
│   ├── migrations/0001_init/  # initial SQL migration
│   └── seed.ts
└── src/
    ├── auth/                  # Mojang login, dev-login, JWT, refresh rotation, roles guard
    ├── discord/               # Discord OAuth2 linking
    ├── me/                    # profile read / display-name update
    ├── manifest/              # GET /manifest/current
    ├── patchnotes/  rules/
    ├── play/                  # HMAC play tokens
    ├── server-status/         # Server List Ping (slp.ts)
    └── prisma/  common/
```
