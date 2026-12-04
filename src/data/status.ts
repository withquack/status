/**
 * What api.quack.host/service-status answers with: every check on
 * HetrixTools' status page, grouped by the machine it is on, each machine
 * with its load from New Relic. A copy of ServiceStatus in the api
 * repository's src/status.ts; change the two together.
 */

/**
 * The figures, from the api repository. It answers only to pages on
 * status.quack.host; the dev server passes it through as
 * /api/service-status/ (see astro.config.mjs).
 */
export const statusApi = "https://api.quack.host/service-status";

/**
 * HetrixTools' own status page: the way in when the figures do not arrive.
 * To move to uptime.quack.host (design's plan for Service Status, step 8).
 */
export const statusPage = "https://wl.hetrixtools.com/r/e8b1f3172d6e054d8bf49a3e03ed5358/";

export type State = "up" | "down" | "maintenance" | "paused";

/** Times are ISO 8601, in UTC. */
export type ServiceStatus = {
  /** When each part was last fetched; null if never. */
  updated: { state: string | null; history: string | null; load: string | null };
  notice: {
    kind: "positive" | "info" | "warning" | "critical";
    title: string;
    body: string;
    /** The names of the machines it is about. */
    affects: string[];
  } | null;
  machines: Machine[];
};

export type Machine = {
  /** The machine's name, as `teal`, or a check's own name when it is on none of our machines, as `vault.quack.host`. */
  name: string;
  /** Down if any of its checks is, otherwise in maintenance if any is, otherwise up if any is. */
  state: State;
  checks: Check[];
  /** Null for a check on no machine of ours, or a machine New Relic has nothing on. */
  load: Load | null;
};

export type Check = {
  name: string;
  state: State;
  /** When it last went up or down. */
  since: string | null;
  /** Over the last 30 days, maintenance not counted. */
  uptime: number | null;
  /** The last 30 days, oldest first; response times in milliseconds, by the place that checked. */
  days: { date: string; uptime: number | null; outages: number; response: Record<string, number> }[];
  /** The last 30 days', newest first. */
  outages: { start: string; end: string | null; maintenance: boolean }[];
};

/**
 * The last 24 hours, in steps of `step` seconds from `from`, oldest first;
 * null where the agent sent nothing. CPU in percent; memory in bytes; disk
 * and network in bytes a second.
 */
export type Load = {
  from: string;
  step: number;
  cpu: (number | null)[];
  /** In use, in bytes. */
  memory: (number | null)[];
  /** How much the machine has, in bytes; null if New Relic has not said. */
  memoryTotal: number | null;
  /** Read from all of its disks. */
  diskRead: (number | null)[];
  /** Written to all of its disks. */
  diskWrite: (number | null)[];
  received: (number | null)[];
  sent: (number | null)[];
};

/** The id a machine's row has on the page, so status.quack.host/#teal opens teal. */
export const rowId = (name: string) => name.toLowerCase().replace(/[^a-z0-9.-]+/g, "-");

/**
 * The machines as the API has them when the site is built, so the page is
 * drawn with a row for each, every box at its size, and the figures the
 * page fetches only fill them in. The API asks Cloudflare Pages to build
 * the site again whenever its list of machines changes, so the rows are
 * the ones the figures fill. Empty if the API does not answer: the rows
 * are then added when the figures arrive.
 */
export async function machinesAtBuild(): Promise<Machine[]> {
  // The same API the dev server passes the page's questions to (astro.config.mjs).
  const source = process.env.STATUS_API ? `${process.env.STATUS_API}/service-status` : statusApi;
  try {
    const response = await fetch(source, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return [];
    const status = (await response.json()) as ServiceStatus;
    return status.machines;
  } catch {
    return [];
  }
}
