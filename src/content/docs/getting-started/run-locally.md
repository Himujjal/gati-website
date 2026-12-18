---
title: "Run Gati locally"
description: "Run Gati locally with bun run setup and bun dev: prerequisites, ports, SQLite storage, and the first-run problems worth knowing."
section: "Getting started"
order: 20
status: stable
icon: "terminal"
updated: 2026-12-14
---

Gati runs from one repository on your machine: an Elysia API, an Expo client that serves the web app and builds the native apps, and no Docker requirement. This page covers the path from a clean checkout to a signed-in app on `http://localhost:8081`.

## What you need

| Requirement | Notes |
| --- | --- |
| Bun | The bootstrapper installs it if it is missing. Every repo script runs under Bun. |
| Node.js 20 or newer | Checked by `bun run doctor`; Metro and Expo still use it. |
| Git | The checkout, plus a `.githooks` pre-push guard the bootstrap configures. |
| macOS with Xcode | Only for `bun run ios`: Xcode from the App Store, licence accepted, simulator runtime downloaded. |
| JDK 17 and the Android SDK | Only for `bun run android`. Setup installs both on macOS and accepts the SDK licences. |
| Docker | Optional. Only the MinIO storage lane needs it. |

On Windows, use native PowerShell rather than WSL2 so `adb` and the emulator reach devices, and enable Developer Mode for symlinks. On Linux, add your user to the `kvm` group if the emulator cannot start.

## Setup

One command per platform, from the repository root:

```sh
## macOS / Linux
./scripts/bootstrap.sh
```

```powershell
# Windows (PowerShell)
.\scripts\bootstrap.ps1
```

The bootstrapper installs Bun if needed, then runs `scripts/setup.ts`, which installs dependencies, creates `.env`, and checks or installs each target's toolchain. With Bun present you can call the script directly:

```sh
bun run setup            # install dependencies, create .env, check toolchains
bun run setup --web      # Web + API only — the fastest path, no mobile SDKs
bun run setup --all      # Web + API, Android, and iOS
bun run doctor           # check only; modifies nothing
```

`bun run doctor` is the same script in check mode. It prints four groups — Core, Web & API, Android, iOS — marking each check `[OK]`, `[WARN]`, `[FAIL]`, or `[SKIP]` with a `Fix:` line where one applies. Clear every `[FAIL]`; `[WARN]` is usually optional tooling.

## Start the app

```sh
bun dev
```

That one command runs the first-run bootstrap — `bun install` if `node_modules` is absent, a minimal `.env` if there is none, the Git hooks path — then starts three processes in parallel: the storage lane, the API server under `--watch`, and the Expo web app.

| Where | Default | Set by |
| --- | --- | --- |
| Web app | `http://localhost:8081` | `APP_PORT` |
| API | `http://127.0.0.1:4000` | `SERVER_PORT`, or `PORT` as an explicit override |
| API base URL in the web bundle | `http://localhost:<server port>` | `EXPO_PUBLIC_BASE_URL` |
| SQLite database | `./dist/mainsqlite.sqlite` | `DATABASE_URL` (default `./dist`) |

`PORT` beats `SERVER_PORT`, which beats 4000. The web launcher resolves ports with the same function as the server entry (`src/app/dev-ports.ts`), so moving the API is one `.env` line — the bundle follows.

Native clients are separate commands, because Gati needs development builds:

```sh
bun run ios       # macOS only; builds and launches the iOS dev client
bun run android   # builds and launches the Android dev client, with adb reverse
```

`bun run android` forwards both ports over `adb reverse`, so the app inside an emulator or on a USB device reaches your API at `localhost:4000` with no extra setup.

## Storage: SQLite by default, S3 if you want it

The generated `.env` sets `MEDIA_STORAGE=sqlite`, so database and media both work out of the box. Embedded storage is one durable SQLite file holding domain rows, analytics tables, and object-store bytes, with WAL and SHM sidecars while the process runs. There is no second database to create.

`MEDIA_STORAGE` has three behaviours: unset auto-detects (S3 when `S3_ENDPOINT` or `S3_URL` is set, SQLite otherwise), `sqlite` forces the local store even when S3 is configured, and `s3` requires S3 and fails at boot without an endpoint. The SQLite store is one file beside the database, so it is single-instance: a URL minted by one process cannot read another's file. More than one server means an S3 bucket or a shared volume.

For local MinIO, remove `MEDIA_STORAGE=sqlite` from `.env`, uncomment the `S3_*` block, and start Docker. The storage lane (`bun run dev:storage`) keeps a container and a named volume and leaves them running between sessions, so restarts are fast; on SQLite it does nothing.

## AI is off until you configure it

AI features ship behind a flag. `AI_ENABLE_PACKAGE=1` turns the package on, and it additionally needs `AI_CREDENTIAL_KEY` — the canonical base64 encoding of 32 random bytes, which encrypts saved model credentials:

```sh
openssl rand -base64 32
```

With the flag off, the AI screen opens but model configuration and sending are disabled. For local work, `AI_DEV_LMSTUDIO=1` with `AI_BASE_URL` unset pins the provider to LM Studio on `http://127.0.0.1:1234/v1`; production refuses that shortcut. Add a model in the app's model settings with the exact ID the provider reports — nothing is seeded.

## Common first-run problems

**The app will not run in Expo Go.** Gati depends on native modules (`op-sqlite`, `react-native-mmkv`, `@westack/flux-transfer`), so the native commands build a development client. Expo Go cannot load it.

**The web app cannot open its local database.** The mirror needs OPFS, and OPFS needs a cross-origin-isolated document. `bun dev` injects `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` on every dev response for that reason. Serving a build yourself means sending both headers; without them the app fails rather than using non-persistent memory.

**The server refuses to boot with a `SERVER_PROFILE` error.** Profile selection is explicit and has no default. Use `bun run server` (or `bun run dev:server`) rather than invoking the entry file directly; both set `SERVER_PROFILE=embedded`.

**A probe against port 8081 returns HTML for every path.** The Expo web bundle answers every route with HTTP 200 and HTML, including API-shaped paths, so a `200` there proves nothing. Probe the API on 4000 instead — `GET /` answers `{"name":"gati-server"}`.

**`.env` changes have no effect, or you want a clean slate.** An existing `.env` is never overwritten; delete it to regenerate one. `bun run dev:reset` removes the local database and the MinIO container and volume, and `bun run dev:fresh` does that and then starts `bun dev`.

**Email verification accepts any code.** With no SMTP or Resend configuration, local development accepts any verification code, and development verification emails are not logged. Set `AUTH_DEV_ACCEPT_ANY_VERIFICATION=0` to test strict codes locally.

## Next steps

With the app running, the next step is an account and a workspace: [Your first workspace](/docs/getting-started/first-workspace/). `SETUP.md` in the repository carries the OS-specific notes this page summarises.
