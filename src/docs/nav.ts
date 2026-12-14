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
