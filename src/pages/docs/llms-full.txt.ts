import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { flattenDocs, groupDocs, type DocsEntry } from "../../docs/nav";
import { rewriteDocsMarkdownLinks } from "../../lib/markdown-links";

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

  const routeOf = (id: string) => {
    const trimmed = id.replace(/(^|\/)index$/, "").replace(/\/$/, "");
    return trimmed === "" ? "/docs/" : `/docs/${trimmed}/`;
  };

  const byPath = new Map<string, (typeof docs)[number]>();
  const entries: DocsEntry[] = docs.map((doc) => {
    const path = routeOf(doc.id);
    byPath.set(path, doc);
    return {
      path,
      title: doc.data.title,
      description: doc.data.description,
      section: doc.data.section,
      order: doc.data.order,
      status: doc.data.status,
      icon: doc.data.icon,
    };
  });

  const ordered = flattenDocs(groupDocs(entries))
    .map((entry) => {
      const doc = byPath.get(entry.path);
      if (!doc) return null;
      const id = doc.id.replace(/(^|\/)index$/, "").replace(/\/$/, "");
      const path = id === "" ? "/docs/" : `/docs/${id}/`;
      return {
        id,
        url: id === "" ? new URL("/docs/", origin).href : new URL(`/docs/${id}/`, origin).href,
        raw: id === "" ? new URL("/docs/index.md", origin).href : new URL(`/docs/${id}.md`, origin).href,
        title: doc.data.title,
        description: doc.data.description,
        section: doc.data.section,
        order: doc.data.order,
        body: rewriteDocsMarkdownLinks(doc.body ?? "", path).trim(),
      };
    })
    .filter((entry) => entry !== null);

  const header = `# Gati documentation — full text

> Complete product documentation for Gati, an offline-first work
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
