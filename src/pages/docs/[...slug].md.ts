import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

/**
 * /docs/<path>.md — every documentation page as raw Markdown.
 *
 * Same content as the HTML page, frontmatter included, served as
 * text/markdown so an agent or a `curl` gets the source instead of parsing the
 * rendered article. This is the "great markdown support" side of the docs: the
 * site is the reading surface, this is the fetching surface.
 */
export async function getStaticPaths() {
  const docs = await getCollection("docs");
  return docs.map((doc) => {
    const id = doc.id.replace(/(^|\/)index$/, "").replace(/\/$/, "");
    return {
      params: { slug: id === "" ? "index" : id },
      props: { body: doc.body ?? "" },
    };
  });
}

export const GET: APIRoute = ({ props }) => {
  const { body } = props as { body: string };
  return new Response(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
};
