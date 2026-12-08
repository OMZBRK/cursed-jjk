# syntax=docker/dockerfile:1.7
# Cursed Floors API image. Build context = repo root:
#   docker compose -f infra/docker-compose.prod.yml --env-file infra/.env.prod up -d --build
FROM node:22-alpine
RUN apk add --no-cache openssl \
 && corepack enable && corepack prepare pnpm@10.33.2 --activate
ENV CI=true
WORKDIR /repo

# Workspace manifests first so the dependency layer stays cached.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY api/package.json api/
COPY launcher/package.json launcher/
COPY tools/manifest-signer/package.json tools/manifest-signer/
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter @cursed/api...

COPY api ./api
WORKDIR /repo/api
RUN pnpm exec prisma generate && pnpm exec nest build && chown -R node:node /repo

ENV NODE_ENV=production PORT=3000
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget --quiet --spider http://localhost:3000/v1/health || exit 1

# Apply migrations, then start. ts-node stays installed for the seed and
# `pnpm manifest:import` (run with `docker compose exec api ...`).
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && node dist/main.js"]
