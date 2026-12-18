/**
 * Documentation information architecture.
 *
 * The sidebar is derived from these sections; a page's `section` frontmatter
 * picks its group and `order` sorts it inside the group. Adding a section means
 * adding it here, in reading order, and using the same string in frontmatter.
 */
export interface DocsSection {
  id: string;
  label: string;
  /** Shown under the sidebar heading on the docs index. */
  blurb: string;
}

export const DOCS_SECTIONS: DocsSection[] = [
  {
    id: "Overview",
    label: "Overview",
    blurb: "What this manual covers and how Gati fits together.",
  },
  {
    id: "Getting started",
    label: "Getting started",
    blurb: "Run Gati, create a workspace, and understand offline sync.",
  },
  {
    id: "Guide",
    label: "Module guides",
    blurb: "Day-to-day work in each part of the suite.",
  },
  {
    id: "MCP",
    label: "MCP & agents",
    blurb: "Connect Claude, Cursor or any MCP client to a workspace.",
  },
  {
    id: "Self-hosting",
    label: "Self-hosting",
    blurb: "Deploy Gati on your own hardware and configure it.",
  },
];

export interface DocsEntry {
  /** Route path without a trailing slash, e.g. "/docs/mcp/tools". */
  path: string;
  title: string;
  description: string;
  section: string;
  order: number;
  status: "stable" | "in-development" | "planned";
  /** Icon name from src/lib/icons.mjs (optional). */
  icon?: string;
}

export interface DocsGroup {
  id: string;
  label: string;
  blurb: string;
  entries: DocsEntry[];
}

/** Group a flat list of entries into the configured section order. */
export function groupDocs(entries: DocsEntry[]): DocsGroup[] {
  const groups: DocsGroup[] = DOCS_SECTIONS.map((section) => ({
    id: section.id,
    label: section.label,
    blurb: section.blurb,
    entries: entries
      .filter((entry) => entry.section === section.id)
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
  })).filter((group) => group.entries.length > 0);

  // Anything with an unknown section still shows up rather than vanishing.
  const known = new Set(DOCS_SECTIONS.map((section) => section.id));
  const orphans = entries
    .filter((entry) => !known.has(entry.section))
    .sort((a, b) => a.title.localeCompare(b.title));
  if (orphans.length > 0) {
    groups.push({
      id: "Other",
      label: "Other",
      blurb: "Pages without a configured section.",
      entries: orphans,
    });
  }
  return groups;
}

/** Flatten groups back into reading order, for prev/next links. */
export function flattenDocs(groups: DocsGroup[]): DocsEntry[] {
  return groups.flatMap((group) => group.entries);
}

/**
 * Human label for a frontmatter `section` id, e.g. "Guide" -> "Module guides".
 * Falls back to the raw id so an unknown section still reads sensibly.
 */
export function docsSectionLabel(section: string): string {
  return DOCS_SECTIONS.find((item) => item.id === section)?.label ?? section;
}

/** Compare two route paths ignoring a trailing slash. */
function samePath(a: string, b: string): boolean {
  return a.replace(/\/+$/, "") === b.replace(/\/+$/, "");
}

/**
 * Landing page for a sidebar group, when it has one: `/docs/` for Overview
 * and `/docs/<section-slug>/` for the rest. Returns `null` when the group has
 * no index page, so the breadcrumb falls back to a plain label.
 */
export function docsGroupRoot(group: DocsGroup): string | null {
  const slug = group.id.toLowerCase().replace(/\s+/g, "-");
  const candidate = slug === "overview" ? "/docs/" : `/docs/${slug}/`;
  const match = group.entries.find((entry) => samePath(entry.path, candidate));
  return match ? match.path : null;
}

/**
 * Sidebar rows for a group after folding a redundant root page into the group
 * heading (which links to that root). A root entry is dropped when it repeats
 * the group label ("Getting started", "Module guides", "Self-hosting") or is
 * the docs home itself ("Gati documentation" under Overview); a distinctly
 * titled root page such as "MCP server" stays as its own row.
 */
export function docsSidebarEntries(group: DocsGroup): DocsEntry[] {
  const root = docsGroupRoot(group);
  if (!root) return group.entries;
  const label = group.label.trim().toLowerCase();
  const rootIsDocsHome = samePath(root, "/docs/");
  return group.entries.filter((entry) => {
    if (!samePath(entry.path, root)) return true;
    const repeatsLabel = entry.title.trim().toLowerCase() === label;
    return !rootIsDocsHome && !repeatsLabel;
  });
}
