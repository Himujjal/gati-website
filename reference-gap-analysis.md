# Gati website — documentation & release-surface gap analysis

Internal report. Compares usegati.com against the documentation and release-communication
surfaces of Linear, ClickUp, Notion and Asana (verified 2026-12-14), and lists what to build.
Only `dist/` is published, so this file never reaches the host.

---

## 1. Baseline — what we ship today

| Surface | Count | Notes |
|---|---|---|
| Marketing pages | 11 | `/`, `/products/`, 7 module pages, `/pricing/`, `/about/`, `/privacy/`, 404 |
| Docs pages | 25 | 5 sections: Overview, Getting started, Guide, MCP, Self-hosting; ~28.7k words |
| Docs reader | — | sidebar filter (substring over nav labels), on-page TOC, prev/next, status badge |
| Machine surfaces | 17 manifests | root `llms.txt`, 5 under `/docs/` (section + 4 sub-sections), 4 top-level page manifests, 7 module manifests, `docs/llms-full.txt`, per-page `.md` twins |
| Generated | — | `sitemap.xml` (marketing routes + docs collection), OG cards per page, JSON-LD |
| Feeds | 0 | no RSS/Atom/JSON feed anywhere on the site |
| Changelog | 0 | absent |
| Glossary | 0 | source exists at `gati-app/GLOSSARY.md` |
| Public API reference | 0 | MCP is fully documented; the REST API at `api.usegati.com` is not |
| Trust pages | 1 | `/privacy/` only; Terms is off-site at `app.usegati.com/terms` |

`production-report.md` §8 already lists docs / changelog / comparison / glossary as the open
content gap, and `seo-keyword-guide.md` already ranks `/alternatives/` and `/offline-first/` as
its #1 and #3 targets. This report turns both into a concrete build list.

---

## 2. Where we already beat the reference set — do not regress

These are stronger than or equal to Linear/ClickUp/Notion/Asana and should stay:

- **Per-page `.md` twins + one-file corpus** (`/docs/<path>.md`, `/docs/llms-full.txt`). Linear
  has `.md` mirrors; ClickUp, Notion and Asana do not. Our per-section manifests are extra.
- **MCP docs depth.** 27 tools with parameters, bounds, defaults and example calls, plus scopes,
  write policy and an audit/token model. Asana is the only peer at this level; ClickUp's MCP
  coverage is a handful of guide pages.
- **Self-hosting docs.** None of the four has any — they are SaaS-only. Ours covers Docker/bare
  Bun, backups, upgrades with rollback, and a complete env-var table.
- **Honest status badges** (`stable` / `in-development` / `planned`) with "not yet in the public
  app" blockquotes on Calendar, Email and CRM. No peer does this; keep it.
- **Offline/sync documentation** as a first-class page. Unique in the set.

The gap is therefore not documentation quality. It is **surface coverage** — the pages that
answer "is this alive?", "can I trust it?", "what is this vs. what I use now?", and "what do I
type to do X?".

---

## 3. Missing surfaces, ranked

Peer counts are from the verified census. "Gati shape" is the smallest version that fits this
site's conventions (static Astro, no client framework, one Markdown file = one page, llms.txt in
sync).

### P0 — table stakes (4/4 peers have them)

**1. Changelog / release notes — the single biggest hole.**
Linear: 257 dated permalinks at `/changelog/YYYY-MM-DD-slug` + RSS and JSON feeds.
Notion: 155 at `/releases/YYYY-MM-DD` + Atom. ClickUp: Canny-hosted, dated entries + RSS.
Gati: nothing.

Why it matters more for us than for them: we launch 2027-01-01 with a public repo and zero search
authority. A changelog is the only page that proves the project is moving, and it is the one
content type that can be written from real commits in `gati-app` — so it clears the "would be
fabrication" objection in `production-report.md` §8.

Gati shape:
- `/changelog/` index, newest first; entry routes `/changelog/YYYY-MM-DD-slug/`.
- Entry = one named change + a screenshot + 1–2 paragraphs, then two tagged lists:
  **Improvements** and **Fixes**, tagged by area (`Chat`, `Tasks`, `Files`, `MCP`, `Self-hosting`,
  `Web`, `iOS`). This is Linear's format and it is the reason their changelog is skimmable.
- Every entry deep-links to the docs page it changes. No dead ends.
- `/changelog/feed.xml` (RSS) declared with `<link rel="alternate">` in `<head>`.
- Follow the existing machine-surface rules: `.md` twin per entry, root `llms.txt` section,
  `/changelog/llms.txt` page manifest, sitemap inclusion, OG card.
- Seed it with 3–5 real pre-release entries from `gati-app` history before launch day.

**2. Docs search that searches content, not nav labels.**
All four peers have full-text docs search. Ours filters sidebar labels via `docs.js`
substring match — a reader who searches "recycle bin" finds nothing unless the page title says it.

Gati shape: Pagefind at build time (`bun run build` → `pagefind --site dist`), no client
framework and no external request, which is exactly our constraint. Add a `/docs/search/` route
or an overlay reusing `[data-dropdown]`. Keep the existing sidebar filter; it is still the faster
control for someone who knows the page name.

**3. Status page.**
4/4 peers run one (Statuspage); Linear's is unlinked from the footer, which is a self-inflicted
weakness worth not copying.

Gati shape: a hosted status page on its own subdomain, linked from the footer. The footer
currently has a "Status" heading whose content is the sentence "Core suite in active
development. Source is public now." — that is a launch-status note, not uptime. Either rename it
or keep it and add the uptime link beside it.

**4. Trust / security page.**
Peers ship `/security` (+ DPA, subprocessors, enterprise). We ship `/privacy/` only, and Terms
points off-domain to `app.usegati.com/terms`.

Gati shape: one `/security/` page stating auth (password + TOTP), encryption keys
(`AUTH_ENCRYPTION_KEY`, `AI_CREDENTIAL_KEY`, `MEDIA_URL_SECRET`), the permission model, the
30-day bin, MCP token/audit behaviour, BYOK key handling, what we store, and — the differentiator
— "self-host it and none of this is our problem". Every claim already exists in the docs; this
page is assembly, not new writing. Then link Terms locally or mirror it.

### P1 — high value, already justified in this repo

**5. `/alternatives/` and `/offline-first/`.**
ClickUp: 18 compare pages. Asana: 149. Notion: 2. Linear: deliberately zero, and instead ships
`/switch` + `/switch/migration-guide` + **`/switch/pilot-guide` + `/switch/pitch-guide`** —
enablement for an internal champion, not a "vs" page.

Our own `seo-keyword-guide.md` puts `self-hosted notion alternative` and
`open source google workspace alternative` at #1 and `/offline-first/` at #3, and
`production-report.md` blocked them on "unverified competitor facts". That blocker is now
removable: peer facts are verified and citable.

Gati shape: **copy Linear's `/switch/` framing, not ClickUp's `/compare/` volume.** One
`/alternatives/` page with a table (Gati vs. buying six tools vs. self-hosting), one
`/offline-first/` definition page, and optionally `/switch/` with migration + pilot guidance.
Three to five URLs, not 149. Skip "Gati vs Notion" — the seo guide calls it a doorway risk.

**6. Glossary.**
`gati-app/GLOSSARY.md` already defines the hard nouns precisely (inherited permissions, named
grant, local permission override, owner access, publication, files reference). The seo guide
names a glossary as a growth lever. Zero of it is published.

Gati shape: `/docs/glossary/` (or `/glossary/`), alphabetised from the upstream file, every term
linking to the docs page that uses it. Terms are the highest-value long-tail we own because they
are our vocabulary, not a competitor's.

**7. Migration / import docs.**
Linear: `/switch/*` + importer CLI + `/docs/import-issues`. ClickUp: `/import` + a gated
playbook. Ours: CSV import described inside the planned CRM page; nothing else.

Gati shape: `/docs/importing/` covering what actually exists (CSV into CRM) and, honestly
labelled `planned`, the intent for Slack/Notion/Drive/HubSpot imports. The suite's whole pitch is
replacing six subscriptions, so "how do I get my data in" is a conversion question, not a docs
nice-to-have.

**8. Public roadmap.**
Only ClickUp has a real one (Planned / Building Now / Completed). Notion and Linear do not, and
are not penalised. We already publish module sequencing in prose on `/products/` and as
`planned` badges in docs — a roadmap page is that content formalised.

Gati shape: `/roadmap/` driven by the same `status` values the docs already use. Low effort,
high credibility pre-launch. Keep it honest: it is a sequencing statement, not a commitment.

**9. `/self-hosted/` marketing page.**
Our strongest differentiator has no marketing surface — self-hosting lives only in `/docs/` and
one footer link. None of the four peers can compete here at all. This is not a peer gap; it is a
gap against our own positioning, and it pairs naturally with `/offline-first/`.

### P2 — later

| Surface | Peer signal | Gati call |
|---|---|---|
| Integrations directory | Linear 417, Asana 2,026, ClickUp 52 | Ship a small `/integrations/` once the Google/Microsoft calendar+mail syncs exist, plus an MCP-clients page. Not 400 pages. |
| Templates library | ClickUp 4,920, Asana 793 | Skip until launch traction. It is an SEO engine for horizontal tools; we are not one yet. |
| Customer stories | Linear 45, ClickUp 135, Notion 99, Asana 558 | No customers yet. Substitute 2–3 design-partner notes when they exist; never invent logos. |
| Community / feedback | ClickUp Canny, Asana Discourse | The forge already is our feedback channel. Link Gitea issues from the footer instead of standing up a board. |
| Academy / certification | Asana, ClickUp only | Skip. No partner motion. |
| Solutions by team/role | ClickUp 37, Asana 34 | 4–6 pages later (engineering, design, sales, ops, agencies, startups), not 37. |
| In-app "What's new" | All four (~unverified) | After the changelog exists, feed it. |

---

## 4. Missing documentation content inside the existing corpus

The 25 pages cover the modules but leave four whole jobs undocumented:

| Job | Missing page | Evidence it is a real gap |
|---|---|---|
| **Administer** | SSO/SAML/SCIM, audit log (beyond MCP), member deprovisioning, quota and storage limits | Only TOTP and encryption keys appear, in the env-var table. Peers document SAML/SCIM/audit as admin docs. |
| **Use it on a phone** | iOS/Android guide: install, push notifications, offline behaviour, limitations | Mobile appears only as `bun run ios` in the developer setup and `FCM_*`/`APNS_*` env vars. The product ships on iOS and Android. |
| **Get data out** | Export: workspace export, per-module export, account deletion, data portability | Self-hosting has a backup page; the hosted product has nothing. This is a trust question for an offline-first, BYOK product. |
| **Recover** | Troubleshooting / FAQ: sync conflicts in practice, failed uploads, sign-in problems | `run-locally.md` has a "first-run problems" section for developers only. |

Plus two reference pages that cost very little and are expected:

- **Keyboard shortcuts** — Linear has one; a desktop Kanban/tree/canvas app needs one.
- **Limits and quotas** — storage per plan, upload caps (2 GiB appears in the product page, not
  in docs as a reference table), AI action counts, MCP request/attachment limits.

---

## 5. The one structural change worth making

Linear's strongest pattern is that its docs are grouped by **workflow stage**
(*Getting started → Intake → Planning → Issues and cycles → Reviews → Agents and automation →
Insights and outcomes → Working in Linear → Integrations → Workspace management → Importers*),
not by feature noun. A reader finds the page without knowing what we call the feature.

Our sections are Overview / Getting started / Guide (by module) / MCP / Self-hosting. The module
reference is right to keep — for a seven-module suite, "where is the Calendar page" must have an
obvious answer. The missing axis is **task orientation**. Add, do not restructure:

- **Workflows** — "Run a project week", "Share a file with a client", "Catch up after time off",
  "Turn a thread into a task", "Post a doc publicly".
- **Administer** — the four jobs in §4.
- **Reference** — glossary, shortcuts, limits, API, env vars.

That is Linear's lesson applied without breaking a single existing URL, and it absorbs the
content gaps above into a nav that already has a place for them.

---

## 6. Cheap chrome fixes on the docs reader

Small, high-signal, all inside `DocsLayout.astro` / `docs.js`:

1. **Render `updated`.** It is in the frontmatter schema and set on several pages, but
   `DocsLayout` never displays it. Peers show a date; undated docs read as stale.
2. **"Edit this page" → the forge.** `gati-app` is public. An OSS project should let a reader fix
   the paragraph they just found wrong. No peer can offer this.
3. **Feed-visible changelog link in the docs sidebar**, so release notes are reachable from every
   docs page rather than only from the footer.
4. **Breadcrumbs** — depth is three levels (`/docs/mcp/tools/`), which is where a sidebar alone
   starts losing people.
5. **"Was this page helpful?"** — one line into a form or an issue link; the only feedback signal
   we currently have is none.

---

## 7. Build order

| # | Work | Effort | Unblocks |
|---|---|---|---|
| 1 | Chrome fixes (§6): updated, edit link, breadcrumbs | hours | — |
| 2 | Glossary from `gati-app/GLOSSARY.md` | ½ day | Reference section |
| 3 | Pagefind docs search | ½–1 day | — |
| 4 | Changelog skeleton + RSS + 3 real entries | 1 day | Launch narrative, llms.txt, sitemap |
| 5 | Status page + footer link | hours (+ external account) | Trust |
| 6 | `/security/` trust page | 1 day | Sales conversations, ENTERPRISE questions |
| 7 | `/alternatives/` + `/offline-first/` | 2 days | The two keywords our own SEO guide ranks highest |
| 8 | Doc jobs from §4: administer, mobile, export, troubleshooting | 2–3 days | — |
| 9 | `/roadmap/` + `/self-hosted/` | 1 day | Differentiator marketing |
| 10 | REST API reference from OpenAPI (if the API documents one) | 2–3 days | Developer adoption |

Every item must land with the repo's existing conventions: root `llms.txt` line, per-section or
per-page manifest where applicable, sitemap route, OG card, trailing-slash paths, and
`python3 scripts/check-links.py` green.

---

## 8. Deliberately not doing

- **"Gati vs Notion"-style pages at ClickUp/Asana volume.** The seo guide calls them doorway
  risk at our authority; Linear sells the same intent with `/switch/` and no "vs" pages at all.
- **Canny board, academy, certification.** Wrong stage, wrong motion.
- **Templates at 4,920 URLs.** We cannot make that honest before launch.
- **Public roadmap voting.** A roadmap yes; a voting board implies we will ship what wins votes.
