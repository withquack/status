// Copied from land (src/pages/art/[name].svg.ts) by land.mjs. Change it there, then run `node land.mjs`.
/**
 * Serves each illustration in src/art/scenes.ts as an image, at
 * /art/<name>.svg. The images are drawn once, when the site is built.
 */
import type { APIRoute, GetStaticPaths } from "astro";
import { scenes, type SceneName } from "../../art/scenes";

// Said here as well as by the site's output, because the drawings that copy
// this route draw their pages on request: without it, they would draw every
// image on request too.
export const prerender = true;

export const getStaticPaths: GetStaticPaths = () =>
  Object.keys(scenes).map((name) => ({ params: { name } }));

export const GET: APIRoute = ({ params }) =>
  new Response(scenes[params.name as SceneName]().svg, {
    headers: { "Content-Type": "image/svg+xml; charset=utf-8" },
  });
