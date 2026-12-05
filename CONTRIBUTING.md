# Contributing

## Branches

```
main            ← production: what runs on the public server. Protected.
 └── dev        ← integration: all validated work lands here. Protected.
      ├── <firstname>         ← one personal branch per team member
      └── <firstname>/<topic> ← optional sub-branch for a big topic, merged into your branch
```

1. Work **only on your own branch**: `git checkout -b <firstname> dev`.
2. Before opening a PR: `git pull origin dev` into your branch and fix conflicts locally.
3. **PR `<firstname>` → `dev`**: 1 approving review, CI green, then **squash merge**.
4. **PR `dev` → `main`**: only at a milestone, approved by the Lead, tagged (`v0.2-slice`, `v0.6-closed-beta`, `v0.8-open-beta`, `v1.0`).
5. Nobody pushes directly to `dev` or `main` (branch protection is on).
6. Commit messages are short: `[zone] what changes` — e.g. `[combat] black flash timing window`, `[launcher] english login copy`.

Zones (also used as issue labels): `combat`, `systems`, `client`, `launcher`, `api`, `maps`, `towns`, `terrain`, `3d`, `ui-vfx`, `content`, `docs`, `infra`.

## Issues & board

- One GitHub Issue per task, with a zone label and the milestone it belongs to.
- Milestones: `v0.2-slice`, `v0.6-closed-beta`, `v0.8-open-beta`, `v1.0`.

## Assets & Git LFS

- Run `git lfs install` once. `.gitattributes` routes `.world`, `.schem`, `.blend`, heavy textures, audio and video to LFS.
- Exported Minecraft worlds do **not** go in Git: publish them as a release asset or put them on the server storage.
- Only commit assets we made or have the rights to. No ripped anime art, music or models.

## Secrets

Never commit real secrets, server IPs, OAuth client secrets or tokens. Each app has a `.env.example` with placeholders; your real `.env` stays local (it is git-ignored).

## Language

The server and its players are English-speaking: everything players see (launcher, mod, chat, docs for players) is written in **English**. Internal docs may be in French.
