/**
 * status.quack.host/up: up while the figures still come, by the page's own rule. HetrixTools asks it (design's plan for
 * Service Status, step 1), so we are told when the tally has stopped or is refused. The page says so to its readers by
 * itself; nothing else would say it to us.
 */
import { stale } from "../src/components/status-figures.ts";
import type { Env } from "../tally/index.ts";
import type { ServiceStatus } from "../tally/status.ts";
import { plain } from "./api/service-status.ts";

export const onRequest: PagesFunction<Pick<Env, "TALLY">> = async ({ env }) => {
  const answer = await env.TALLY.prepare("SELECT body FROM answer WHERE id = 1").first<{ body: string }>();
  if (!answer) return plain(503, "no figures yet\n");
  const status = JSON.parse(answer.body) as ServiceStatus;
  return stale(status, Date.now()) ? plain(503, `no figures since ${status.updated.state}\n`) : plain(200, "up\n");
};
