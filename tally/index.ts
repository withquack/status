/**
 * The ducks' tally: the figures behind Service Status, fetched every minute from HetrixTools and New Relic and kept in
 * D1, where status.quack.host's function reads them (functions/api/service-status.ts). A Cloudflare Worker with no
 * address of its own, run by its Cron Trigger (wrangler.toml); see round.ts for what each round does.
 *
 * Its keys are Worker secrets, set with setup.sh, and its settings are in wrangler.toml. On your own computer they come
 * from a .dev.vars file beside wrangler.toml (see `npm run tally`).
 */
import { hetrixtools } from "./hetrixtools.ts";
import { newrelic } from "./newrelic.ts";
import { round, type Part, type Store } from "./round.ts";

export type Env = {
  /** The tally's figures and the answer, shared with status.quack.host's function. */
  TALLY: D1Database;
  HETRIXTOOLS_API_KEY?: string;
  /** Needed only if HetrixTools ever has more than one status page of checks; the log then lists them. */
  HETRIXTOOLS_STATUS_PAGE?: string;
  NEW_RELIC_API_KEY?: string;
  NEW_RELIC_ACCOUNT_ID?: string;
  NEW_RELIC_REGION?: string;
  /** status.quack.host's deploy hook in Cloudflare Pages (status > Settings > Builds > Deploy hooks). */
  STATUS_DEPLOY_HOOK?: string;
};

export default {
  async scheduled(_controller, env) {
    const missing = (["HETRIXTOOLS_API_KEY", "NEW_RELIC_API_KEY"] as const).filter((name) => !env[name]?.trim());
    if (missing.length) throw new Error(`${missing.join(" and ")} not set: they go in with wrangler secret put, see setup.sh`);

    const region = (env.NEW_RELIC_REGION ?? "us").trim().toLowerCase();
    if (region !== "us" && region !== "eu") throw new Error(`NEW_RELIC_REGION is ${region}; it is us or eu`);

    const account = Number(env.NEW_RELIC_ACCOUNT_ID);
    if (!Number.isInteger(account) || account <= 0) {
      throw new Error("NEW_RELIC_ACCOUNT_ID is not an account ID; it is in wrangler.toml");
    }

    const hook = env.STATUS_DEPLOY_HOOK?.trim();
    await round({
      hetrixtools: hetrixtools(env.HETRIXTOOLS_API_KEY!.trim()),
      statusPage: env.HETRIXTOOLS_STATUS_PAGE?.trim() || undefined,
      newrelic: newrelic(env.NEW_RELIC_API_KEY!.trim(), region, account),
      store: d1(env.TALLY),
      rebuild: hook ? () => deploy(hook) : undefined,
    });
  },
} satisfies ExportedHandler<Env>;

/** Starts a build of status.quack.host's main branch. */
async function deploy(url: string) {
  const response = await fetch(url, { method: "POST", signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Cloudflare Pages: ${response.status}`);
}

/** The tally's memory in D1: its tables are in migrations/. */
export function d1(db: D1Database): Store {
  return {
    async read() {
      const { results } = await db.prepare("SELECT part, tried, at, value FROM figures").all<Part & { part: string }>();
      return new Map(results.map(({ part, tried, at, value }) => [part, { tried, at, value }]));
    },
    async write({ parts, gone, answer }) {
      // A round slow APIs hold up for over a minute ends after the one started behind it. What that one put in place is
      // newer and stays: neither a part nor the answer goes back to states fetched before its own.
      const statements = [
        ...[...parts].map(([part, { tried, at, value }]) =>
          db
            .prepare(
              "INSERT INTO figures (part, tried, at, value) VALUES (?1, ?2, ?3, ?4) " +
                "ON CONFLICT (part) DO UPDATE SET tried = excluded.tried, at = excluded.at, value = excluded.value " +
                "WHERE excluded.tried >= figures.tried",
            )
            .bind(part, tried, at, value),
        ),
        ...gone.map((part) => db.prepare("DELETE FROM figures WHERE part = ?1").bind(part)),
        ...(answer
          ? [
              db
                .prepare(
                  "INSERT INTO answer (id, etag, body) SELECT 1, ?1, ?2 " +
                    "WHERE NOT EXISTS (SELECT 1 FROM figures WHERE part = 'state' AND tried > ?3) " +
                    "ON CONFLICT (id) DO UPDATE SET etag = excluded.etag, body = excluded.body",
                )
                .bind(answer.etag, answer.body, parts.get("state")?.tried ?? 0),
            ]
          : []),
      ];
      // One batch is one transaction: a round's figures and its answer go in together, or not at all.
      if (statements.length) await db.batch(statements);
    },
  };
}
