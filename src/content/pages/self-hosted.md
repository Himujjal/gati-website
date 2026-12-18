---
title: "Run Gati on your own hardware"
description: "API and web bundle on your host: embedded SQLite or distributed PostgreSQL."
eyebrow: "Self-hosting"
updated: 2026-12-14
---

Run Gati on your own hardware. The same API and web bundle run on one host you control. Start with [Run locally](/docs/getting-started/run-locally/).

## Why self-host

- **Data residency.** Rows, files and AI credentials stay on the host you choose.
- **Own LAN/API.** Offline-first clients can reach your API when the uplink is unreliable.
- **Readable database and logs.** You can inspect the database and logs yourself.

## What actually runs

One Bun process serves the Elysia API and the built web bundle; the same Expo clients for web, iOS and Android point at your API origin.

## Two storage profiles

| Profile | Database | Media | When |
| --- | --- | --- | --- |
| `embedded` | SQLite file (`DATABASE_URL`) | SQLite by default, or S3-compatible | One host, small team |
| `distributed` | PostgreSQL (`DATABASE_URL`) | SQLite or S3-compatible | Multiple API replicas |

`SERVER_PROFILE` selects the profile; the process refuses to boot without it.

## Deploy

Use Docker with a compose file and healthcheck, or bare Bun under systemd; see [Deployment](/docs/self-hosting/deployment/). Migrations run at boot, auth first, so an upgrade is a restart. Put TLS in front, with separate app and API origins.

## What you must set

Development needs nothing. Production should set:

- `SERVER_PROFILE` — `embedded` or `distributed`.
- `APP_PUBLIC_URL` and `API_PUBLIC_URL` — verification links and OAuth callbacks.
- `MEDIA_PUBLIC_BASE_URL` — the origin for signed media URLs.
- `MEDIA_URL_SECRET` — HMAC key; unset means ephemeral, and issued URLs die at restart.
- `AUTH_ENCRYPTION_KEY` — AES-256-GCM for TOTP secrets.
- `AI_CREDENTIAL_KEY` — only with AI; encrypts saved provider credentials.

See [Configuration](/docs/self-hosting/configuration/) for defaults and details.

## Backups and upgrades

Back up the data directory. With SQLite media, the archive includes files; with S3 it holds rows only, so back up media separately. Keep `MEDIA_URL_SECRET`, `AUTH_ENCRYPTION_KEY` and `AI_CREDENTIAL_KEY` with the backup but not inside it: a database without them cannot read its encrypted columns.

Upgrades are restart-shaped, with migrations at boot, auth first. Back up first anyway, because a downgrade cannot undo a migration.

Push needs VAPID (web), FCM (Android) and APNs (iOS). Mail needs SMTP or Resend; without a provider, production verification blocks signup completion.
