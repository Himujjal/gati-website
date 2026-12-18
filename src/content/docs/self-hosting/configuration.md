---
title: "Configuration"
description: "Every Gati environment variable that matters, its default, whether it is required, and worked .env files for local development and a small server."
section: "Self-hosting"
order: 20
status: stable
icon: "settings"
updated: 2026-12-14
---

Gati reads configuration from environment variables, in practice a `.env` file at the repository root that Bun loads at startup. `bun dev` and `bun run setup` write a minimal one on first run and never overwrite it; `.env.example` is the annotated reference.

Nothing is required for development. A production deployment should set `SERVER_PROFILE`, `APP_PUBLIC_URL`, `API_PUBLIC_URL`, `MEDIA_PUBLIC_BASE_URL`, a stable `MEDIA_URL_SECRET` and `AUTH_ENCRYPTION_KEY`; everything else has a safe default.

## Server and ports

| Variable | Default | Purpose | Required |
| --- | --- | --- | --- |
| `SERVER_PROFILE` | none | `embedded` (SQLite) or `distributed` (PostgreSQL); boot fails if unset | Yes |
| `SERVER_PORT` | `4000` | API port used by `bun dev`; the web bundle follows it | No |
| `PORT` | unset | Process override for the API; wins over `SERVER_PORT`; `4000` in the image | No |
| `APP_PORT` | `8081` | Expo web dev port | No |
| `EXPO_PUBLIC_BASE_URL` | `http://localhost:<SERVER_PORT>` | API base URL inlined into the web bundle | No |
| `NODE_ENV` | unset (`production` in the image) | Turns on production gates: enforced verification, AI egress rules | No |

`PORT` first, then `SERVER_PORT`, then `4000`: the server and the web launcher share that precedence, so the bundle never points at a dead port.

## Database

| Variable | Default | Purpose | Required |
| --- | --- | --- | --- |
| `DATABASE_URL` | `./dist` when embedded | SQLite file or directory, or a PostgreSQL URL when distributed | Yes for `distributed` |
| `DATABASE_POOL_MAX` | driver default | Maximum PostgreSQL pool size | No |

A missing embedded path ending in `.db` or `.sqlite` is a file; a directory path gets `mainsqlite.sqlite` inside it. Domain rows, jobs, analytics and — by default — media bytes live in that file.

## Media storage

| Variable | Default | Purpose | Required |
| --- | --- | --- | --- |
| `MEDIA_STORAGE` | unset (auto) | `sqlite`, `s3`, or unset to select S3 when an endpoint exists | No |
| `MEDIA_PUBLIC_BASE_URL` | `EXPO_PUBLIC_BASE_URL`, then `http://127.0.0.1:$PORT` | Origin used to mint signed SQLite media URLs | No, but set it |
| `MEDIA_URL_SECRET` | random per process | HMAC key: `hex:` + 64 hex chars, or `raw:` + 32+ bytes | Yes in production |
| `S3_ENDPOINT` | unset | S3-compatible endpoint; its presence selects the S3 backend | With S3 |
| `S3_REGION` | `auto` (`us-east-1` in the example) | Provider region | With S3 |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | none | Credentials | With S3 |
| `S3_BUCKET` | `gati` (`gati-media` in the example) | Bucket name | With S3 |

Without `MEDIA_URL_SECRET` the process generates an ephemeral key, warns, and every URL it issued stops working at restart. `MEDIA_STORAGE=s3` with no endpoint fails at boot rather than at the first upload. `MINIO_CONTAINER`, `MINIO_VOLUME`, `MINIO_CONSOLE_PORT` and `MINIO_IMAGE` override the local MinIO lane.

## Auth, sessions and mail

| Variable | Default | Purpose | Required |
| --- | --- | --- | --- |
| `APP_PUBLIC_URL` | request origin, else `http://localhost:8081` | Base URL for verification and reset links | Yes in production |
| `API_PUBLIC_URL` | `EXPO_PUBLIC_BASE_URL`, else localhost | OAuth callback base and API origin in MCP metadata | Yes in production |
| `AUTH_ENCRYPTION_KEY` | derived in development | AES-256-GCM key for TOTP secrets: base64 of 32 bytes, `hex:`, `raw:` | Yes in production |
| `AUTH_REQUIRE_EMAIL_VERIFICATION` | on everywhere except tests | Require verification before a signup session | No |
| `AUTH_VERIFICATION_RESEND_COOLDOWN_MS` | `30000` | Minimum gap between verification resends | No |
| `AUTH_DEV_ACCEPT_ANY_VERIFICATION` | on in dev with no mail provider | Accept any verification code locally | No, never in production |
| `OAUTH_GOOGLE_CLIENT_ID` / `_SECRET` / `_REDIRECT_URI` | unset | Google sign-in; callback defaults to `<API_PUBLIC_URL>/auth/oauth/google/callback` | No |
| `OAUTH_GITHUB_CLIENT_ID` / `_SECRET` / `_REDIRECT_URI` | unset | GitHub sign-in, same callback shape | No |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | unset / `587` / unset / unset | Transactional mail over SMTP with STARTTLS or implicit TLS | No |
| `RESEND_API_KEY` | unset | Transactional mail over the Resend HTTP API | No |
| `EMAIL_FROM` | `SMTP_USER`, else `no-reply@localhost` | From address on outbound mail | No |

The mail transport picks `SMTP_HOST` first, then `RESEND_API_KEY`, then a console fallback that is fine locally and useless on a server. With no provider configured, development relaxes verification; production enforces it regardless of the flag. `OAUTH_ALLOWED_REDIRECT_SCHEMES` adds native deep-link schemes for OAuth redirects.

## Push notifications

All four lanes are optional; with none configured the app simply does not offer push. Each lane needs the credential pair for its platform, and no lane is required for the others to work.

| Variable | Default | Purpose | Required |
| --- | --- | --- | --- |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | unset | Web Push by VAPID — Chrome, Firefox, Edge, Safari and installed PWAs. Generate with `bun run scripts/gen-vapid.ts` | For web push |
| `VAPID_SUBJECT` | `mailto:notifications@localhost` | Contact URI sent with web-push requests; must be a `mailto:` or `https://` URI | For web push |
| `FCM_PROJECT_ID` / `FCM_CLIENT_EMAIL` / `FCM_PRIVATE_KEY` | unset | Android push through Firebase Cloud Messaging | For FCM |
| `APNS_TEAM_ID` / `APNS_KEY_ID` / `APNS_PRIVATE_KEY` | unset | iOS push through Apple Push Notification service. `APNS_PRIVATE_KEY` must be a `.p8` key | For APNs |
| `APNS_BUNDLE_ID` | unset | App bundle the key belongs to | For APNs |
| `APNS_SANDBOX` | unset | `1` (or `true`) routes to the APNs sandbox for Xcode debug builds; omit for TestFlight and the App Store | No |
| `EXPO_PUSH_ACCESS_TOKEN` | unset | Expo Push Service, if you issue Expo push tokens instead of direct FCM/APNs ones | No |

Multi-line private keys (`FCM_PRIVATE_KEY`, `APNS_PRIVATE_KEY`) are stored on one line with `\n` escapes — a raw PEM block pasted across lines will fail to parse.

## AI provider keys

AI is off unless `AI_ENABLE_PACKAGE=1`. With it on, the server refuses to boot without a credential key and an approved provider origin.

| Variable | Default | Purpose | Required |
| --- | --- | --- | --- |
| `AI_ENABLE_PACKAGE` | unset (disabled) | `1` mounts the AI screen, models and tools | To use AI |
| `AI_CREDENTIAL_KEY` | none | Base64 of 32 random bytes; encrypts saved model credentials | With AI |
| `AI_BASE_URL` | unset | Provider base URL; must be an approved HTTPS origin | With AI, except the local shortcut |
| `AI_APPROVED_ORIGIN` | unset | The same origin, named independently in the allowlist | With AI, except the local shortcut |
| `AI_TRUSTED_EGRESS` | unset | `1` in production; an operator-confirmed egress boundary | Yes in production with AI |
| `AI_DEV_LMSTUDIO` | unset | `1` pins the dev shortcut to `http://127.0.0.1:1234/v1`; refused in production | No |
| `AI_PROVIDER_TIMEOUT_MS` | `30000`, or `180000` for LM Studio | Per-request ceiling, 1000–600000 | No |
| `AI_PROVIDER_MAX_TOKENS` | `8192` | Whole-turn completion budget, 256–32768 | No |

Generate both secrets privately: `openssl rand -base64 32` for `AI_CREDENTIAL_KEY` and `AUTH_ENCRYPTION_KEY`. `AI_REPLICA_ID` and `AI_DEV_PROVIDER_HEADERS` serve multi-replica and dev setups respectively.

## MCP write policy

`MCP_WRITE_POLICY` is read by the MCP tool layer and is not listed in `.env.example`. Unset leaves the decision to the workspace policy.

| Value | Effect |
| --- | --- |
| `enabled` | Write tools are listed and callable, subject to the token's scopes |
| `read_only` | Write tools are hidden from the tool list and refused if called |
| `disabled` | MCP access is refused for every workspace |

The environment policy and a workspace's own policy combine: `disabled` at either level wins, `read_only` at either level blocks writes, and only two `enabled` values leave writes open. A token still cannot exceed its issued scopes. See [MCP write policy](/docs/mcp/write-policy/).

## Worked example: local development

What `bun dev` writes on first run:

```sh
SERVER_PORT=4000
APP_PORT=8081

MEDIA_STORAGE=sqlite
MEDIA_URL_SECRET=hex:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef
```

For local MinIO instead, drop `MEDIA_STORAGE=sqlite` and set the `S3_*` block listed above.

`bun dev` and `bun run server` set `SERVER_PROFILE=embedded` for you. If you run `bun src/app/app-server-entry.ts` directly, set it yourself or the process exits.

## Worked example: a small self-hosted instance

One host, one container, SQLite for rows and media, real mail, AI off. Values in angle brackets are yours to generate.

```sh
NODE_ENV=production
SERVER_PROFILE=embedded
DATABASE_URL=/data/gati.db
MEDIA_STORAGE=sqlite

APP_PUBLIC_URL=https://app.example.com
API_PUBLIC_URL=https://api.example.com
MEDIA_PUBLIC_BASE_URL=https://api.example.com
MEDIA_URL_SECRET=raw:<openssl rand -base64 48>
AUTH_ENCRYPTION_KEY=<openssl rand -base64 32>

SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=no-reply@example.com
SMTP_PASS=<app password>
EMAIL_FROM=Gati <no-reply@example.com>

## AI off until you have a provider.
# AI_ENABLE_PACKAGE=1
# AI_BASE_URL=https://provider.example/v1
# AI_APPROVED_ORIGIN=https://provider.example
# AI_CREDENTIAL_KEY=<openssl rand -base64 32>
# AI_TRUSTED_EGRESS=1
```

The app and API live on separate origins because the client is built against the API origin. Both need TLS, and `API_PUBLIC_URL` must match `MEDIA_PUBLIC_BASE_URL` or signed media URLs point where the browser cannot reach. See [Deployment](/docs/self-hosting/deployment/).
