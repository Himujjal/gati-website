# usegati.com — Production & SEO Readiness Report

**Site:** https://usegati.com (static marketing site for Gati, a Ghost & Steel product)
**Date:** 2026-12-13 · **Environment:** production (`gati-01`, Caddy 2 in Docker, files served from `~/gati-deploy/website`)
**Status:** all planned P0–P2 technical items shipped and verified live. One item remains outside engineering control (Search Console verification) and one content item needs product input (see §8).

---

## 1. Summary

Two classes of defect were found and fixed:

1. **AI/LLM discoverability was broken.** `/robots.txt` and `/sitemap.xml` did not exist, and Caddy answered every missing path with the homepage HTML and HTTP 200. Crawlers that began at `robots.txt` — including OpenAI's `OAI-SearchBot` — received an HTML page instead of a crawler policy, found no pointer to the manifests, and left. None of the 1200+ `llms.txt` manifests were reachable through the conventional discovery path.
2. **Search-engine basics were missing.** Zero structured data on all 11 pages, no social preview cards on 10 of 11, a 4-character homepage title, and every unknown URL returning a soft 404.

Both are now fixed and measured. Post-fix, manifest reads are attributable and the report distinguishes real manifest fetches from the fallback responses that previously inflated them.

---

## 2. What was broken (evidence)

Measured over the Caddy access log, 2026-12-07 08:44 → 2026-12-13 06:18 UTC (4,586 requests, 696 unique IPs):

| Symptom | Evidence |
|---|---|
| Crawler policy unreachable | `/robots.txt` → `200 text/html` (146 KB homepage). `OAI-SearchBot` made 10 requests, all `/robots.txt`, and never fetched a manifest. |
| Manifests never discovered | `llms.txt` went live 2026-12-12 14:39 UTC. Before the fix, only Meta and a scraper farm read it. |
| Mangled manifest URLs | 8 requests to `/pricing/llms.txt](https://usegati.com/pricing/llms.txt` — agents extracting link text verbatim from the manifest. |
| Soft 404s at scale | 322 responses were a document path answered with the homepage HTML (`/robots.txt` 89, `/sitemap.xml` 10, `/ads.txt` 9, `.well-known/security.txt` 6, ~200 scanner probes). |
| Duplicate/AI-misread metadata | 0 of 11 pages carried JSON-LD; `og:image` on 1 of 11 and it was a 320×191 logo. |

---

## 3. Changes shipped

### 3.1 Server — Caddy (`~/gati-deploy/Caddyfile` on gati-01)

| Change | Effect |
|---|---|
| `@hasExt` handler | Any path with a file extension is served by name only. A miss is a real 404. Documents can never receive the homepage HTML. |
| Removed `/index.html` from the extensionless fallback | Unknown page paths now 404 instead of returning the homepage with a 200 (soft 404). `/about` and `/pricing` still resolve to their directory index. |
| `handle_errors` → `/404.html` | Styled 404 page served with a genuine HTTP 404 status. |
| Security headers | `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (geolocation/camera/microphone disabled). |
| Cache policy | HTML `no-cache`; assets `public, max-age=3600, must-revalidate` (assets carry no content hash, so a long immutable TTL would serve stale CSS after a deploy); `.txt`/`.xml` documents `public, max-age=600`. |

CSP was deliberately **not** shipped: the pages use an inline theme-bootstrap script and one external badge image, so a policy requires its own tested rollout. A broken CSP is a worse failure than a missing one.

### 3.2 New files

| File | Purpose |
|---|---|
| `robots.txt` | Crawler policy. Allow-all, `Sitemap:` declared, explicit allow groups for ~20 AI/answer-engine user agents, and a comment directing agents to `/llms.txt`. |
| `sitemap.xml` | All 11 canonical URLs. Hand-maintained; `lastmod` omitted rather than fabricated. |
| `404.html` | Terse styled 404, `noindex, follow`, no canonical, five links. |
| `og/*.png` (×11) | Per-page 1200×630 social cards, 26–34 KB each, 352 KB total. Rendered from the site's own tokens and brand mark; one line of copy per card. |

### 3.3 Metadata and structured data (all 11 pages, `<head>` only)

- **Titles ≤60 chars, descriptions ≤155 chars.** Homepage title went from `Gati` (4 chars) to `Gati — One work suite instead of six`; description from 31 chars to 133, naming every module and the release date. Six over-length titles trimmed (files was 90 chars). `/products/` description trimmed from 176 to 134.
- **Full Open Graph + Twitter card set per page**, one set each: `og:type`, `og:site_name`, `og:locale`, `og:title`, `og:description`, `og:url`, `og:image` (1200×630 + dimensions + alt), `twitter:card: summary_large_image`, `twitter:title`, `twitter:description`, `twitter:image`. `og:url` equals the canonical; `og:image` equals `twitter:image`.
- **One minified single-line JSON-LD `@graph` per page** with shared, byte-identical `@id`s:

| Page | Entities |
|---|---|
| `/` | Organization, WebSite, SoftwareApplication, FAQPage (6 Q&As) |
| `/about/` | Organization, WebSite, FAQPage (3 Q&As) |
| `/pricing/` | Organization, WebSite, SoftwareApplication + `offers` (6 Offers), BreadcrumbList |
| `/products/` | Organization, WebSite, BreadcrumbList |
| 7 module pages | Organization, WebSite, SoftwareApplication, BreadcrumbList |

`FAQPage` was **not** added to `/pricing/` or `/products/crm/`: neither page contains FAQ markup, and schema that does not match visible content is a policy violation. All 9 published Q&As were diffed against the rendered page text and match verbatim.

### 3.4 Docs and tooling

- `AGENTS.md`: added the manifest/metadata conventions, the robots/sitemap invariant, the soft-404 rule, and a warning that `~/gati-deploy/Caddyfile` is a **single-file bind mount** — `sed -i` / `mv` replaces the inode and leaves the container reading stale config (this happened during the work and was fixed).
- `stats.ts`: soft-404 detection, discovery-path counters (`manifest first` / `manifest → pages` / `pages only`), and a soft-404 report block. Fixtures and `stats-fixtures/check.ts` extended (31 assertions).

---

## 4. Live verification (commands run against production)

```
/robots.txt            200  text/plain       /nonexistent-page      404  (404.html body)
/sitemap.xml           200  text/xml          /nonexistent-page/     404
/llms.txt              200  text/plain        /about/typo            404
/products/crm/llms.txt 200  text/plain        /products/foo/         404
/og/home.png … agent   200  image/png ×11     /about, /pricing       200 (directory index)
```

- HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy` present on every response; `Cache-Control` present on HTML, assets and documents.
- JSON-LD parses on all 11 live pages; `@graph` non-empty; every block single-line.
- `www.usegati.com` → 301 to apex; HTTP/2 and HTTP/3 (`alt-svc h3`) active.
- Sitemap URLs: 11/11 return 200.

---

## 5. AI-agent surface (what is active now)

- `robots.txt` allows all crawlers and explicitly allows 20+ AI user agents; it is the discovery entry point most crawlers check first.
- `llms.txt` (root) plus 10 per-section manifests, all `text/plain`. Root manifest indexes every page and every per-page manifest.
- Manifests are advertised twice in HTML: an AI-agent comment on line 2 and `<link rel="alternate" type="text/plain" href="/llms.txt">` in `<head>`.
- `stats.ts` now separates **real manifest reads** from fallback responses, and reports how agents arrived: `manifest first`, `manifest → pages`, `pages only`.

Baseline before the fix (6-day window): 35 real manifest reads, 25 agent page reads, 11 agents that opened the manifest before any HTML. Expect these to change now that `robots.txt` is a real file — the first `OAI-SearchBot` pass after the fix is the signal to watch.

---

## 6. Performance / hygiene

- Compression active (`gzip`, `zstd`): homepage 146 KB → ~21 KB on the wire.
- No render-blocking third-party resources; `script.js` and `hero-mesh.js` load with `defer`.
- All `<img>` carry `alt`, `width`, `height` — no layout shift from images.
- One `<h1>` per page, `lang="en"`, canonical on all 11 pages.
- Single external request site-wide: the NewlyStartup footer badge.

---

## 7. Rollback

- Caddy: `~/gati-deploy/Caddyfile.bak-20261213T063114Z` (pre-change). Restore in place with `cp` (**not** `mv` — single-file bind mount), then `docker exec gati-caddy-1 caddy reload --config /etc/caddy/Caddyfile`.
- Site files: `git revert` the deploy commits and re-run `./deploy.sh`. The site is a plain file sync — no build, no migrations.

---

## 8. Open items

| # | Item | Owner | Notes |
|---|---|---|---|
| 1 | **Search Console + Bing Webmaster verification**, submit `sitemap.xml`, request indexing of the 11 URLs | Human | `site:usegati.com` currently returns nothing, so the site appears unindexed. Needs a Google/Bing account — cannot be done from the server. Offer a DNS TXT or HTML-file token and I will wire it in. |
| 2 | **Content surface.** 11 pages is the ranking ceiling. Docs, changelog, comparison pages and a glossary are the growth levers. | Product | Not generated: writing docs for an unreleased product, or comparison pages without verified competitor facts, would be fabrication. Source material should come from the `gati-app` repo docs and real releases. |
| 3 | Content-hashed asset filenames | Eng | Would allow `immutable, max-age=31536000` instead of a 1-hour TTL. Needs a rewrite step in `deploy.sh`. |
| 4 | CSP | Eng | Needs a tested rollout given the inline bootstrap script and the external badge image. |
| 5 | `sitemap.xml` `lastmod` | Eng | Could be derived from git commit dates at deploy time; omitted for now rather than publishing invented dates. |

---

## 9. Risk notes

- **Name collision:** other companies own `getgati.com`, `thegati.com` and `gati.com` (a listed logistics firm). Brand queries will compete; `usegati.com` is the differentiator in titles and schema (`Organization.name` = "Gati", `url` = the apex).
- **Health-check semantics changed:** unknown paths now return 404 instead of 200. Any external uptime monitor or link checker pointed at a non-existent path will start reporting a failure — correctly.
