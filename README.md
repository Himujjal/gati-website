# usegati.com

The marketing site and product documentation for **Gati**, a
[Ghost & Steel](https://ghoststeel.cc) product — an open-source, offline-first
work suite (Chat, Tasks, Files, Calendar, Email, CRM and one BYOK AI agent),
releasing January 1, 2027.

Built with **Astro**: marketing pages are `.astro` files, the documentation at
`/docs/` is Markdown in a content collection, and the build output is plain
static HTML with no client framework.

## Run

```sh
./run.sh          # http://127.0.0.1:4321
bun run build     # static build into dist/
bun run preview   # serve the build
```

`run.sh` installs dependencies on first run.

## Deploy

```sh
./deploy.sh --dry-run   # preview
./deploy.sh             # build, sync dist/ to gati-01, verify, push backup
```

Caddy serves the synced build directly, so a deploy is live immediately — no CI.

## Layout

| Path | What it is |
| --- | --- |
| `src/layouts/Base.astro` | The one HTML shell: head, theme bootstrap, nav, footer |
| `src/layouts/DocsLayout.astro` | Docs shell: sidebar, on-page TOC, prev/next |
| `src/components/` | Masthead and footer |
| `src/pages/` | Marketing routes, the docs route, the sitemap |
| `src/content/docs/` | The documentation corpus (Markdown) |
| `public/` | Stylesheets, scripts, images, `llms.txt`, `robots.txt`, OG cards |

## Documentation

Docs live on this domain under `/docs/` — not on a `docs.` subdomain. One
Markdown file is one page, and its path is the route
(`src/content/docs/mcp/tools.md` → `/docs/mcp/tools/`). Frontmatter is
`title`, `description`, `section`, `order` and an optional `status`.

See [AGENTS.md](./AGENTS.md) for the full conventions, the AI-agent surfaces
(`llms.txt` manifests, `robots.txt`, soft-404 rules) and the Caddy inode
caveat before editing the remote config.
