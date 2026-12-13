# Gati website — agent guide

## What this is

The static marketing site for [usegati.com](https://usegati.com) — **Gati**, a
**Ghost & Steel** product: an open-source, offline-first work suite (Chat,
Tasks, Files, Calendar, Email, CRM, one BYOK AI agent) releasing **January 1,
2027** ([ghost-n-steel/gati-app](https://github.com/ghost-n-steel/gati-app)).

This repo is only the marketing site. The product itself (`app.usegati.com`,
`api.usegati.com`) lives in the gati-app repo and is not deployed from here.

## Hosting

- **Host:** `gati-01` (SSH alias). Caddy `file_server` bind-mounts
  `~/gati-deploy/website` at `/srv/website` — synced files go live immediately,
  no CI and no container rebuild.
- **Hosts:** `usegati.com` (this site), `app.usegati.com` (product),
  `api.usegati.com` (API).

## Codebase

No build step, no framework, no `package.json`, no dependencies in the shipped
pages. Plain HTML/CSS/JS served as-is.

```
index.html            Home: suite overview, Live Suite Stage, architecture, countdown
about/index.html      About Gati & Ghost & Steel
pricing/index.html    Pricing — Duo, Team, Unlimited, Lifetime
products/index.html   Portfolio overview & shared suite contracts
products/chat/index.html      Chat & Native Calls
products/tasks/index.html     Projects & Tasks (Board + 5-level Tree List)
products/files/index.html     Files, Spaces, Docs/Sheets/Slides contract
products/calendar/index.html  Calendar
products/email/index.html     Email
products/crm/index.html       CRM
products/agent/index.html     Ask Gati AI (BYOK)
privacy/index.html            Privacy & cookies — the gati_attr cookie, local storage, no trackers
404.html              Styled 404, served by Caddy handle_errors with a real 404 status (noindex)
og/*.png              Per-page 1200×630 Open Graph cards (home, about, pricing, 7 modules)
styles.css            Single shared stylesheet for every page (design tokens on :root)
script.js             Single shared script, loaded with defer (see hooks below)
hero-mesh.js          Homepage hero mesh animation, loaded with defer (home only)
favicon.ico           Site icon (16/32/48px, copied from ../assets)
favicon-32x32.png     Site icon, PNG 32px (copied from ../assets)
gati-mark-light.png   Brand mark (light theme)  ┐ toggled by [data-theme]
gati-mark-dark.png    Brand mark (dark theme)   ┘ (.mark--light / .mark--dark)
llms.txt              Root AI-agent manifest: Markdown index of every page
<dir>/llms.txt        Per-page manifests for about, pricing, products, products/*
robots.txt            Crawler policy — allow all, point AI agents at llms.txt, declare the sitemap
sitemap.xml           Canonical URLs for search crawlers (hand-maintained, no lastmod)
deploy.sh             Dev-only: deploy to gati-01 + git backup (not published)
indexnow.sh           Dev-only: push changed URLs to IndexNow during deploy (not published)
6a8591f5417ffa29546c19c920e4adc0.txt   IndexNow key file, served at /<key>.txt (published)
run.sh                Dev-only: local server with live reload (not published)
stats.ts              Dev-only: terminal traffic dashboard for usegati.com (not published)
stats-fixtures/       Dev-only: synthetic Caddy log + series for stats.ts tests (not published)
AGENTS.md             This file (not published)
production-report.md  Production + SEO readiness report for stakeholders (not published)
seo-keyword-guide.md  Keyword map, traps, 90-day plan, AI-search rules (not published)
SEO-REGISTRATION.md  Search-engine registration checklist + verification tokens (not published)
LAUNCH-RUNBOOK.md     Reusable launch process: accounts, DNS/mail, production, SEO (not published)
README.md             Human-facing summary (not published)
```

## AI-agent surfaces — read before editing

- **Every page has a hand-written Markdown manifest** (`llms.txt` at the root
  and one per section). They are read by real crawlers — Meta-ExternalAgent,
  ElevenLabs, OAI-SearchBot and assorted agents hit them daily — so keep the
  facts in them truthful and in sync with the HTML. Adding a page or section
  means adding its manifest and its line in the root `llms.txt` index.
- **Link text in a manifest must be a page name, never the URL.** A line like
  `- [https://usegati.com/pricing/llms.txt](https://usegati.com/pricing/llms.txt)`
  makes naive extractors request the bracket contents literally
  (`/pricing/llms.txt](https://usegati.com/pricing/llms.txt`). Use
  `- [Pricing](https://usegati.com/pricing/llms.txt)`.
- **`robots.txt` and `sitemap.xml` are published files, not dev files.** Both
  must stay out of the `deploy.sh` exclude list. `robots.txt` is the
  conventional place agents look first, so it is what points them at
  `llms.txt`; add new public pages to `sitemap.xml` by hand.
- **Document URLs must 404, never fall back to the homepage.** Caddy's
  `try_files` only falls back to `/index.html` for extensionless paths (see
  the `@hasExt` handle in `~/gati-deploy/Caddyfile` on gati-01). Before that
  rule existed, `/robots.txt` and `/sitemap.xml` returned the homepage HTML
  with HTTP 200 — a soft 404, which is why OAI-SearchBot never found the
  manifests. Do not reintroduce a blanket fallback.
- **Edit the remote `Caddyfile` in place — never with `sed -i`, `mv`, or an
  editor that writes a temp file and renames.** `~/gati-deploy/Caddyfile` is
  bind-mounted as a *single file* into the `gati-caddy-1` container, so the
  container holds the original inode; replacing the inode leaves Caddy serving
  the old config while the host file looks correct (symptoms: a persistent
  `Caddyfile input is not formatted` warning, or edits with no effect). Copy to
  a temp file, edit that, then `cp` it back (truncates the same inode) and
  `docker exec gati-caddy-1 caddy reload --config /etc/caddy/Caddyfile`. After
  any inode change, `docker restart gati-caddy-1` so the mount re-binds, and
  compare `sha256sum` on both sides to confirm.
- **`index.html` advertises the manifest twice:** the AI-agent HTML comment on
  line 2 and `<link rel="alternate" type="text/plain" href="/llms.txt">` in
  `<head>`. Keep both when editing the head.

## Page conventions — read before editing

- **Paths are absolute and root-relative** (`/styles.css`, `/script.js`,
  `/products/chat/`, …) and every section is a folder with an `index.html`
  served at a trailing-slash URL. The site must be served from the repo root;
  opening files via `file://` breaks asset and nav links.
- **No templating or includes.** The masthead (desktop nav dropdown + mobile
  drawer), footer, and head block are hand-duplicated in all 11 HTML pages.
  A nav/footer/head change means editing every page consistently.
- **Theme bootstrap stays first in `<head>`:** a tiny inline script adds
  class `js` and applies the saved `gati-theme` from `localStorage` before the
  stylesheet loads, so there is no flash of the wrong theme. `data-theme` on
  `<html>` + the toggle button (`[data-theme-toggle]`) in `script.js` drive
  light/dark; the light/dark brand marks swap with it.
- **`script.js` hooks (progressive enhancement, works without JS where
  sensible):** `[data-dropdown]`, `[data-burger]`/`[data-drawer]`, scroll
  progress + sticky masthead, `[data-reveal]` (IntersectionObserver, respects
  `prefers-reduced-motion`), `[data-tabs]` tab switchers with optional
  autoplay (`data-autoplay`), and `[data-countdown]` (`mini`/`full`) counting
  down to Jan 1, 2027 UTC (`Date.UTC(2027, 0, 1)` in `script.js`).
- **Keep it dependency-free:** no external requests, fonts, trackers, or
  frameworks in shipped pages (the footer's NewlyStartup badge is the one
  existing exception). Match the warm neutral monochrome tokens in
  `styles.css` rather than introducing new colors/fonts.

## Run locally

```sh
./run.sh              # http://127.0.0.1:3000, browser opens, live reload
PORT=4000 ./run.sh    # different port
```

`run.sh` is one `bunx live-server` command (see its header comment for why —
Bun has no folder-serving command, and `bun --hot` HMR only covers bundled
HTML imports, which fail on this site's absolute asset paths). live-server
injects a reload client: CSS changes hot-inject, HTML/JS changes reload the
page. The first run downloads live-server into Bun's cache (needs network
once); it adds nothing to this repo. Stop with Ctrl-C.

Fallback if `bunx live-server` is unavailable: any static server rooted at
this directory works, minus reload — e.g. `bunx serve .` (no live reload).

## Deploy

```sh
./deploy.sh --dry-run            # preview rsync and git backup
./deploy.sh                      # rsync to gati-01, verify HTTP 200, commit & push main
./deploy.sh -m "Update copy"     # custom backup commit message
./deploy.sh --no-push            # deploy without committing/pushing
```

`deploy.sh` rsyncs this directory to `gati-01:~/gati-deploy/website` (live
immediately via the Caddy bind mount), verifies `https://usegati.com` returns
200, then commits any changes and pushes to `origin/main` as a backup.
Overrides: `GATI_DEPLOY_HOST`, `REMOTE_DIR`, `SITE_URL`, `GIT_REMOTE`,
`GIT_BRANCH` (see `deploy.sh --help`).

Internal files are **excluded from rsync and must never be published**:
`.git*`, `README.md`, `AGENTS.md`, `deploy.sh`, `run.sh`, `stats.ts`,
`stats-fixtures/`, `*.log`, `*.bak`, `*.tmp`. If you add a new internal/dev
file, add it to the exclude list in `deploy.sh` too.

## Internal tool: stats

```sh
bun stats.ts           # traffic dashboard for usegati.com (SSH to gati-01)
bun stats.ts --help    # options: --days, --from/--to, --json, --host, …
bun stats.ts --log stats-fixtures/caddy-access.sample.jsonl \
             --stats stats-fixtures/gati-stats.sample.json   # offline, no SSH
bun stats-fixtures/check.ts   # offline assertions on the AI vs. human split
```

Queries the server's analytics store and Caddy access log over a single SSH
call and separates real browsers from bots/scanners, and from AI/LLM agents
(known AI user agents + `llms.txt` manifest fetches + visitors arriving from
AI answers). Zero dependencies. `--log` / `--stats` point at local files
instead of SSH, which is how the classifier is tested against
`stats-fixtures/`.
