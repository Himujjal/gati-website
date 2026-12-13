# usegati.com — keyword & SEO operating guide

Written for someone doing SEO for the first time. Research date 2026-12-13.

**No search volumes appear in this document.** There is no free source for them; anything quoting a number without an ads account is fiction. Where a term was checked, the signal is what Google Suggest returned, GitHub star counts, or a judgement call — each labelled.

---

## 1. What to attack first

Scored for a zero-authority 11-page site. Win = realistic chance of top-10 within 6 months.

| # | Target | Page | Win | Value | Why |
|---|---|---|---|---|---|
| 1 | `self-hosted notion alternative`, `open source notion alternative` | **`/alternatives/` (new)** | 3 | 5 | Highest-intent shape in the category. 10/10 suggestions are alternative-seeking. OSS-biased SERPs are permeable to a real public repo. |
| 2 | `open source google workspace alternative` | `/alternatives/` | 3 | 5 | Confirmed demand; matches our exact bundle (Chat + Files + Calendar + Email). No single product owns the phrase. |
| 3 | `offline first app`, `local first apps` | **`/offline-first/` (new)** | 4 | 3 | Lowest competition in the set; definitional demand; the only category where we can be *the* answer instead of a competitor. |
| 4 | `kanban board with subtasks`, `nested tasks` | `/products/tasks/` (rewrite) | 3 | 3 | Our 5-level nesting is the one feature with an uncontested query shape. Bare `kanban board` = win 1, skip. |
| 5 | `open source kanban board`, `self hosted crm`, `open source team chat` | existing module pages (rewrite) | 2 | 3 | Pages already exist. Expect impressions, few clicks. |
| 6 | `usegati`, `Gati work suite`, `Gati by Ghost & Steel` | `/`, `/about/` | 5 | 2 | Guaranteed #1 once indexed. Near-zero volume, but free and it feeds entity understanding. |
| 7 | `bring your own api key ai` | `/products/agent/` | 3 | 2 | Real but small. The sibling term `byok` is contaminated — see traps. |
| 8 | pricing terms | `/pricing/` | 2 | 4 | High value if won, but competes with listicles. Treat as a conversion page, not an entry page. |

**Order of work:** ①`/alternatives/` ②`/offline-first/` ③rewrite `/products/tasks/` ④rewrite `/products/crm/` + `/products/chat/` ⑤brand strings + entity schema.

## 2. Traps — do not spend time here

| Term | Why it is a trap |
|---|---|
| `all in one workspace` | Autocomplete degrades to **hardware** within 3 slots: `all in one desktop`, `...desktop hp`. Wrong intent. |
| `productivity suite` | Owned by a dead legacy product: `productivity suite 4.2 download`, `...manual`. Looks like volume, is a corpse. |
| `work management software` | Enterprise buyer with a procurement shortlist. Not a $25/mo workspace. |
| `too many subscriptions` | Mostly a **billing error message** (`too many subscriptions associated with this card`). Zero commercial intent. Use as homepage copy, not a page. |
| `best offline first` | 10/10 results are **first-person shooters**. Never target it bare. |
| `byok` | A physical **writing device** owns the acronym (`byok device`, `byok review`). Use `bring your own api key`. |
| `gati` | Spanish diminutive + a drug + a movie. Nobody searching it wants a work suite. |
| `Gati vs Notion` | No competitor has a "vs Gati" query. Zero demand for years, and competitor-variant pages at this size invite doorway scrutiny. |
| `per workspace pricing`, `lifetime deal productivity` | Zero suggestions. No demand. |
| any blog/listicle programme | The one content type where you compete with sites holding 100× your links. |

## 3. The name collision

`gati.com` = Allcargo Logistics (established Indian logistics group). `getgati.com` = an Albanian jobs app. `thegati.com` = news. Bare `gati` is unwinnable and worthless.

Do: bind the category to the name in the first sentence of every page ("Gati, an open-source work suite"); own the qualified forms (`usegati`, `Gati work suite`, `Gati by Ghost & Steel`); strengthen `Organization.sameAs` to the Git repo and Ghost & Steel. Don't: chase bare `gati`; create a Wikidata item pre-notability.

**The trademark question is for counsel, not for SEO.**

## 4. One keyword per page — and the cannibalisation we already had

Competing pages split the signal and Google picks, usually the wrong one. We had exactly this: `/` and `/products/` both said "work suite".

| Page | Owns |
|---|---|
| `/` | the category + benefit: *open-source work suite, one app instead of six* |
| `/products/` | the directory: *every Gati module* (fixed — title is now `Gati modules — Chat, Tasks, Files, Calendar, Email, CRM`) |
| module pages | their own long-tail, never "work suite" |

Slot discipline: primary keyword in `<title>` (front) and H1; secondary terms in 2–3 H2s; variants once in body; descriptive anchor text on inbound links. One term → one URL.

## 5. On-page checklist (applied)

1. `<title>` ≤60, contains the primary term, brand last.
2. meta description ≤155, written to earn the click — it does not rank.
3. Exactly one H1, containing the primary term, matching the title's promise (a mismatch invites Google to rewrite the title link).
4. **First sentence answers the question with a named subject.** Not "One task model rendered as…" but "Gati's Projects module is a Kanban board where any task can have subtasks, nested five levels deep."
5. Definition block near the top (`X is …`).
6. Comparison in a **table**, never in prose.
7. Dated facts (`January 1, 2027`, `$25/month`) — undated claims get discarded.
8. Internal links with descriptive anchors, 3–8 per page.
9. Self-referencing canonical; page in `sitemap.xml`; no `noindex` on anything in the nav.
10. Schema that matches visible content. `SoftwareApplication` without `offers.price` **and** a rating is ineligible for the rich result — don't invent `aggregateRating`, self-serving ratings are a policy violation.

## 6. What to measure weekly (5 minutes)

| Metric | Good at zero authority |
|---|---|
| Indexed pages | 11/11. "Discovered, not indexed" on a 3-week-old URL is normal |
| Impressions | Week 3–4: tens/day. Any growth means content is being matched |
| Position band | Month 2–3: *entering* 20–60 for long-tail queries. Position 8 on a zero-volume term is meaningless |
| CTR | Ignore above position ~20. Below 1% at 8–15 = title/description problem |
| **Queries you never targeted** | The most valuable report. These are your next H2s and pages |
| Coverage errors | Must be zero. A 404 or `noindex` on a nav page is urgent |

## 7. Honest 90-day expectation

Only **1.74%** of new pages reach Google top-10 within a year; **72.9%** of current top-10 pages are 3+ years old.

| Window | Realistic |
|---|---|
| Month 1 | **Close to nothing.** 11 URLs indexed (maybe 5–9). ~0 clicks. Impressions 0–20/day, mostly your own brand spelling |
| Month 2 | Brand + 5–15 long-tail impressions. Positions 30–90. Clicks: 0–5 for the month |
| Month 3 | First real clicks — **tens for the quarter**. Brand query ranks #1 |
| Month 6 | 100–500 clicks/month if the two new pages land. Top-3 for a category term: implausible |

The first 90 days are an *indexation and entity* exercise, not a traffic exercise. What changes the curve is the January 2027 launch, the GitHub repo, and people linking to you — not more pages.

## 8. AI-search rules

An answer engine quotes a sentence that stands alone. So: named subject, one fact per sentence, a date when the fact is time-bound, comparisons in tables.

Add per page: a definition sentence, a comparison table, dated facts, numbers with units and scope.

**Google's own guide says you do not need special writing for AI search.** The rewrite above is *better writing* — it serves humans, Google and extraction engines at once, and adds no pages. If a sentence exists only for a machine, you have crossed into scaled-content abuse.

Measurement: `stats.ts` now counts both referrers **and** `utm_source=chatgpt.com` tags, because ChatGPT strips referrers — only 0.7% of tagged ChatGPT visits still carried one, so a referrer-only count undercounts by ~100×.

## 9. Three things we shipped that this research corrected

| Assumption | Reality |
|---|---|
| `FAQPage` markup earns rich results | **FAQ rich results stopped appearing 2026-05-07** and reporting was removed. The markup is valid and harmless but buys nothing in Google. Keep, expect nothing |
| `llms.txt` helps AI visibility | **No confirmed consumer.** Google states it ignores the file. Measured fetch rate ≈ 0.12% of AI-crawler traffic. Keep it (cheap, and coding agents read it), stop counting it as a discovery channel |
| `SoftwareApplication` schema is enough for a rich result | Needs `offers.price` **and** a rating/review. Ours has neither, so it is ineligible. Do not fake the rating |

## 10. Free data sources that work

| Source | Call | Gives | Cannot give |
|---|---|---|---|
| Google Suggest | `suggestqueries.google.com/complete/search?client=firefox&q=<term>&hl=en&gl=us` | 10 suggestions as JSON | no volumes; undocumented; keep volume low |
| YouTube Suggest | same + `&ds=yt` | video-title completions | reflects YouTube |
| DuckDuckGo | `duckduckgo.com/ac/?q=<term>&type=list` | phrase suggestions | no volumes |
| Hacker News | `hn.algolia.com/api/v1/search?query=<term>&tags=story` | real discussions, points, dates | 1,000-hit cap |
| GitHub | `api.github.com/repos/{owner}/{repo}` → `stargazers_count` | competitor strength | not demand |
| Search Console | Performance + Pages | queries you actually rank for, impressions, position | nothing you don't already rank for |
| GSC → Generative AI performance | Search Console UI; API `"scope":"generativeAi"` | AI Overviews + AI Mode impressions/clicks by page | no queries, no positions |
| Bing WMT → AI Performance | bing.com/webmasters | citations, **grounding queries**, citation share | no clicks/traffic |

Dead or blocked: Bing Search API (retired 2025-08-11), `pytrends` (archived, 429s), Reddit API (approval required — browse manually).

## 11. Mistakes that actively hurt

Keyword stuffing in title/footer · near-identical per-competitor pages (doorway abuse at 11 pages) · the same `| Ghost & Steel` suffix on every title · a `noindex` left on a nav page · buying links · mass-producing AI pages per query variation (scaled-content abuse, named in Google's policy).

`robots.txt` disallow does **not** remove a page from the index — only `noindex` does, and only when the page is crawlable.
