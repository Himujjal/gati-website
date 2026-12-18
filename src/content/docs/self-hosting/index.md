---
title: "Self-hosting"
description: "Deploy the Gati API and web app on your own host, and configure it from a single table of environment variables."
section: "Self-hosting"
order: 0
icon: "server"
updated: 2026-12-14
---

Gati is one Bun process serving the API plus a static web bundle behind a reverse proxy. SQLite holds the domain rows, the job queue and — by default — the media bytes, so a single small host is enough; PostgreSQL is there when you need more than one API replica.

- **[Deployment](/docs/self-hosting/deployment/)** — the two server profiles, the Docker image and compose file, bare Bun with systemd, reverse-proxy assumptions, where the data lives, backups, and upgrades with rollback.
- **[Configuration](/docs/self-hosting/configuration/)** — every environment variable that matters, with defaults, whether it is required, and worked `.env` files.

Both pages follow what is in `deploy/`. If a variable is not in `.env.example`, the page says where it is read from instead.

> **Note.** Running Gati on your own machine for development is a shorter path: see [Run Gati locally](/docs/getting-started/run-locally/).
