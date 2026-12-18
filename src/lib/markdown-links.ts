/**
 * Rewrite docs links inside raw Markdown twins so a reader or agent following
 * `.md` output stays on `.md` files instead of dropping onto HTML pages.
 *
 * - `/docs/guide/chat/`        -> `/docs/guide/chat.md`
 * - `/docs/`                   -> `/docs/index.md`
 * - `/docs/mcp/tools/#anchor`  -> `/docs/mcp/tools.md#anchor`
 * - relative docs links resolve against the page they live on
 * - card/directive `href="/docs/..."` attributes are rewritten too
 * - fenced code blocks and inline code are left untouched
 * - external links, emails, and same-page `#anchors` are left untouched
 */

const ORIGIN = "https://usegati.com";

/** Map one `/docs/...` path to its Markdown-twin path. */
function toMarkdownPath(url: string): string {
  const match = /^(\/docs\/)([^?#]*)(\?[^#]*)?(#.*)?$/.exec(url);
  if (!match) return url;
  const [, prefix, rest, query = "", hash = ""] = match;
  if (/\.md$/i.test(rest)) return url;
  if (/\.[a-z0-9]{1,8}$/i.test(rest) && !rest.endsWith("/")) return url;
  const trimmed = rest.replace(/\/+$/, "");
  const mdPath = trimmed === "" ? `${prefix}index.md` : `${prefix}${trimmed}.md`;
  return mdPath + query + hash;
}

/** Rewrite a link target (root-relative, absolute site URL, or relative). */
function rewriteTarget(raw: string, pagePath?: string): string {
  if (!raw || raw.startsWith("#") || raw.startsWith("//")) return raw;

  // Absolute links back to this site's docs section.
  const absolute = /^(https?:\/\/(?:www\.)?usegati\.com)(\/docs\/.*)$/i.exec(raw);
  if (absolute) return absolute[1] + toMarkdownPath(absolute[2]);

  if (raw.startsWith("/docs/")) return toMarkdownPath(raw);

  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return raw; // external URL / mailto

  // Relative link (not a bare anchor): resolve against the page's URL.
  if (pagePath) {
    try {
      const resolved = new URL(raw, ORIGIN + pagePath);
      if (resolved.origin === ORIGIN && resolved.pathname.startsWith("/docs/")) {
        return toMarkdownPath(resolved.pathname + resolved.search + resolved.hash);
      }
    } catch {
      return raw;
    }
  }
  return raw;
}

export function rewriteDocsMarkdownLinks(markdown: string, pagePath?: string): string {
  const protectedParts: string[] = [];
  const protect = (value: string) => {
    const index = protectedParts.length;
    protectedParts.push(value);
    return `\u0000MD${index}\u0000`;
  };

  let out = markdown.replace(/\r\n?/g, "\n");

  // Fenced code blocks first, then inline code spans.
  out = out.replace(
    /(^|\n)([ \t]*(?:`{3,}|~{3,})[^\n]*\n[\s\S]*?\n[ \t]*(?:`{3,}|~{3,})[ \t]*(?=\n|$))/g,
    (_match, lead: string, block: string) => `${lead}${protect(block)}`,
  );
  out = out.replace(/(`+)([^`\n]*?)\1/g, (match) => protect(match));

  // Inline Markdown links: [text](/docs/...) and angle-bracket destinations.
  out = out.replace(
    /(\]\(\s*<)(\/docs\/[^>\s]*)(>)/g,
    (_match, open: string, url: string, close: string) =>
      `${open}${rewriteTarget(url, pagePath)}${close}`,
  );
  out = out.replace(
    /(\]\(\s*)(\/docs\/[^)\s]*)/g,
    (_match, open: string, url: string) => `${open}${rewriteTarget(url, pagePath)}`,
  );
  // Relative inline links: [text](./other/) or [text](../guide/chat/).
  out = out.replace(
    /(\]\(\s*)(\.{1,2}\/[^)\s]+)/g,
    (_match, open: string, url: string) => `${open}${rewriteTarget(url, pagePath)}`,
  );

  // Reference-style link definitions: [label]: /docs/...
  out = out.replace(
    /^([ \t]{0,3}\[[^\]\n]+\]:[ \t]*<?)(\/docs\/[^>\s]*)/gm,
    (_match, prefix: string, url: string) => `${prefix}${rewriteTarget(url, pagePath)}`,
  );

  // Directive/card attributes: href="/docs/..." (single or double quotes).
  out = out.replace(
    /(\bhref\s*=\s*)(["'])(\/docs\/[^"']*)(\2)/g,
    (_match, prefix: string, quote: string, url: string) =>
      `${prefix}${quote}${rewriteTarget(url, pagePath)}${quote}`,
  );

  // Restore protected code unchanged.
  out = out.replace(/\u0000MD(\d+)\u0000/g, (_match, index: string) => protectedParts[Number(index)]);
  return out;
}
