# SEO registration — usegati.com (internal, do not publish)

Operator checklist for search-engine registration. Verification is by HTML
meta tag. Tokens are issued by each webmaster console after the owner creates
the property — paste values below, then follow "Once tokens are pasted".

States: **(a)** done / no account needed · **(b)** needs owner token →
paste here · **(c)** no registration mechanism exists

## Tokens to paste

```
GOOGLE_SITE_VERIFICATION=
MSVALIDATE_01=
YANDEX_VERIFICATION=
NAVER_SITE_VERIFICATION=
SEZNAM_VERIFICATION=
BAIDU_SITE_VERIFICATION=
```

## (b) Needs owner token

| Engine | Console | Action |
| --- | --- | --- |
| Google | [search.google.com/search-console](https://search.google.com/search-console) | Create property → HTML-tag verification → paste `google-site-verification`. After verifying: submit `https://usegati.com/sitemap.xml`; confirm Settings → Search generative AI = Include. |
| Bing | [bing.com/webmasters](https://bing.com/webmasters) | Create property → paste `msvalidate.01`. IndexNow already feeds Bing with no account; the console adds diagnostics + AI Performance (grounding queries/citations). |
| Yandex | [webmaster.yandex.com](https://webmaster.yandex.com) | Create property → paste `yandex-verification`. IndexNow already feeds Yandex. |
| Naver | [searchadvisor.naver.com](https://searchadvisor.naver.com) | Create property → paste `naver-site-verification`. IndexNow already feeds Naver. Naver documents meta/HTML-file verification; DNS TXT not documented. |
| Seznam | [reporter.seznam.cz/wm](https://reporter.seznam.cz/wm) | Create property → paste token if the console issues a meta token; otherwise record the method it offers. IndexNow already feeds Seznam. |
| Baidu (lowest priority) | [ziyuan.baidu.com](https://ziyuan.baidu.com) | Create property → paste `baidu-site-verification` if offered. ICP/mobile constraints may block usefulness for a non-China English site. |

## (a) Done / no account needed

| Engine | State |
| --- | --- |
| IndexNow | **(a) DONE, no token needed.** Key file live at `/<hex>.txt`; one endpoint (`api.indexnow.org`) reaches Bing/Yandex/Seznam/Naver/Yep/Amazon/Internet Archive. Google and Baidu are NOT participants. |

## (c) No registration mechanism

| Engine | Notes |
| --- | --- |
| OpenAI | **(c)** No registration. Controlled only by allowing `OAI-SearchBot`/`GPTBot`/`ChatGPT-User` in robots.txt (already allowed). No web-page submission endpoint. |
| DeepSeek | **(c)** No registration. Own in-house search since 17 Oct 2026; no published search-crawler UA, no console, no opt-in. Only levers: server-rendered HTML, not blocked, Common Crawl presence. Optional check: `POST https://api.deepseek.com/v1/tools/search` with `site:usegati.com` on a funded account (needs user API key — do NOT collect or store any key in this doc). |
| Brave | **(c)** No registration/submission path. Earn inclusion via crawl + links. |
| DuckDuckGo | **(c)** No registration. Mostly downstream of Bing; `DuckDuckBot` now explicitly allowed. |
| Kagi | **(c)** No registration. Own `Teclis` index + provider APIs; inbound links/crawl only. `Kagibot` now explicitly allowed. |

## Pending verification

| Engine | State |
| --- | --- |
| Exa | **No registration mechanism.** Own independent index; documented crawler token `ExaSearchBot` (https://crawler.exa.ai/, updated 2026-11-13) — explicitly allowed in robots.txt. No console/sitemap/IndexNow submission published. Inclusion check needs an Exa API key: Search API `includeDomains: ["usegati.com"]` (bare `site:` is unreliable — it relaxes to unrelated results when nothing matches). |

## Once tokens are pasted

1. Add the meta tags to the homepage `<head>` only (verification is
   root-only; do not add to all 12 pages), using each console's exact
   meta name as offered.
2. Run `./deploy.sh`.
3. In each console: submit `https://usegati.com/sitemap.xml` and request
   indexing for `/` and `/pricing/`.
4. Google: recheck Settings → Search generative AI = Include.
