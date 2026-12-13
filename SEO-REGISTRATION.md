# SEO registration guide — usegati.com (internal, do not publish)

Step-by-step for registering the site with every search surface that accepts
registration, and what is already handled for the ones that don't.

**Safety:** verification tokens are meant to be public in page HTML — safe to
paste here or in chat. **Never paste passwords or API keys** (Exa/DeepSeek keys
stay on your machine; the optional checks in §7 use environment variables).

## Status — 2026-12-13

- **Google: DONE.** Verified via DNS (no meta token needed), sitemap submitted,
  homepage indexing requested, Search generative AI = Include. Pages not yet
  indexed is normal — first crawl/indexation takes days, sometimes weeks.
- **Bing: DONE.** Verified via `BingSiteAuth.xml`, sitemap submitted.
  IndexNow also feeds Bing on every deploy.
- **Yandex: DONE.** Verified via HTML file, sitemap added. IndexNow feeds it too.
- **Naver: SKIPPED by owner.** IndexNow still feeds it; revisit only for Korean traffic.
- **Baidu: SKIPPED by owner.** ICP/mobile constraints; revisit only for a China launch.
- **Seznam: pending console** (optional). IndexNow already feeds it.
- **OpenAI / DeepSeek / Exa / Brave / DuckDuckGo / Kagi: no registration exists.**
  Crawlers explicitly allowed in robots.txt (`OAI-SearchBot`, `ExaSearchBot`,
  `Bravebot`, `DuckDuckBot`, `Kagibot`) plus wildcard allow, zero Disallow.
  Inclusion in their indexes is earned by crawl + links, not submission.

## Paste your tokens here

Create each property (steps below), choose **HTML tag** verification, and copy
only the token *value* (not the whole meta tag):

```
GOOGLE_SITE_VERIFICATION=
MSVALIDATE_01=
YANDEX_VERIFICATION=
NAVER_SITE_VERIFICATION=
SEZNAM_VERIFICATION=
BAIDU_SITE_VERIFICATION=
```

Then tell me they're filled in. I add the meta tags to the homepage `<head>`,
run `./deploy.sh`, and confirm each tag live with `curl`. You then click
**Verify** in each console.

---

## 1. Google Search Console (do this first)

1. Go to [search.google.com/search-console](https://search.google.com/search-console) and sign in with a Google account.
2. **Add property → URL prefix** → `https://usegati.com/`
   (A *Domain* property needs a DNS TXT record instead — if you pick that, tell
   me and add the TXT at your DNS host; the meta tag only works for URL prefix.)
3. In the verification list, choose **HTML tag**. Copy the `content="…"` value
   into `GOOGLE_SITE_VERIFICATION=` above.
4. Send me the token. **Don't click Verify yet** — the tag isn't live until I deploy.
5. After I confirm it's live, click **Verify**.
6. Left menu **Sitemaps** → enter `https://usegati.com/sitemap.xml` → **Submit**.
7. **URL Inspection**: inspect `https://usegati.com/` → **Request indexing**.
   Repeat once for `/pricing/`. (Daily quota is small — these two are enough.)
8. **Settings → Search generative AI** → confirm **Include**.
   (Default is Include since 31 Aug 2026; this is the switch that gates
   AI Overviews / AI Mode eligibility.)
9. Done. Check **Pages** report after a few days: goal is all 12 URLs indexed.

## 2. Bing Webmaster Tools (also feeds Copilot, Yahoo, Ecosia, Startpage)

1. Go to [bing.com/webmasters](https://bing.com/webmasters), sign in with a Microsoft account.
2. **Add site** → `https://usegati.com`
   - Faster path: if Google is already verified, use **Import from Google Search Console** when offered.
   - Otherwise choose **HTML meta tag** verification and copy the token into `MSVALIDATE_01=` above.
3. Send me the token; after deploy, click **Verify**.
4. **Sitemaps** → submit `https://usegati.com/sitemap.xml`.
5. Open the **IndexNow** tab once to confirm submissions are landing
   (they already are — `indexnow.sh` pushes on every deploy; this tab is just proof).
6. Later, check **AI Performance**: citations + the actual grounding queries
   Copilot retrieved your pages for. No action needed now.

## 3. Yandex Webmaster

1. Go to [webmaster.yandex.com](https://webmaster.yandex.com), sign in with a Yandex ID. Add site `usegati.com` (own domain required).
2. Verification → **HTML meta tag** → copy token into `YANDEX_VERIFICATION=`.
3. After deploy: **Verify**, then submit the sitemap under the sitemap section.
   (IndexNow already feeds Yandex; the console is for diagnostics/reindex.)

## 4. Naver Search Advisor

1. Go to [searchadvisor.naver.com](https://searchadvisor.naver.com), sign in with a Naver account.
2. Register site `usegati.com` → **HTML tag** verification (`naver-site-verification`) → copy token into `NAVER_SITE_VERIFICATION=`.
   (Naver documents meta tag + HTML file; no DNS TXT method is documented.)
3. After deploy: verify, then submit `sitemap.xml` (Naver keeps the site for a year — renewal is annual).
   IndexNow already feeds Naver.

## 5. Seznam Webmaster

1. Go to [reporter.seznam.cz/wm](https://reporter.seznam.cz/wm), sign in with a Seznam account. Add site `usegati.com`.
2. Follow the verification method the console offers. If it's a meta tag, copy the token into `SEZNAM_VERIFICATION=`; if it's a file/DNS method, just tell me which and I'll wire that instead.
3. After deploy: verify + submit sitemap. IndexNow already feeds Seznam.

## 6. Baidu (last, optional)

1. Go to [ziyuan.baidu.com](https://ziyuan.baidu.com), sign in with a Baidu account (registration may require a mainland mobile number).
2. Add site → **HTML tag** verification if offered → copy token into `BAIDU_SITE_VERIFICATION=`. If the console only offers file/DNS, tell me which.
3. Expectations: sitemap submission appears ICP-gated as of Oct 2026, and pure-English overseas sites rarely rank. Skip without penalty if it blocks you — nothing else depends on it.

---

## 7. No registration exists — already covered

These have **no console, no submission form, no IndexNow endpoint**. The only
lever is being crawlable + linked, which is done (`robots.txt` allows their
crawlers explicitly; content is server-rendered HTML).

| Engine | Crawler allowed | Optional self-check (your own key, never paste it) |
| --- | --- | --- |
| OpenAI (ChatGPT search) | `OAI-SearchBot`, `GPTBot`, `ChatGPT-User` | Just use ChatGPT search and ask about Gati |
| DeepSeek | `*` allow (no published search UA) | `POST https://api.deepseek.com/v1/tools/search` with query `site:usegati.com` |
| Exa | `ExaSearchBot` | Search API with `"includeDomains": ["usegati.com"]` — **not** bare `site:` (Exa relaxes empty `site:` queries to unrelated results) |
| Brave | `*` allow | Form at `search.brave.com/submit-url` is only for re-fetch/noindex removal, not inclusion |
| DuckDuckGo | `DuckDuckBot` | Downstream of Bing — Bing registration above covers it |
| Kagi | `Kagibot` | No owner path; inbound links + crawl only |

## 8. Already automated (nothing to do)

- **IndexNow** — key file live at `/<hex>.txt`; every `./deploy.sh` pushes only
  changed page URLs to Bing/Yandex/Seznam/Naver/Yep/Amazon/Internet Archive.
  Google and Baidu are not participants (hence §1 and §6).
- **`robots.txt`** — allow-all plus 43 named crawler groups; declares the sitemap.
- **Sitemap** — `https://usegati.com/sitemap.xml`, 12 URLs, all returning 200.

## 9. Troubleshooting

- **"Verification failed"** → the tag must be on `https://usegati.com/` itself
  (homepage, root URL). Check with:
  `curl -s https://usegati.com/ | grep -iE 'verification|msvalidate'`
  If your token isn't there, it isn't deployed yet — ping me before retrying.
- **Google property type mismatch** → Domain properties can't verify by meta
  tag. Recreate as URL prefix, or give me the DNS TXT value to publish.
- **Sitemap shows 0 submitted / pending** → normal for the first days. "Couldn't
  fetch" usually means it was submitted before the file deployed; resubmit once.
- **Indexed but no clicks** → expected for the first month. Judge by the Pages
  report (indexed count) and impressions trend, not clicks.
