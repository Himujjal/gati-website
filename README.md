# Gati — marketing site

Static multi-page marketing site for [usegati.com](https://usegati.com) — **Gati**, a **Ghost & Steel** product.

No build step, no framework, no external requests — served directly by Caddy's `file_server`.

## Routes

- `/` — Suite overview, interactive Live Suite Stage, architecture diagram, and Jan 1 release countdown
- `/products/` — Portfolio overview & shared suite contracts
- `/products/chat/` — Chat & Native Calls
- `/products/tasks/` — Projects & Tasks (Board + 5-level Tree List)
- `/products/files/` — Files, Spaces, and Docs/Sheets/Slides container contract
- `/products/calendar/` — Calendar
- `/products/email/` — Email
- `/products/crm/` — CRM
- `/products/agent/` — Ask Gati AI (BYOK)
- `/pricing/` — Pricing: Duo, Team, Unlimited, Lifetime
- `/about/` — About Gati & Ghost & Steel

## Deploy

Deploy the website directly from your computer to `gati-01`, verify `https://usegati.com`, and back up changes to `origin/main` via git:

```sh
./deploy.sh --dry-run            # preview rsync and git backup
./deploy.sh                      # deploy live, verify HTTP 200, commit & push to main
./deploy.sh -m "Update copy"     # deploy with a custom git backup commit message
./deploy.sh --no-push            # deploy live without committing/pushing to git
```

Hostnames: `usegati.com` (this site), `app.usegati.com` (the product), `api.usegati.com` (API).
Repository: [ghost-n-steel/gati-app](https://github.com/ghost-n-steel/gati-app) (releasing January 1, 2027).
