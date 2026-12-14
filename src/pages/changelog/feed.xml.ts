import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

/**
 * /changelog/feed.xml
 *
 * RSS 2.0 for the release notes. Built from the `changelog` collection
 * frontmatter only — it never touches the rendered HTML body, so an entry
 * appears in the feed as soon as its Markdown file lands.
 */
const SITE = "https://usegati.com";
const FEED_URL = `${SITE}/changelog/feed.xml`;
const CHANGELOG_URL = `${SITE}/changelog/`;
const TITLE = "Gati changelog";
const DESCRIPTION =
  "Release notes for Gati, an open-source, offline-first work suite by Ghost & Steel — Chat, Projects & Tasks, Files with Docs, Sheets and Slides, Calendar, Email, CRM, and one BYOK AI agent.";

/** Escape text for XML character data and attribute values. */
const esc = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export const GET: APIRoute = async () => {
  const entries = (await getCollection("changelog")).sort(
    (a, b) => b.data.date.getTime() - a.data.date.getTime(),
  );

  const items = entries.map((entry) => {
    const link = `${CHANGELOG_URL}${entry.id}/`;
    const categories = entry.data.areas
      .map((area) => `      <category>${esc(area)}</category>`)
      .join("\n");

    return [
      "    <item>",
      `      <title>${esc(entry.data.title)}</title>`,
      `      <link>${esc(link)}</link>`,
      `      <guid isPermaLink="true">${esc(link)}</guid>`,
      `      <pubDate>${entry.data.date.toUTCString()}</pubDate>`,
      `      <description>${esc(entry.data.summary)}</description>`,
      ...(categories ? [categories] : []),
      "    </item>",
    ].join("\n");
  });

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(TITLE)}</title>
    <link>${esc(CHANGELOG_URL)}</link>
    <description>${esc(DESCRIPTION)}</description>
    <language>en</language>
    <atom:link href="${esc(FEED_URL)}" rel="self" type="application/rss+xml"/>
${items.join("\n")}
  </channel>
</rss>
`;

  return new Response(body, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
};
