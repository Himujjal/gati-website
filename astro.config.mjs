import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";

function rehypeWrapTables() {
  function walk(node) {
    if (!node || !Array.isArray(node.children)) return;
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i];
      if (child.type === "element" && child.tagName === "table") {
        node.children[i] = {
          type: "element",
          tagName: "div",
          properties: {
            className: ["prose-table-wrap"],
            tabIndex: 0,
            role: "region",
            ariaLabel: "Scrollable table",
          },
          children: [child],
        };
      } else {
        walk(child);
      }
    }
  }
  return (tree) => walk(tree);
}

// usegati.com — marketing pages plus the product documentation under /docs/.
//
// Output is plain static HTML. The build produces the same directory-per-page
// shape the Caddy file server has always served (`/about/` -> about/index.html),
// so the remote Caddyfile needs no change.
export default defineConfig({
  site: "https://usegati.com",
  trailingSlash: "always",
  build: {
    format: "directory",
  },
  markdown: {
    // Astro 6: the Markdown pipeline is a `processor`, not a bag of options.
    // GFM (tables, task lists, strikethrough, autolinks) plus smart punctuation
    // for prose, then stable heading ids and the anchor link the docs TOC uses.
    processor: unified({
      gfm: true,
      smartypants: true,
      rehypePlugins: [
        rehypeSlug,
        [
          rehypeAutolinkHeadings,
          {
            behavior: "append",
            properties: { className: ["heading-anchor"], ariaLabel: "Link to this section" },
          },
        ],
        rehypeWrapTables,
      ],
    }),
    // Dual Shiki themes: docs.css switches on [data-theme].
    shikiConfig: {
      themes: {
        light: "github-light",
        dark: "github-dark",
      },
      defaultColor: "light",
      wrap: false,
    },
  },
  devToolbar: {
    enabled: false,
  },
});
