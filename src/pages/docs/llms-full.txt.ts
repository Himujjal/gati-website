import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

/**
 * /docs/llms-full.txt — the whole documentation corpus in one Markdown file.
 *
 * One request gives an agent every page, in reading order, with the source path
 * above each so it can cite or fetch the individual page at /docs/<path>.md.
 * Mirrors the llms.txt convention the rest of the site already follows.
 */
export const GET: APIRoute = async ({ site }) => {
  const origin = site ?? new URL("https://usegati.com");
  const docs = await getCollection("docs");

  const ordered = docs
    .map((doc) => {
      const id = doc.id.replace(/(^|\/)index$/, "").replace(/\/$/, "");
      return {
        id,
        url: id === "" ? new URL("/docs/", origin).href : new URL(`/docs/${id}/`, origin).href,
        raw: id === "" ? new URL("/docs/index.md", origin).href : new URL(`/docs/${id}.md`, origin).href,
        title: doc.data.title,
        description: doc.data.description,
        section: doc.data.section,
        order: doc.data.order,
        body: (doc.body ?? "").trim(),
      };
    })
    .sort((a, b) => a.section.localeCompare(b.section) || a.order - b.order);

  const header = `# Gati documentation — full text

> Complete product documentation for Gati, an open-source, offline-first work
> suite by Ghost & Steel. Chat, Projects & Tasks, Files with Docs/Sheets,
> Calendar, Email, CRM, and one bring-your-own-key AI agent. Releasing
> January 1, 2027. Site: https://usegati.com/docs/ — per-page Markdown:
> append \`.md\` to any docs URL. MCP server: https://api.usegati.com/mcp

`;

  const body = ordered
    .map(
      (doc) =>
        `\n\n---\n\n<!-- source: ${doc.raw} -->\n\n# ${doc.title}\n\n> ${doc.description}\n>\n> Section: ${doc.section} · Page: ${doc.url}\n\n${doc.body}`,
    )
    .join("");

  return new Response(header + body + "\n", {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
};
