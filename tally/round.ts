/**
 * One round of the tally, run every minute by the Cron Trigger in wrangler.toml: it fetches what is due, keeps it in
 * D1, and puts in place the answer that status.quack.host writes into its page (functions/index.ts) and hands out at
 * /api/service-status. Never per visitor: an outage is when most people look, and the two APIs would refuse us just then.
 *
 * - Each check's state, and the status page's notice, every round, and in place before anything else is asked for: a
 *   slow answer about the rest, or a round Cloudflare ends midway, never holds back that a machine is down.
 * - Then what is due of the rest, for the next round's answer: each check's report and outages every ten minutes, at
 *   most two checks a round, the one waiting longest first, and each machine's load every ten minutes. HetrixTools
 *   allows our account 20 calls a minute: the states take 2 of them, and two checks 4 more.
 *
 * A part that fails keeps its last good figures and is tried again when it is next due, so a failed fetch loses
 * nothing and an API that refuses us is not asked again every minute.
 */
import { HetrixToolsError, type Check, type HetrixTools, type Notice, type Outage, type Report } from "./hetrixtools.ts";
import type { Load, NewRelic } from "./newrelic.ts";
import { build, namesOf, type Figures } from "./status.ts";

/** What the tally keeps between rounds, one row in D1 for each part: `state`, `load`, `report <check id>`. */
export type Part = {
  /** When it was last fetched, in seconds, whether or not that worked. */
  tried: number;
  /** When it was last fetched and that worked; null if never. */
  at: number | null;
  /** The last good figures, as JSON; null if never. */
  value: string | null;
};

/** The answer as the page gets it: the JSON, and its ETag. */
export type Answer = { body: string; etag: string };

export type Store = {
  read(): Promise<Map<string, Part>>;
  /** Keeps the parts that changed, forgets the ones gone, and puts the answer in place if there is one, all at once. */
  write(changes: { parts: Map<string, Part>; gone: string[]; answer: Answer | null }): Promise<void>;
};

export type Options = {
  hetrixtools: HetrixTools;
  /** HetrixTools' ID for the status page; needed only when the account has more than one. */
  statusPage?: string;
  newrelic: NewRelic;
  store: Store;
  /** The time, in seconds. */
  now?: () => number;
  log?: (line: string) => void;
};

const minute = 60;

/** How long each part keeps before it is fetched again, in seconds. The states are fetched every round. */
const every = { report: 10 * minute, load: 10 * minute };

/** Rounds start on the minute but not to the second, so a part due a moment after a round waits for none. */
const slack = 30;

/** The most checks whose report and outages are fetched in one round, two calls each. */
const perRound = 2;

type State = { checks: Check[]; notice: Notice | null };
/** What is kept of a check's last 30 days. */
type History = { report: Report; outages: Outage[] };

export async function round(options: Options): Promise<void> {
  const { hetrixtools, newrelic, store } = options;
  const now = options.now ?? (() => Math.floor(Date.now() / 1000));
  const log = options.log ?? ((line: string) => console.log(line));

  const parts = await store.read();
  /** The parts to write next. */
  const changed = new Map<string, Part>();

  const read = <T>(name: string): { at: number; value: T } | null => {
    const part = parts.get(name);
    return part?.at != null && part.value != null ? { at: part.at, value: JSON.parse(part.value) as T } : null;
  };
  const put = (name: string, part: Part) => {
    parts.set(name, part);
    changed.set(name, part);
  };
  const due = (name: string, every: number) => {
    const part = parts.get(name);
    return !part || now() - part.tried >= every - slack;
  };
  const keep = (name: string, value: unknown) => {
    const at = now();
    put(name, { tried: at, at, value: JSON.stringify(value) });
  };
  /** Says when a part was tried, keeping its last good figures. */
  const failed = (name: string, error: unknown, label = name) => {
    const old = parts.get(name);
    put(name, { tried: now(), at: old?.at ?? null, value: old?.value ?? null });
    log(`${label}: ${error instanceof Error ? error.message : String(error)}`);
  };

  // Rate limited: every call after this one would be refused too, so the reports wait for the next round.
  let limited = false;
  try {
    const [page, checks] = await Promise.all([hetrixtools.statusPage(options.statusPage), hetrixtools.checks()]);
    const byId = new Map(checks.map((check) => [check.id, check]));
    keep("state", { checks: page.checks.flatMap((id) => byId.get(id) ?? []), notice: page.notice } satisfies State);
  } catch (error) {
    failed("state", error);
    limited = error instanceof HetrixToolsError && error.status === 429;
  }

  const state = read<State>("state");
  const load = read<[string, Load][]>("load");
  const shown = state?.value.checks ?? [];
  // A check taken off the status page takes its report with it.
  const kept = new Set(["state", "load", ...shown.map((check) => `report ${check.id}`)]);
  const gone = [...parts.keys()].filter((name) => !kept.has(name));
  for (const name of gone) parts.delete(name);

  // Nothing to answer with until HetrixTools has answered once.
  let answer: Answer | null = null;
  if (state) {
    const figures: Figures = {
      state: { at: state.at, ...state.value },
      history: new Map(
        shown.flatMap((check) => {
          const history = read<History>(`report ${check.id}`);
          return history ? [[check.id, { at: history.at, ...history.value }] as const] : [];
        }),
      ),
      load: load && { at: load.at, machines: new Map(load.value) },
    };
    const body = JSON.stringify(build(figures));
    answer = { body, etag: `W/"${await digest(body)}"` };
  }
  await store.write({ parts: changed, gone, answer });
  changed.clear();

  // HetrixTools and New Relic are asked side by side.
  await Promise.all([
    (async () => {
      const waiting = shown
        .filter((check) => due(`report ${check.id}`, every.report))
        .sort((a, b) => (parts.get(`report ${a.id}`)?.tried ?? 0) - (parts.get(`report ${b.id}`)?.tried ?? 0))
        .slice(0, perRound);
      for (const check of limited ? [] : waiting) {
        const name = `report ${check.id}`;
        try {
          const report = await hetrixtools.report(check.id);
          const outages = await hetrixtools.outages(check.id, now() - 30 * 24 * 60 * minute);
          keep(name, { report, outages } satisfies History);
        } catch (error) {
          failed(name, error, `report of ${check.name}`);
          if (error instanceof HetrixToolsError && error.status === 429) break;
        }
      }
    })(),
    (async () => {
      // Kept for the machines a check is on, however long one has sent nothing, as one that is down: so its checks stay
      // together under its name.
      const hosts = new Set(shown.flatMap(namesOf).filter((name) => name !== null));
      if (!hosts.size || !due("load", every.load)) return;
      const known = new Map(load?.value);
      try {
        const fresh = await newrelic.load(known, now() * 1000);
        keep("load", [...hosts].flatMap((host) => {
          const one = fresh.get(host) ?? known.get(host);
          return one ? [[host, one]] : [];
        }));
      } catch (error) {
        failed("load", error);
      }
    })(),
  ]);
  if (changed.size) await store.write({ parts: changed, gone: [], answer: null });
}

/** The first 16 bytes of the answer's SHA-256, in hex: its ETag, so an unchanged answer is not sent again. */
async function digest(text: string) {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...hash.subarray(0, 16)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
