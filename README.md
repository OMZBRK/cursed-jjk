# Cursed Floors

> 呪術 · 四十九層 — Japan is sealed into **49 Floors**. Climb them together. You only get **one life**.

Cursed Floors is a Jujutsu-Kaisen-inspired, SAO-style **permadeath MMORPG on Minecraft: Java Edition**. English-speaking server. This is the team monorepo.

| Folder | What lives there | Owner role |
|---|---|---|
| [`docs/`](docs/) | Kickoff, design specs per system, link to the design bible | Lead / Game design |
| [`server/`](server/) | Java plugins on the server fork (one module per system) | Server devs (Combat, Systems) |
| [`client/`](client/) | Fabric client mod (HUD, inventory, menus, OST) | Client dev |
| [`launcher/`](launcher/) | Tauri 2 + React launcher (Microsoft → Discord sign-in, updates, play) | Client dev |
| [`api/`](api/) | NestJS API used by the launcher (auth, play tokens, patch notes, rules, manifest) | Client dev / Systems |
| [`infra/`](infra/) | Local dev services (Postgres 16, Redis 7) | Systems |
| [`resourcepack/`](resourcepack/) | Models, textures, sounds, VFX (Git LFS) | 3D / 2D / UI / VFX |
| [`maps/`](maps/) | WorldPainter files, schematics (Git LFS) | Builders |
| [`tools/`](tools/) | Scripts (WorldPainter, export, CI helpers) | Everyone |

`api/` and `infra/` were added on top of the kickoff layout because the launcher needs its API to sign in.

## Quick start (launcher + API)

Requirements: Node ≥ 20, pnpm 10, Rust (stable, MSVC on Windows), Docker (for Postgres/Redis), Git LFS.

```bash
git lfs install
pnpm install
pnpm infra:up                      # Postgres + Redis
cp api/.env.example api/.env       # fill in the placeholders
pnpm --filter @cursed/api prisma:migrate
pnpm --filter @cursed/api seed
pnpm api:dev                       # http://localhost:3000/v1
pnpm launcher:dev                  # Tauri window (dev build has a "sign in without Microsoft" button)
```

See [`launcher/README.md`](launcher/README.md) and [`api/README.md`](api/README.md) for details.

## Working together

Read [`CONTRIBUTING.md`](CONTRIBUTING.md) before your first push: `main` ← `dev` ← one branch per person, PRs only, 1 review + green CI, commit style `[zone] what changes`.

## Legal

Not affiliated with Mojang Studios, Microsoft, Discord, or the authors/publishers of *Jujutsu Kaisen*. Server monetisation follows the Minecraft Usage Guidelines: cosmetics only, nothing that affects gameplay.
