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
    /** Set for pages that describe work not yet in the public app. */
    status: z.enum(["stable", "in-development", "planned"]).default("stable"),
  }),
});

export const collections = { docs };
