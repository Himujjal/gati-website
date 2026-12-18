/**
 * Rehype plugin for the /docs/ Markdown pipeline.
 *
 * Runs after Astro's Shiki highlighting, so every code block is already a
 * highlighted `<pre>` with `data-language`. Two jobs:
 *
 * 1. Callouts: turn blockquotes with a bold lead-in or GitHub alert marker
 *    into `<aside class="callout callout--VARIANT" data-callout="VARIANT"
 *    role="note">`. Plain blockquotes are left alone.
 * 2. Code blocks: wrap each `<pre>` in `.code-block` with a bar (label + copy
 *    button). The `<pre>` itself is carried over untouched so the Shiki spans
 *    and CSS variables keep working.
 */

const CALLOUT_KEYWORDS = new Set([
  "note",
  "info",
  "tip",
  "warning",
  "caution",
  "important",
  "danger",
]);

const ALERT_RE = /^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i;

function el(tagName, properties, children) {
  return { type: "element", tagName, properties: properties ?? {}, children: children ?? [] };
}

function textNode(value) {
  return { type: "text", value };
}

function hasClass(node, name) {
  const className = node?.properties?.className;
  if (Array.isArray(className)) return className.includes(name);
  if (typeof className === "string") return className.split(/\s+/).includes(name);
  return false;
}

function textOf(node) {
  if (!node) return "";
  if (node.type === "text") return node.value;
  if (Array.isArray(node.children)) {
    return node.children.map((child) => textOf(child)).join("");
  }
  return "";
}

function isWhitespaceNode(node) {
  return !node || (node.type === "text" && !node.value.trim());
}

/** Trim leading whitespace from a paragraph's inline children. */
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

function paragraphIsEmpty(paragraph) {
  return paragraph.children.every(
    (child) => child.type === "text" && !child.value.trim(),
  );
}

/**
 * Strip the leading text matching `re` from a paragraph's children.
 * Returns the regex match (or null) and leaves the remainder in place.
 */
function consumeLeadingText(paragraph, re) {
  const full = textOf(paragraph);
  const match = re.exec(full);
  if (!match) return null;

  let remaining = match[0].length;
  let index = 0;
  while (remaining > 0 && index < paragraph.children.length) {
    const child = paragraph.children[index];
    if (child.type !== "text") break;
    const take = Math.min(remaining, child.value.length);
    child.value = child.value.slice(take);
    remaining -= take;
    if (child.value === "") {
      paragraph.children.splice(index, 1);
    } else {
      index++;
    }
  }
  trimLeadingInline(paragraph.children);
  return match;
}

/** Variant for a keyword lead-in, or null. */
function keywordVariant(lead) {
  const cleaned = lead.trim().replace(/[\s.:]+$/, "").toLowerCase();
  return CALLOUT_KEYWORDS.has(cleaned) ? cleaned : null;
}

/**
 * Transform a blockquote into a callout aside when it matches, or return
 * `null` to leave a plain quote untouched.
 */
function transformBlockquote(blockquote) {
  const children = blockquote.children;
  const firstIndex = children.findIndex((child) => !isWhitespaceNode(child));
  if (firstIndex === -1) return null;
  const first = children[firstIndex];
  if (first.type !== "element" || first.tagName !== "p") return null;

  let variant = null;
  let title = null;

  // 1. GitHub alert: [!NOTE] / [!TIP] / [!IMPORTANT] / [!WARNING] / [!CAUTION]
  const alert = consumeLeadingText(first, ALERT_RE);
  if (alert) {
    variant = alert[1].toLowerCase();
  } else {
    // 2. Bold lead-in: <strong>Note.</strong> or <strong>Any title.</strong>
    const inlineIndex = first.children.findIndex((child) => !isWhitespaceNode(child));
    if (inlineIndex === -1) return null;
    const inline = first.children[inlineIndex];
    if (inline.type !== "element" || inline.tagName !== "strong") return null;

    const lead = textOf(inline).trim();
    if (!lead) return null;

    const keyword = keywordVariant(lead);
    if (keyword) {
      variant = keyword;
    } else {
      variant = "note";
      title = lead;
    }

    first.children.splice(inlineIndex, 1);
    trimLeadingInline(first.children);

    if (paragraphIsEmpty(first)) {
      children.splice(firstIndex, 1);
    }
  }

  if (paragraphIsEmpty(first) && children.includes(first)) {
    children.splice(children.indexOf(first), 1);
  }

  const bodyChildren = children.filter((child) => !isWhitespaceNode(child));
  const asideChildren = [];
  if (title) {
    asideChildren.push(el("p", { className: ["callout__title"] }, [textNode(title)]));
  }
  asideChildren.push(el("div", { className: ["callout__body"] }, bodyChildren));

  return el(
    "aside",
    {
      className: ["callout", `callout--${variant}`],
      dataCallout: variant,
      role: "note",
    },
    asideChildren,
  );
}

/** Language name for a highlighted `<pre>`. */
function languageOf(pre) {
  const direct = pre.properties?.dataLanguage;
  if (typeof direct === "string" && direct.trim()) return direct.trim();
  if (Array.isArray(direct) && direct.length > 0) return String(direct[0]);
  const code = pre.children?.find((child) => child.type === "element" && child.tagName === "code");
  const className = code?.properties?.className;
  const classes = Array.isArray(className) ? className : typeof className === "string" ? className.split(/\s+/) : [];
  for (const cls of classes) {
    const match = /^language-(.+)$/.exec(cls);
    if (match) return match[1];
  }
  return "plaintext";
}

/** Build the `.code-block` wrapper around a `<pre>` without changing the pre. */
function wrapCodeBlock(pre, title) {
  const language = languageOf(pre);
  const label = title || String(language).toUpperCase();
  const bar = el("div", { className: ["code-block__bar"] }, [
    el("span", { className: ["code-block__label"] }, [textNode(label)]),
    el(
      "button",
      {
        type: "button",
        className: ["code-block__copy"],
        dataCopyCode: "",
        ariaLabel: "Copy code",
        title: "Copy code",
      },
      [textNode("Copy")],
    ),
  ]);
  return el(
    "div",
    { className: ["code-block"], dataLanguage: language },
    [bar, pre],
  );
}

/** Wrap `code-title-marker` divs and bare `<pre>` elements. */
function processTree(node, insideCodeBlock) {
  if (!node || !Array.isArray(node.children)) return;
  const children = node.children;

  for (let index = 0; index < children.length; index++) {
    const child = children[index];
    if (child.type === "element") {
      if (child.tagName === "div" && hasClass(child, "code-title-marker")) {
        const pre = child.children?.find(
          (grandchild) => grandchild.type === "element" && grandchild.tagName === "pre",
        );
        const rawTitle = child.properties?.dataCodeTitle;
        const title =
          typeof rawTitle === "string"
            ? rawTitle
            : Array.isArray(rawTitle)
              ? String(rawTitle[0] ?? "")
              : "";
        if (pre && !insideCodeBlock) {
          children[index] = wrapCodeBlock(pre, title);
          continue;
        }
      }

      if (child.tagName === "blockquote") {
        const transformed = transformBlockquote(child);
        if (transformed) {
          children[index] = transformed;
          processTree(transformed, insideCodeBlock);
          continue;
        }
      }

      if (child.tagName === "pre" && !insideCodeBlock) {
        children[index] = wrapCodeBlock(child, "");
        continue;
      }

      const childInsideCodeBlock = insideCodeBlock || hasClass(child, "code-block");
      processTree(child, childInsideCodeBlock);
    }
  }
}

export default function rehypeDocs() {
  return (tree, file) => {
    if (!isDocsSource(file)) return;
    processTree(tree, false);
  };
}

/**
 * Only the docs collection gets docs components; marketing and changelog
 * Markdown share the pipeline but keep their plain output. A missing path
 * (standalone `unified` use, tests) is treated as docs.
 */
function isDocsSource(file) {
  const path = file?.path;
  if (!path) return true;
  return String(path).replace(/\\/g, "/").includes("/src/content/docs/");
}
