/**
 * status.quack.host itself: the page as it was built, with the figures the tally last put in D1 written into it
 * (src/components/status-page.ts), so whether we are up is in the first thing a browser draws, with or without scripts.
 *
 * A page that says whether we are up may not go down with what it asks. When D1 refuses or is slow, or anything here
 * fails, the page goes out as it was built, and its script asks for the figures itself.
 */
import { written } from "../src/components/status-page.ts";
import type { Env } from "../tally/index.ts";

/** How long D1 may take: a page without its figures is better than none. */
const patience = 1500;

export const onRequestGet: PagesFunction<Pick<Env, "TALLY">> = async ({ request, env, next }) => {
  const figures = kept(env.TALLY);
  // The page is asked for whole, even for a browser that has it: what it has says how things were.
  const asked = new Headers(request.headers);
  asked.delete("if-none-match");
  asked.delete("if-modified-since");
  const page = await next(new Request(request, { headers: asked }));
  if (page.status !== 200) return page;

  // Up to the answer the page is the same whatever the figures say, so that goes out at once, and the browser fetches
  // its styles and fonts while D1, an ocean away from a reader in Europe, is asked.
  const built = await page.text();
  const cut = built.indexOf("<!--answer-->");
  const text = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      controller.enqueue(text.encode(built.slice(0, cut)));
      controller.enqueue(text.encode(filled(built, await figures).slice(cut)));
      controller.close();
    },
  });

  const answer = new Response(body, page);
  // Those of the page as it was built, whatever it says now.
  for (const name of ["etag", "last-modified", "content-length"]) answer.headers.delete(name);
  answer.headers.set("cache-control", "no-cache");
  return answer;
};

/**
 * The page filled in last, kept for the rest of its minute. Most people look while something is down, and then most of
 * them get the same page: Cloudflare gives each visit 10 ms of processor time.
 */
let last = { built: "", figures: "", minute: 0, page: "" };

function filled(built: string, figures: string | null) {
  if (figures === null) return built;
  const now = Date.now();
  const minute = Math.floor(now / 60_000);
  try {
    if (built !== last.built || figures !== last.figures || minute !== last.minute) {
      last = { built, figures, minute, page: written(built, figures, now) };
    }
    return last.page;
  } catch (error) {
    console.error(error);
    return built;
  }
}

/**
 * What the tally last put in D1, as JSON, or null: from the copy of it nearest the reader, once D1 keeps any (Read
 * replication, in its settings). A copy can be behind; its figures say of when they are, and the page's script asks the
 * one the tally writes to (functions/api/service-status.ts).
 */
async function kept(db: D1Database) {
  const read = db
    .withSession("first-unconstrained")
    .prepare("SELECT body FROM answer WHERE id = 1")
    .first<string>("body")
    .catch((error: unknown) => {
      console.error(error);
      return null;
    });
  return Promise.race([read, new Promise<null>((done) => setTimeout(done, patience, null))]);
}
