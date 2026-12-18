import type { APIRoute } from "astro";
import { getCollection, render } from "astro:content";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkDirective from "remark-directive";
import { parseCodeTitle } from "../../lib/remark-docs.mjs";
import { flattenDocs, groupDocs, type DocsEntry } from "../../docs/nav";

/**
 * /docs/search-index.json — build-time search index for the docs palette.
 *
 * Generated automatically during `astro build` (and therefore `./deploy.sh`)
 * directly from `src/content/docs/**\/*.md`. There is no separate search data
 * file to maintain: edit the Markdown, rebuild, and the index follows.
 *
 * Each Markdown file is parsed with the same parser settings as the site
 * pipeline (GFM + directives) and split into sections at every heading, using
 * the exact heading slugs Astro renders. Text extraction walks the Markdown
 * AST, so prose, inline code, fenced code, tables, links, callouts and
 * directive titles (cards, steps, accordions) are all searchable.
 */

/** Route path for a content entry id (`mcp/tools` -> `/docs/mcp/tools/`). */
function routeOf(id: string): string {
  const trimmed = id.replace(/(^|\/)index$/, "").replace(/\/$/, "");
  return trimmed === "" ? "/docs/" : `/docs/${trimmed}/`;
}

function formatDate(value: unknown): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

type Section = {
  heading: string | null;
  slug: string;
  depth: number;
  text: string;
};

type RenderedHeading = {
  depth: number;
  slug: string;
  text: string;
};

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkDirective);

function collapse(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** Strip tags from any inline raw HTML (docs are plain Markdown, so rare). */
function stripHtml(value: string): string {
  return value.replace(/<[^>]*>/g, " ");
}

function attrTitle(node: any): string {
  const title = node?.attributes?.title;
  return typeof title === "string" ? title.trim() : "";
}

/** Inline text of an mdast subtree — keeps code and link text, drops markup. */
function inlineText(node: any): string {
  if (!node) return "";
  if (node.type === "text" || node.type === "inlineCode") return node.value ?? "";
  if (node.type === "code") return node.value ?? "";
  if (node.type === "image") return node.alt || node.title || "";
  if (node.type === "break") return " ";
  if (node.type === "html") return stripHtml(node.value ?? "");
  if (node.type === "textDirective" || node.type === "leafDirective") {
    const title = attrTitle(node);
    const children = Array.isArray(node.children) ? node.children.map(inlineText).join("") : "";
    return (title ? `${title} ` : "") + children;
  }
  if (Array.isArray(node.children)) return node.children.map(inlineText).join("");
  return node.value ?? "";
}

/**
 * Split a Markdown document into heading sections. `renderedHeadings` comes
 * from Astro's own `render(entry)`, so every slug is identical to the anchor
 * emitted in the page HTML.
 */
function extractSections(tree: any, renderedHeadings: RenderedHeading[]): Section[] {
  const sections: Section[] = [];
  let parts: string[] = [];
  let current: Section = { heading: null, slug: "", depth: 0, text: "" };
  sections.push(current);

  const append = (value: string) => {
    if (value) parts.push(value);
  };
  const space = () => parts.push(" ");

  let headingOrdinal = 0;

  const visit = (node: any) => {
    if (!node) return;
    const type = node.type;

    if (type === "heading") {
      const rendered = renderedHeadings[headingOrdinal];
      headingOrdinal += 1;
      const headingText = collapse(rendered?.text ?? inlineText(node));
      const headingSlug = rendered?.slug ?? "";
      const depth = rendered?.depth ?? node.depth ?? 2;
      if (parts.join("").trim()) current.text = collapse(parts.join(" "));
      parts = [];
      current = { heading: headingText, slug: headingSlug, depth, text: "" };
      sections.push(current);
      return;
    }

    if (type === "paragraph") {
      append(inlineText(node));
      space();
      return;
    }

    if (type === "code") {
      const title = parseCodeTitle(node.meta ?? undefined);
      if (title) append(title);
      if (node.value) append(node.value);
      space();
      return;
    }

    if (type === "containerDirective" || type === "leafDirective") {
      const title = attrTitle(node);
      if (title) append(title);
      if (Array.isArray(node.children)) node.children.forEach(visit);
      space();
      return;
    }

    if (type === "blockquote" || type === "list" || type === "listItem" ||
        type === "table" || type === "tableRow" || type === "tableCell" ||
        type === "footnoteDefinition" || type === "definition") {
      if (Array.isArray(node.children)) node.children.forEach(visit);
      space();
      return;
    }

    if (type === "thematicBreak" || type === "html" || type === "yaml") return;

    if (Array.isArray(node.children)) {
      node.children.forEach(visit);
      return;
    }

    if (typeof node.value === "string") append(node.value);
  };

  for (const child of tree.children ?? []) visit(child);
  if (parts.join("").trim()) current.text = collapse(parts.join(" "));

  return sections.filter((section) => section.heading || section.text);
}

export const GET: APIRoute = async () => {
  const docs = await getCollection("docs");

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

  const groups = groupDocs(entries);
  const sectionLabelByPath = new Map<string, string>();
  for (const group of groups) {
    for (const entry of group.entries) sectionLabelByPath.set(entry.path, group.label);
  }
  const ordered = flattenDocs(groups);

  const pages = await Promise.all(
    ordered.map(async (entry) => {
      const doc = byPath.get(entry.path);
      if (!doc) return null;
      const { headings } = await render(doc);
      const tree = parser.parse(doc.body ?? "");
      const sections = extractSections(tree, headings as RenderedHeading[]);
      return {
        path: entry.path,
        title: doc.data.title,
        description: doc.data.description,
        section: doc.data.section,
        sectionLabel: sectionLabelByPath.get(entry.path) ?? doc.data.section,
        status: doc.data.status,
        updated: formatDate(doc.data.updated),
        icon: doc.data.icon ?? null,
        sections,
      };
    }),
  );

  const payload = { pages: pages.filter((page) => page !== null) };

  return new Response(JSON.stringify(payload), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
};
