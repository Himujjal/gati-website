# Launch runbook — domain, mail/inbox, site production & search registration

Reusable process for shipping a startup website, written from the usegati.com
launch (2026-12-13). For the next startup: copy this file, replace the values
in §0, then follow the sections in order. Deep-dive companions in this repo:
`production-report.md` (what was fixed on usegati.com) and
`SEO-REGISTRATION.md` (click-by-click console steps).

**Safety rules (apply everywhere):**
- Passwords and API keys live in a password manager — never in this repo, chat, or docs. Verification tokens are public by design and safe to paste.
- Every third-party account is owned by the company (not a personal account), with 2FA on and a recovery email you control.
- One person is the named owner of each inbox/console below. Unowned inboxes are where security alerts go to die.

---

## 0. This startup's values (fill in first)

| Item | usegati.com (2026-12-13) | Next startup |
| --- | --- | --- |
| Domain | `usegati.com` | |
| Registrar / DNS host | Registrar-servers (Namecheap) | |
| Server | `gati-01` (SSH alias), Docker + Caddy 2 | |
| Site repo | `ghost-n-steel/gati-website` (this repo) | |
| Product repo | `ghost-n-steel/gati-app` | |
| ACME / admin contact | `admin@usegati.com` | |
| Mail provider | Registrar forwarding (see §2) | |
| Primary owner (inboxes/consoles) | _name a person_ | |

## 1. Accounts & identity (do before anything else)

Create these under company control, each with a unique password + 2FA +
recovery email. Store credentials in the password manager under a
`<startup>/` vault folder.

1. **Registrar/DNS** account (owns the domain — the keys to everything).
2. **Google account** → Search Console, (optionally Workspace for mail).
3. **Microsoft account** → Bing Webmaster Tools.
4. **Yandex ID** → Yandex Webmaster. **Naver account** → Search Advisor.
   **Seznam account** → Seznam Webmaster. **Baidu account** → Baidu Ziyuan (optional, last).
5. **GitHub** org/account (code + repo README links back to the site).
6. **Server/hosting** SSH keys (one key per person, no shared passwords).

## 2. Domain, DNS & email/inboxes

### 2.1 DNS baseline

| Record | Purpose | usegati.com today |
| --- | --- | --- |
| `A` / `AAAA` apex + `www` | Website | Caddy host `gati-01` behind `www → apex` 301 |
| `MX` | Inbound mail routing | Registrar forwarding: `eforward1–5.registrar-servers.com` (prio 10/15/20) |
| `TXT` SPF | Who may send as you | `v=spf1 include:spf.efwd.registrar-servers.com ~all` |
| `TXT` DKIM (`selector._domainkey`) | Signed outbound mail | **Not set** (forwarding-only mail doesn't need it; required the moment you send real mail) |
| `TXT` DMARC (`_dmarc`) | Anti-spoofing policy + reports | **Not set — add this** (see 2.3) |
| `TXT` verification tokens | Search consoles | Pending console registration (§5) |

Check anytime with: `dig +short MX <domain>`, `dig +short TXT <domain>`,
`dig +short TXT _dmarc.<domain>`.

### 2.2 Choose a mail setup (pick one, in this order of effort)

- **MVP — registrar forwarding (current usegati.com setup).** Zero cost, no
  mailbox to maintain. In the registrar panel: Email Forwarding → add each
  alias below → forward to a real inbox you monitor daily. Limitation: you
  cannot *send* as `admin@…` from a real mailbox, and there's no DKIM — fine
  for `admin@`/`security@`, not fine for support/sales conversations.
- **Proper mailboxes — Google Workspace / Microsoft 365 / Zoho.** Create real
  users for `support@`/`sales@`, shared inboxes for teams. Then replace the
  MX records with the provider's, publish its DKIM TXT record (generated in
  the admin console), and tighten SPF to the provider's include.
- **Transactional sends** (signup receipts, password resets): use a dedicated
  sender subdomain (`mail.<domain>`) with its own SPF/DKIM via your ESP
  (Postmark/SES/Resend/etc.), never bulk-send from the root domain.

### 2.3 Inbox list to create on day one

`admin@` (infra/ACME), `security@` (vulnerability reports — publish it),
`support@`, `hello@` (general), `billing@`, `postmaster@`, `abuse@`.
Forwarding-only is acceptable for all of these at MVP **if** each forwards to
an inbox a named human actually reads. Record the forward target per alias in
the password manager notes — never leave an alias pointing at a dead mailbox.

### 2.4 Anti-spoofing (do once mail is real)

1. **SPF** — one TXT record listing every sender (provider include). Never two SPF records.
2. **DKIM** — enable in the mail provider, publish the CNAME/TXT selectors it gives you.
3. **DMARC** — publish `_dmarc TXT` starting at monitoring only:
   `v=DMARC1; p=none; rua=mailto:dmarc@<domain>; fo=1`
   Read the aggregate reports for 2–4 weeks, fix legit senders failing auth,
   then step up: `p=quarantine` → `p=reject`. (usegati.com currently has no
   DMARC record — first action item from this doc.)
4. **Test**: send to <https://www.mail-tester.com> and a Gmail address; check
   Authentication-Results shows `spf=pass dkim=pass dmarc=pass` and the mail
   lands in Inbox, not Spam.

### 2.5 Inbox operations

- `security@` and `postmaster@` get read **daily**; `support@` per your SLA.
- DMARC aggregate reports: glance weekly; a new failing sender = a config bug or spoofing.
- Never let a personal mailbox be the only destination for `admin@` (people leave).

## 3. Server & site production

The usegati.com pattern (details: `production-report.md`):

1. Static site, no build step if possible; deploy = rsync to the host + HTTP check (`deploy.sh`).
2. Caddy (or equivalent) in front: automatic HTTPS, gzip/zstd, JSON access log.
3. **Document URLs must 404, never fall back to the homepage** — blanket
   `try_files … /index.html` serves HTML for `/robots.txt` etc. and silently
   blocks indexing. Extension paths: serve-by-name or real 404.
4. Real styled `404.html` with a genuine 404 status + `noindex`.
5. Headers: HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`;
   HTML `no-cache`, hashed assets long TTL, unhashed assets short TTL.
6. Internal files (docs, scripts, fixtures) excluded from deploy — and verify
   with `curl` that they 404 live.
7. Backups: git remote for the site repo; server config (Caddyfile) backed up
   with a dated `.bak-` copy before every change.
8. **Single-file bind-mount warning:** if the server config is bind-mounted as
   one file into a container, edit it in place (`cp`, never `sed -i`/`mv`) or
   the container keeps reading the old inode while the host file looks correct.

## 4. On-page SEO baseline (before registration)

Per page: unique `<title>` ≤60 chars · meta description ≤155 · one H1 matching
the title · self-referencing canonical (trailing-slash form, 301 the slashless
one) · JSON-LD that matches visible content · OG/Twitter card (1200×630) ·
image `alt`+`width`/`height` · sitemap entry. First sentence of body copy
states the subject by name (quotable by answer engines). Full rules:
`seo-keyword-guide.md` in this repo.

## 5. Search registration (summary — clicks in `SEO-REGISTRATION.md`)

1. **IndexNow (no account):** generate a hex-only key file at the site root,
   hook submission into deploy. One endpoint reaches Bing/Yandex/Seznam/
   Naver/Yep/Amazon/Internet Archive. Google + Baidu are not participants.
2. **Consoles (owner tokens):** Google → Bing → Yandex → Naver → Seznam → Baidu
   (optional). HTML-tag verification, tags on the homepage only, then submit
   `sitemap.xml` + request indexing for `/` and the pricing page.
   Google: also confirm **Settings → Search generative AI = Include**.
3. **No registration exists:** OpenAI, DeepSeek, Exa, Brave, DuckDuckGo, Kagi.
   Cover them by allowing their crawlers in `robots.txt` (`OAI-SearchBot`,
   `ExaSearchBot`, `DuckDuckBot`, `Kagibot`, …) and being indexed downstream
   (Bing/Google). Never paste API keys to check inclusion — run those checks
   yourself with your own key.
4. **AI manifests:** `llms.txt` per page is cheap and helps coding agents;
   no search engine is confirmed to consume it. Keep if already built, don't
   count it as a discovery channel.

## 6. Monitoring after launch

- **Uptime check specifically on `/robots.txt`** — a 5xx there makes crawlers
  assume *complete disallow* (RFC 9309) and can black-hole the whole site.
- Weekly (5 min): Search Console impressions + Pages report (indexed count),
  Bing AI Performance citations, DMARC reports, `support@`/`security@` inbox.
- Traffic tooling: keep the raw access log classified (humans vs bots vs AI
  agents) — `stats.ts` in this repo is the reference implementation, including
  `utm_source=chatgpt.com` attribution (ChatGPT strips referrers).

## 7. Launch-day checklist

**T−7:** accounts + 2FA (§1) · DNS records incl. DMARC monitoring (§2) ·
inboxes created and tested · site checks (§3–4) pass locally.
**T−1:** deploy once end-to-end (rsync + live verify) · `curl` headers,
404s, internal files 404 · sitemap 200s.
**Launch:** IndexNow fires via deploy · create console properties, paste
tokens, deploy verification tags, click Verify · submit sitemap · request
indexing for `/` + pricing · Google generative-AI = Include.
**T+1:** confirm tags live, sitemaps accepted, no coverage errors.
**T+7:** Pages report trending to all-indexed; first impressions; DMARC
reports clean; inbox zero-unread.

## 8. Appendix — usegati.com snapshot (2026-12-13, re-verify before trusting)

- DNS mail: MX → `eforward{1..5}.registrar-servers.com`; SPF
  `include:spf.efwd.registrar-servers.com ~all`; **DMARC: none (add)**;
  DKIM: none (forwarding-only).
- IndexNow key file: `6a8591f5417ffa29546c19c920e4adc0.txt` (root, hex-only).
- Consoles: tokens pending owner registration (see `SEO-REGISTRATION.md`).
- Crawlers allowed in robots.txt: 44 groups incl. Google/Bing/Yandex/Naver/
  Seznam/Baidu/DuckDuckGo/Kagi/Exa/OpenAI/Claude/Perplexity/Meta/Mistral/Kimi.
