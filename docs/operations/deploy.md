# Deploying the API

The API runs on the **Reborn VPS**, as its own Docker Compose project (`cursed-prod`, in `/opt/cursed`), next to the Reborn stack. It has its own Postgres. It is published through Reborn's Caddy, under a path prefix on Reborn's existing domain:

```
https://api.reborn-rp.com/cursed/v1/...  →  cursed-api:3000/v1/...
```

The Caddy site block for `{$API_DOMAIN}` in `/opt/reborn/infra/Caddyfile` has:

```caddy
	# Cursed Floors API (separate stack in /opt/cursed)
	handle_path /cursed/* {
		reverse_proxy cursed-api:3000
	}
```

`cursed-api` joins the external network `reborn-prod_reborn-edge` so Caddy can reach it. Postgres stays on a private network.

## First deploy

```bash
sudo mkdir -p /opt/cursed && sudo chown ubuntu:ubuntu /opt/cursed
git clone https://github.com/OMZBRK/cursed-jjk.git /opt/cursed && cd /opt/cursed
cp infra/.env.prod.example infra/.env.prod   # then fill it (openssl rand -base64 48)
docker compose -f infra/docker-compose.prod.yml --env-file infra/.env.prod up -d --build
docker compose -f infra/docker-compose.prod.yml exec api pnpm seed
```

Then add the Caddy block above, check it and reload:

```bash
docker exec reborn-caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker exec reborn-caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
curl https://api.reborn-rp.com/cursed/v1/health
```

Edit the Caddyfile **in place** (it is a single-file bind mount: an editor that replaces the file leaves Caddy on the old copy).

## Update

```bash
cd /opt/cursed && git pull
docker compose -f infra/docker-compose.prod.yml --env-file infra/.env.prod up -d --build
```

Migrations run when the container starts.

## Publish a mods manifest

On your machine (the private key never leaves `secrets/`):

```bash
pnpm manifest sign <unsigned.json> --key ../../secrets/manifest_ed25519_private.pem --out ../../secrets/<name>-signed.json
scp secrets/<name>-signed.json ubuntu@<vps>:/tmp/
```

On the VPS:

```bash
docker cp /tmp/<name>-signed.json cursed-api:/tmp/m.json
docker compose -f /opt/cursed/infra/docker-compose.prod.yml exec api pnpm manifest:import /tmp/m.json
```

The launcher must be built with the matching public key (`MANIFEST_PUBLIC_KEY_HEX_BUILD`, or `MANIFEST_PUBLIC_KEY_HEX` in the dev `.env`).

## Microsoft sign-in

The launcher reuses Reborn's Azure app registration (already approved for the Minecraft API). Its redirect is the loopback `http://localhost:53682/callback`, so nothing changes on Azure. Set `MS_CLIENT_ID` in the repo-root `.env` (dev) or `MS_CLIENT_ID_BUILD` (release). Players will see Reborn's app name on the Microsoft consent screen until Cursed Floors has its own approved app.
