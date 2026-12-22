/**
 * status.quack.host/api/service-status: the figures behind Service Status, as the tally last put them in D1
 * (tally/round.ts). Read from the same site as the page, so no other site's pages may read them. Cloudflare compresses
 * the answer for each browser, and the ETag spares a browser that has it already.
 */
import type { Env } from "../../tally/index.ts";

export const onRequest: PagesFunction<Pick<Env, "TALLY">> = async ({ request, env }) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return plain(405, "only GET and HEAD\n", { allow: "GET, HEAD" });
  }
  const answer = await env.TALLY.prepare("SELECT etag, body FROM answer WHERE id = 1").first<{
    etag: string;
    body: string;
  }>();
  if (!answer) return plain(503, "no figures yet\n", { "retry-after": "60" });

  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-cache",
    etag: answer.etag,
    "x-content-type-options": "nosniff",
  };
  if ((request.headers.get("if-none-match") ?? "").includes(answer.etag)) return new Response(null, { status: 304, headers });
  return new Response(request.method === "HEAD" ? null : answer.body, { headers });
};

export function plain(status: number, text: string, headers: Record<string, string> = {}) {
  return new Response(text, {
    status,
    headers: {
      ...headers,
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
