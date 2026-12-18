import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

/**
 * Product documentation.
 *
 * One Markdown file is one page. The file path is the route: `mcp/tools.md`
 * becomes `/docs/mcp/tools/`, and an `index.md` becomes the folder's own page
 * (`mcp/index.md` -> `/docs/mcp/`).
 *
 * `section` groups a page in the sidebar; it must match a section id in
 * src/docs/nav.ts. `order` sorts pages inside their section.
 */
const docs = defineCollection({
  loader: glob({ base: "./src/content/docs", pattern: "**/*.md" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    section: z.string(),
    order: z.number().default(100),
    /** Optional "last reviewed" date, rendered under the page title. */
    updated: z.coerce.date().optional(),
    /** Optional icon name from src/lib/icons.mjs, shown in the sidebar and cards. */
    icon: z.string().optional(),
    /** Set for pages that describe work not yet in the public app. */
    status: z.enum(["stable", "in-development", "planned"]).default("stable"),
  }),
});

/**
 * Marketing and editorial pages outside the `/docs/` manual.
 *
 * The file name is the id and therefore the route: `alternatives.md` becomes
 * `/alternatives/`. Keep one page per file so the route stays predictable.
 * `wide` opts a page out of the reading measure when it needs a full-width
 * layout.
 */
const pages = defineCollection({
  loader: glob({ base: "./src/content/pages", pattern: "**/*.md" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    eyebrow: z.string().optional(),
    updated: z.coerce.date().optional(),
    wide: z.boolean().default(false),
  }),
});

/**
 * Release notes.
 *
 * The file name is the id and therefore the route:
 * `2026-12-14-foo.md` becomes `/changelog/2026-12-14-foo/`. Prefix entries with
 * the release date (`YYYY-MM-DD-`) so lexical sort matches chronological sort;
 * the feed sorts on the frontmatter `date` regardless.
 */
const changelog = defineCollection({
  loader: glob({ base: "./src/content/changelog", pattern: "**/*.md" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string(),
    areas: z.array(z.string()).default([]),
  }),
});

export const collections = { docs, pages, changelog };
