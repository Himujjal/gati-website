import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";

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
