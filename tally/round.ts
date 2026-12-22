/**
 * One round of the tally, run every minute by the Cron Trigger in wrangler.toml: it fetches what is due, keeps it in
 * D1, and puts in place the answer that status.quack.host writes into its page (functions/index.ts) and hands out at
 * /api/service-status. Never per visitor: an outage is when most people look, and the two APIs would refuse us just then.
 *
 * - Each check's state, and the status page's notice, every round, and in place before anything else is asked for: a
 *   slow answer about the rest, or a round Cloudflare ends midway, never holds back that a machine is down.
 * - Then one thing of the rest, for the next round's answer: every machine's load, or one check's report and outages,
 *   whichever has waited longest past its ten minutes, but first a check that has just gone up or down. One a round, as
 *   a Worker on the free plan has 10 ms of processor time and every call takes some of it: with the 15 checks
 *   HetrixTools gives for nothing, each thing comes round every sixteen minutes. HetrixTools allows our account 20
 *   calls a minute, and a round makes 4 at most. It counts as tried before it is asked for, so if a round is ended
 *   there, the next ones go on to the rest and not to the same again.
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

/** How long the load and each report keep before they are fetched again, in seconds. The states are fetched every round. */
const every = 10 * minute;

/** Rounds start on the minute but not to the second, so a part due a moment after a round waits for none. */
const slack = 30;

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
  const keep = (name: string, value: unknown) => {
    const at = now();
    put(name, { tried: at, at, value: JSON.stringify(value) });
  };
  /** Says when a part was tried, keeping its last good figures. */
  const tries = (name: string) => {
    const old = parts.get(name);
    put(name, { tried: now(), at: old?.at ?? null, value: old?.value ?? null });
  };
  const failed = (label: string, error: unknown) => log(`${label}: ${error instanceof Error ? error.message : String(error)}`);

  // Rate limited: every call after this one would be refused too, so the reports wait for the next round.
  let limited = false;
  try {
    const [page, checks] = await Promise.all([hetrixtools.statusPage(options.statusPage), hetrixtools.checks()]);
    const byId = new Map(checks.map((check) => [check.id, check]));
    keep("state", { checks: page.checks.flatMap((id) => byId.get(id) ?? []), notice: page.notice } satisfies State);
  } catch (error) {
    tries("state");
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

  const next: { name: string; label: string; first: boolean; due: number; ask: () => Promise<unknown> }[] = [];
  const tried = (name: string) => parts.get(name)?.tried ?? 0;
  const hosts = new Set(shown.flatMap(namesOf).filter((name) => name !== null));
  if (hosts.size) {
    next.push({
      name: "load",
      label: "load",
      first: false,
      due: tried("load") + every,
      // Kept for the machines a check is on, however long one has sent nothing, as one that is down: so its checks stay
      // together under its name.
      async ask() {
        const known = new Map(load?.value);
        const fresh = await newrelic.load(known, now() * 1000);
        return [...hosts].flatMap((host) => {
          const one = fresh.get(host) ?? known.get(host);
          return one ? [[host, one]] : [];
        });
      },
    });
  }
  for (const check of limited ? [] : shown) {
    const name = `report ${check.id}`;
    const last = tried(name);
    // Gone up or down since, it has an outage more or the end of one, which is what its readers come for. Asked for in
    // the minute of the change it may not have it yet, so it is asked for once more; and only every other round, so a
    // check that comes and goes leaves the rest their turn.
    const turned = last > 0 && last < (check.since ?? 0) + minute;
    next.push({
      name,
      label: `report of ${check.name}`,
      first: turned,
      due: last + (turned ? 2 * minute : every),
      async ask() {
        const [report, outages] = await Promise.all([
          hetrixtools.report(check.id),
          hetrixtools.outages(check.id, now() - 30 * 24 * 60 * minute),
        ]);
        return { report, outages } satisfies History;
      },
    });
  }
  const one = next
    .filter(({ due }) => due <= now() + slack)
    .sort((a, b) => Number(b.first) - Number(a.first) || a.due - b.due)[0];
  if (one) tries(one.name);
  await store.write({ parts: changed, gone, answer });
  if (!one) return;

  changed.clear();
  try {
    keep(one.name, await one.ask());
  } catch (error) {
    return failed(one.label, error);
  }
  await store.write({ parts: changed, gone: [], answer: null });
}

/** The first 16 bytes of the answer's SHA-256, in hex: its ETag, so an unchanged answer is not sent again. */
async function digest(text: string) {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...hash.subarray(0, 16)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
