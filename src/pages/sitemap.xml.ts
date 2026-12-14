import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

/**
 * /sitemap.xml
 *
 * Generated so a new docs page cannot be forgotten. The marketing routes are
 * listed explicitly because they are hand-built Astro pages, not content
 * entries. lastmod is omitted on purpose: the site has no reliable per-page
 * timestamps.
 */
const MARKETING_ROUTES = [
  "/",
  "/about/",
  "/pricing/",
  "/privacy/",
  "/products/",
  "/products/chat/",
  "/products/tasks/",
  "/products/files/",
  "/products/calendar/",
  "/products/email/",
  "/products/crm/",
  "/products/agent/",
];

export const GET: APIRoute = async ({ site }) => {
  const origin = site ?? new URL("https://usegati.com");
  const docs = await getCollection("docs");

  const docsRoutes = docs.map((doc) => {
    const id = doc.id.replace(/(^|\/)index$/, "").replace(/\/$/, "");
    return id === "" ? "/docs/" : `/docs/${id}/`;
  });

  const urls = [...MARKETING_ROUTES, ...docsRoutes.sort()].map(
    (route) => `  <url>\n    <loc>${new URL(route, origin).href}</loc>\n  </url>`,
  );

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
};
