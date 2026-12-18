/**
 * Remark plugin for the /docs/ Markdown pipeline.
 *
 * Runs after `remark-directive` and before `remark-rehype`. Two jobs:
 *
 * 1. Turn the docs directives (`cards`/`card`, `steps`/`step`,
 *    `accordion`/`accordion-item`) into plain Markdown nodes with `data.hName`
 *    / `data.hProperties`, so `remark-rehype` emits the component markup the
 *    docs stylesheet targets. Children stay Markdown and are converted by the
 *    normal pipeline.
 * 2. Carry a fenced-code `title="…"` meta through to rehype. Shiki replaces
 *    the `<pre>` after `remark-rehype`, so the title travels on a temporary
 *    wrapper element that `rehype-docs.mjs` unwraps into `.code-block`.
 *
 * Unknown directives are left alone (remark-rehype renders their children in
 * a plain `div`), so a future directive fails soft instead of breaking a page.
 */
import { iconSvg } from "./icons.mjs";

/** Read a directive attribute as a trimmed string, or null. */
function attr(node, name) {
  const value = node.attributes?.[name];
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  }
  return null;
}

/** Plain text of an mdast subtree (used for title fallbacks). */
function textOf(node) {
  if (!node) return "";
  if (typeof node.value === "string") return node.value;
  if (Array.isArray(node.children)) {
    return node.children.map((child) => textOf(child)).join("");
  }
  return "";
}

/** A paragraph-like node whose output tag/properties are overridden. */
function box(tagName, properties, children) {
  return {
    type: "paragraph",
    data: { hName: tagName, hProperties: properties },
    children,
  };
}

function text(value) {
  return { type: "text", value };
}

function rawHtml(value) {
  return { type: "html", value };
}

function isWhitespaceText(node) {
  return node.type === "text" && !node.value.trim();
}

/** Drop leading whitespace-only text nodes and trim the first text node. */
function trimLeadingInline(children) {
  while (children.length > 0) {
    const first = children[0];
    if (first.type !== "text") break;
    if (!first.value.trim()) {
      children.shift();
      continue;
    }
    first.value = first.value.replace(/^\s+/, "");
    if (!first.value) {
      children.shift();
      continue;
    }
    break;
  }
}

/** True when a paragraph has no visible content left. */
function isEmptyParagraph(node) {
  if (node.type !== "paragraph") return false;
  return node.children.every((child) => isWhitespaceText(child));
}

/**
 * Extract a title lead from a card's children when no `title` attribute was
 * given: a leading heading, or a paragraph beginning with a `<strong>`.
 * Mutates `children` to remove the lead it consumed.
 */
function takeLeadTitle(children) {
  const index = children.findIndex((child) => !isWhitespaceText(child));
  if (index === -1) return null;
  const first = children[index];

  if (first.type === "heading") {
    const title = textOf(first).trim();
    if (title) {
      children.splice(index, 1);
      return title;
    }
  }

  if (first.type === "paragraph" && Array.isArray(first.children)) {
    const inlineIndex = first.children.findIndex((child) => !isWhitespaceText(child));
    if (inlineIndex !== -1) {
      const inline = first.children[inlineIndex];
      if (inline.type === "strong") {
        const title = textOf(inline).trim();
        if (title) {
          first.children.splice(inlineIndex, 1);
          trimLeadingInline(first.children);
          if (isEmptyParagraph(first)) children.splice(index, 1);
          return title;
        }
      }
    }
  }

  return null;
}

/**
 * Remove link nodes from Markdown children, keeping their text (and inline
 * children). A linked card is already an `<a>`, and nested anchors are invalid
 * HTML — parse5 would split the card apart.
 */
function unwrapLinks(children) {
  for (let index = 0; index < children.length; index++) {
    const child = children[index];
    if (child.type === "link") {
      const inner = child.children ?? [];
      unwrapLinks(inner);
      children.splice(index, 1, ...inner);
      index += inner.length - 1;
    } else if (Array.isArray(child.children)) {
      unwrapLinks(child.children);
    }
  }
}

/** `:::card{title="…" href="…" icon="…"}` → `<a|div class="card">`. */
function transformCard(node) {
  const children = node.children ?? [];
  const href = attr(node, "href");
  const icon = attr(node, "icon");
  const explicitTitle = attr(node, "title");
  const title = explicitTitle ?? takeLeadTitle(children);
  if (href) unwrapLinks(children);
  const iconMarkup = icon ? iconSvg(icon) : "";

  const bodyChildren = [];
  if (title) {
    bodyChildren.push(box("span", { className: ["card__title"] }, [text(title)]));
  }
  bodyChildren.push(box("div", { className: ["card__desc"] }, children));

  const cardChildren = [];
  if (iconMarkup) {
    cardChildren.push(
      box(
        "span",
        { className: ["card__icon"], ariaHidden: "true" },
        [rawHtml(iconMarkup)],
      ),
    );
  }
  cardChildren.push(box("div", { className: ["card__body"] }, bodyChildren));
  if (href) {
    cardChildren.push(
      box("span", { className: ["card__arrow"], ariaHidden: "true" }, [text("→")]),
    );
  }

  if (href) {
    return {
      type: "link",
      url: href,
      data: { hProperties: { className: ["card"] } },
      children: cardChildren,
    };
  }
  return box("div", { className: ["card"] }, cardChildren);
}

/** `:::cards{cols="2|3"}` → `<div class="cards" data-cols="…">`. */
function transformCards(node) {
  const cols = attr(node, "cols");
  const properties = { className: ["cards"] };
  if (cols === "2" || cols === "3") properties.dataCols = cols;
  return box("div", properties, node.children ?? []);
}

/** `:::step{title="…"}` → `<li class="step">`. */
function transformStep(node) {
  const title = attr(node, "title");
  const bodyChildren = [];
  if (title) {
    bodyChildren.push(
      { type: "paragraph", data: { hProperties: { className: ["step__title"] } }, children: [text(title)] },
    );
  }
  bodyChildren.push(...(node.children ?? []));

  return box("li", { className: ["step"] }, [
    box("span", { className: ["step__marker"], ariaHidden: "true" }, []),
    box("div", { className: ["step__body"] }, bodyChildren),
  ]);
}

/** `:::steps` → `<ol class="steps">`. */
function transformSteps(node) {
  return box("ol", { className: ["steps"] }, node.children ?? []);
}

/** `:::accordion-item{title="…"}` → `<details class="accordion">`. */
function transformAccordionItem(node) {
  const title = attr(node, "title") ?? takeLeadTitle(node.children ?? []);
  const children = node.children ?? [];
  const summary = box("summary", { className: ["accordion__summary"] }, [text(title ?? "")]);
  const body = box("div", { className: ["accordion__body"] }, children);
  return box("details", { className: ["accordion"] }, [summary, body]);
}

/** `:::accordion` → `<div class="accordion-group">`. */
function transformAccordion(node) {
  return box("div", { className: ["accordion-group"] }, node.children ?? []);
}

const DIRECTIVES = {
  card: transformCard,
  cards: transformCards,
  step: transformStep,
  steps: transformSteps,
  "accordion-item": transformAccordionItem,
  accordion: transformAccordion,
};

/** Pull `title="…"` out of a fenced code block's meta string. */
export function parseCodeTitle(meta) {
  if (typeof meta !== "string") return null;
  const match = /(?:^|\s)title=(?:"([^"]+)"|'([^']+)')/.exec(meta);
  return match ? (match[1] ?? match[2]).trim() || null : null;
}

/** Wrap titled code fences in a temporary marker for the rehype side. */
function markTitledCode(node) {
  const title = parseCodeTitle(node.meta);
  if (!title) return null;
  return box(
    "div",
    { className: ["code-title-marker"], dataCodeTitle: title },
    [node],
  );
}

function transformNode(node) {
  if (Array.isArray(node.children)) {
    const next = [];
    for (const child of node.children) {
      const transformed = transformNode(child);
      if (transformed) next.push(transformed);
    }
    node.children = next;
  }

  if (node.type === "code") {
    return markTitledCode(node) ?? node;
  }

  if (node.type === "containerDirective") {
    const handler = DIRECTIVES[node.name];
    if (handler) return handler(node);
  }

  return node;
}

/**
 * Only the docs collection gets docs components; marketing and changelog
 * Markdown share the pipeline but keep their plain output. A missing path
 * (standalone `unified` use, tests) is treated as docs.
 */
export function isDocsSource(file) {
  const path = file?.path;
  if (!path) return true;
  return String(path).replace(/\\/g, "/").includes("/src/content/docs/");
}

export default function remarkDocs() {
  return (tree, file) => {
    if (!isDocsSource(file)) return;
    transformNode(tree);
  };
}
