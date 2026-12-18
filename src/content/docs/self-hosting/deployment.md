---
title: "Deployment"
description: "Run the Gati API and web app on your own host with Docker or bare Bun, and keep the database, media, backups, and upgrades in hand."
section: "Self-hosting"
order: 10
status: stable
icon: "globe"
updated: 2026-12-14
---

Self-hosting Gati is two things: one Bun process that serves the API, and a static web bundle served by a reverse proxy. There is no database server, no Redis and no queue broker — SQLite holds the domain rows, the job queue, the analytics tables and, by default, the media bytes.

Everything on this page comes from `deploy/`: `Dockerfile`, `docker-compose.yml`, `Caddyfile`, `vm-deploy.sh`, and the bare-Bun units under `ovh/`.

## Profiles

`SERVER_PROFILE` selects the storage backend and is mandatory. A missing or unknown value refuses to boot, so a misconfigured host fails at start rather than at the first write.

| Profile | `SERVER_PROFILE` | Database | Where the repo uses it |
| --- | --- | --- | --- |
| Embedded | `embedded` | One SQLite file from `DATABASE_URL` | Docker image default, staging, PR previews |
| Distributed | `distributed` | PostgreSQL from `DATABASE_URL`, pool size from `DATABASE_POOL_MAX` | Multiple API replicas; AI runs in a separate `bun run ai:worker` process |

Embedded runs the API and the in-process job runner in one process. Distributed switches the API to producer-only jobs and requires a PostgreSQL instance; the standalone AI worker refuses to start unless `SERVER_PROFILE=distributed` and `AI_ENABLE_PACKAGE=1`.

## Docker

The image bundles the API server and the web SPA, so one build artifact serves both:

```sh
docker build -f deploy/Dockerfile -t gati-api:latest .
```

The runtime image sets `NODE_ENV=production`, `PORT=4000`, `SERVER_PROFILE=embedded`, `DATABASE_URL=/data/gati.db` and `MEDIA_STORAGE=sqlite`, runs as an unprivileged `gati` user, declares `/data` as a volume, and probes itself with `GET http://127.0.0.1:4000/`.

`deploy/docker-compose.yml` defines `api` (production, `env_file: .env`, volume `gati-data` at `/data`), `api-staging` (the same image with `env_file: .env.staging` and `gati-staging-data`), and `caddy` (ports 80/443, mounting `./Caddyfile`, `./web`, `./website`, `./previews` and `./logs`).

Images are selected by `PROD_IMAGE` and `STAGING_IMAGE` in `.env.images`, which is how `deploy/vm-deploy.sh` rolls a deploy forward or back without editing the compose file:

```sh
docker compose --env-file .env.images ps
docker compose --env-file .env.images logs -f api caddy
docker compose --env-file .env.images up -d --no-build --no-deps api
```

Neither API service publishes a host port; the proxy reaches `api:4000` over the compose network, which is the only topology the bundled Caddyfile assumes.

## Bare Bun with systemd

The OVH staging and preview hosts run the same API without Docker: a bundled `app-server-entry.js`, a patched `web-dist/`, and a systemd unit. The build step is the one in the Dockerfile:

```sh
bun build src/app/app-server-entry.ts --target=bun --outdir=/srv/gati/staging/releases/<sha>
```

Releases are directories under `/srv/gati/staging/releases/`, and `/srv/gati/staging/current` is a symlink to the active one, so a rollback is a symlink change. The unit keeps the process honest about its configuration:

```ini
[Service]
Type=simple
User=gati
Group=gati
WorkingDirectory=/srv/gati/staging/current
EnvironmentFile=-/srv/gati/shared.env
EnvironmentFile=/srv/gati/staging/.env
ExecStart=/usr/local/bin/bun /srv/gati/staging/current/app-server-entry.js
MemoryMax=512M
NoNewPrivileges=true
Restart=always
RestartSec=2s
```

`shared.env` holds values several releases share, such as AI and auth keys; the per-release `.env` holds the port, database path and media settings. No `PORT` is set in the unit — it comes from that file.

## Reverse proxy assumptions

The bundled Caddyfile encodes four requirements your own proxy must reproduce if you replace it:

- **TLS termination** on one origin for the app and one for the API. The web bundle is built with `EXPO_PUBLIC_BASE_URL=https://__GATI_API_ORIGIN__` as a placeholder; `deploy/vm-deploy.sh` replaces that string with `https://api.usegati.com` when it extracts `web-dist/`. Build with your real API origin, or patch the bundle the same way.
- **Cross-origin isolation on the SPA.** `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` are required by the SQLite-backed client storage. Without them the app loads but its local database does not.
- **Cross-origin resource policy on the API.** `Cross-Origin-Resource-Policy: cross-origin`, so the COEP-isolated page may call the API.
- **Unbuffered streaming and a 64 MB body ceiling.** `flush_interval -1` keeps server-sent events live, and `max_size 64MB` matches the media upload ceiling.

The SPA needs `try_files {path} /index.html` for client-side routes, but that fallback must not be applied to paths with a file extension.

## Where the data lives

`DATABASE_URL` accepts either a file or a directory in the embedded profile. An existing directory gets `mainsqlite.sqlite` inside it; a missing path ending in `.db` or `.sqlite` is a file; anything else becomes a directory with `mainsqlite.sqlite` inside.

| Context | `DATABASE_URL` | File on disk |
| --- | --- | --- |
| Local development | unset (defaults to `./dist`) | `./dist/mainsqlite.sqlite` |
| Docker image | `/data/gati.db` | `/data/gati.db` in the `gati-data` volume |
| Bare Bun staging | `/srv/gati/staging/data/gati.db` | `/srv/gati/staging/data/gati.db` |

A `-wal` and `-shm` file appear beside the database while the process runs. They are part of the live state, not separate stores.

## Media storage

Two backends, selected by `MEDIA_STORAGE` or inferred from whether an S3 endpoint is set.

- **SQLite object store** is the default. Media bytes are rows in the `objects` table of the same database file, so there is nothing extra to back up and nothing extra to run. It is single-instance by design: a URL minted by one process cannot read another process's file.
- **S3-compatible storage** activates when `S3_ENDPOINT` (or `S3_URL`) is set, or when `MEDIA_STORAGE=s3`. It works with AWS S3, Cloudflare R2, MinIO or anything else speaking the API. Presigned upload and download URLs point at the provider, so API replicas do not need to share a disk.

In both modes, single PUTs stop at 5 MiB and larger files go through an upload session that assembles parts. With the embedded store, the aggregate session ceiling defaults to 64 MiB (`MEDIA_MULTIPART_MAX_BYTES`) — the practical limit for a self-hosted single instance. Set `MEDIA_URL_SECRET` in either mode, or every signed URL dies at restart. See [Configuration](/docs/self-hosting/configuration/) for the exact variables.

## Backups

Back up three things: the database, the media, and the secrets.

For the Docker layout, stop the API before copying so the file is not mid-write:

```sh
docker compose --env-file .env.images stop api
docker run --rm -v gati_gati-data:/data -v "$PWD":/backup alpine \
  tar czf "/backup/gati-backup-$(date +%F-%H%M).tar.gz" -C /data .
docker compose --env-file .env.images start api
```

For a bare-Bun host, stop `gati-staging.service`, copy the database and its `-wal`/`-shm` siblings, then start it again.

With the SQLite object store, that archive contains the media too. With S3, media lives in the bucket and needs the provider's own backup or replication; the archive then holds only rows.

Keep `MEDIA_URL_SECRET`, `AUTH_ENCRYPTION_KEY` and `AI_CREDENTIAL_KEY` with the backup but not inside it: they sign media URLs, encrypt TOTP secrets, and encrypt saved AI credentials. Restoring a database without them leaves an instance that cannot read its own encrypted columns.

## Upgrading

The repository's own path is `deploy/vm-deploy.sh`, run from `~/gati-deploy` on the host:

```sh
./vm-deploy.sh prod gati-api:<sha>
```

It validates the Caddyfile, extracts `web-dist/` into a new `web/releases/<env>-<tag>-<id>` directory, injects the API origin, rewrites `.env.images`, starts the target service with `--no-build --no-deps`, reloads Caddy, waits up to 45 seconds for the container healthcheck plus a root probe, and rolls the previous image back if either fails. Only then does it flip the `web/prod` symlink, and it prunes everything past the six newest releases.

A manual upgrade is the same sequence without the guardrails: build or pull the new image, `docker compose up -d`, and watch `ps` until the healthcheck reads `healthy`. Migrations run at boot, in a fixed order with auth first, so an upgrade is a restart rather than a separate migrate step. Take the backup first anyway — a downgrade cannot undo a migration.

For multi-instance deployments, front the API replicas with your proxy, point `DATABASE_URL` at PostgreSQL, move media to S3, and run `bun run ai:worker` as its own service. The embedded profile assumes one process per database file.
