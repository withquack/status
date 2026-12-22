/**
 * Every page goes through here as it is built: a number is kept on the line
 * of what it counts, and a month on its day's (src/keep.ts, design's).
 *
 * In dev the page then gets its figures, as functions/index.ts gives them to
 * it on Cloudflare Pages, which the dev server does not run: from
 * status.quack.host, or from `npm run function` on this computer
 * (STATUS_API=http://localhost:8788, astro.config.mjs).
 */
import { defineMiddleware } from "astro:middleware";
import { written } from "./components/status-page";
import { statusApi, type ServiceStatus } from "./data/status";
import { keep } from "./keep";

/** The figures before the tally's first round. */
const none: ServiceStatus = { updated: { state: null, history: null, load: null }, notice: null, machines: [] };

export const onRequest = defineMiddleware(async ({ url, site }, next) => {
  const page = await keep(await next());
  if (url.pathname !== "/") return page;
  if (!import.meta.env.DEV) {
    // A page that has lost a place for its figures would be sent without them from then on, so it is not built.
    written(await page.clone().text(), JSON.stringify(none), Date.now());
    return page;
  }
  const answer = await fetch(new URL(statusApi, process.env.STATUS_API ?? site)).catch(() => null);
  return answer?.ok ? new Response(written(await page.text(), await answer.text(), Date.now()), page) : page;
});
