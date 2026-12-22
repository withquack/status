/**
 * New Relic's NerdGraph, read with the key of quack-api, a basic user in the User group (the free plan has no Read only
 * role): each machine's processor, memory, disk and network over the last 24 hours, in ten-minute steps, from what its
 * infrastructure agent sends.
 *
 * Only the last hour is asked for, and put at the end of the day known before. A day of every machine is thousands of
 * rows, more than a Worker on the free plan has the time to read, and asked for one, New Relic leaves the newest step
 * empty for some minutes after it ends; asked for the last hour, it has it. When it has been out of reach for longer,
 * what was missed is asked for with it, up to six hours.
 *
 * Docs: https://docs.newrelic.com/docs/apis/nerdgraph/examples/nerdgraph-nrql-tutorial/
 */

const endpoints = {
  us: "https://api.newrelic.com/graphql",
  eu: "https://api.eu.newrelic.com/graphql",
};

export type Region = keyof typeof endpoints;

/** Each point of the day is ten minutes' average, as design's plan for Service Status has it. */
export const step = 600;
const steps = 144;
const hour = 60 * 60;

/**
 * One machine's last 24 hours: the average of each step, oldest first, null where the agent sent nothing. Processor
 * in percent; memory in bytes, as QuackPlane shows it; disk and network in bytes a second.
 */
export type Load = {
  /** When the first step starts, in seconds. */
  from: number;
  step: number;
  cpu: (number | null)[];
  /** In use, in bytes. */
  memory: (number | null)[];
  /** How much the machine has, in bytes, as of the newest step that says; null if none does. */
  memoryTotal: number | null;
  /** Read from its disks, in bytes a second. */
  diskRead: (number | null)[];
  /** Written to its disks, in bytes a second. */
  diskWrite: (number | null)[];
  received: (number | null)[];
  sent: (number | null)[];
};

type Row = { facet: string | string[] } & Record<string, unknown>;
type Step = Row & { beginTimeSeconds: number };

/** The steps asked for, for each machine and each of its network interfaces and disks; and the day of each interface, as one. */
type Rows = { system: Step[]; network: Step[]; interfaces: Row[]; storage: Step[] };

const query = `query ($account: Int!, $system: Nrql!, $network: Nrql!, $interfaces: Nrql!, $storage: Nrql!) {
  actor {
    account(id: $account) {
      system: nrql(query: $system) { results }
      network: nrql(query: $network) { results }
      interfaces: nrql(query: $interfaces) { results }
      storage: nrql(query: $storage) { results }
    }
  }
}`;

export function newrelic(
  key: string,
  region: Region,
  account: number,
  fetch: typeof globalThis.fetch = globalThis.fetch,
) {
  async function ask<T>(graphql: string, variables: Record<string, unknown> = {}): Promise<T> {
    const response = await fetch(endpoints[region], {
      method: "POST",
      headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: graphql, variables }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`New Relic: ${response.status}`);
    const body = (await response.json()) as { data?: T; errors?: { message: string }[] };
    if (body.errors?.length || !body.data) {
      throw new Error(`New Relic: ${body.errors?.map((error) => error.message).join("; ") || "no data"}`);
    }
    return body.data;
  }

  return {
    /** Every machine's last 24 hours, by hostname: those `known` from before, moved on to now, with the figures since. */
    async load(known: Map<string, Load>, now = Date.now()): Promise<Map<string, Load>> {
      // Whole steps only, ending a minute ago, so the last one has every sample the agents sent in it.
      const until = Math.floor((now / 1000 - 60) / step) * step;
      const from = until - steps * step;
      // The last hour, whose steps may have been asked for before all of their samples were in; and as much before the
      // end of the day known, when that is longer ago than the last round's.
      const ended = Math.max(0, ...[...known.values()].map((load) => load.from + steps * step));
      const since = Math.max(until - 6 * hour, Math.min(until, ended + step) - hour);
      const recent = `SINCE ${since * 1000} UNTIL ${until * 1000} TIMESERIES ${step / 60} minutes LIMIT 100`;
      const day = `SINCE ${from * 1000} UNTIL ${until * 1000} LIMIT 100`;
      const network = "SELECT average(receiveBytesPerSecond) AS received, average(transmitBytesPerSecond) AS sent FROM NetworkSample FACET hostname, interfaceName";
      const data = await ask<{ actor: { account: { [name in keyof Rows]: { results: Rows[name] } } } }>(query, {
        account,
        system: `SELECT average(cpuPercent) AS cpu, average(memoryUsedBytes) AS memory, average(memoryTotalBytes) AS memoryTotal FROM SystemSample FACET hostname ${recent}`,
        network: `${network} ${recent}`,
        interfaces: `${network} ${day}`,
        // SystemSample counts a disk's reads and writes, not their bytes; StorageSample has the bytes, for each disk.
        storage: `SELECT average(readBytesPerSecond) AS diskRead, average(writeBytesPerSecond) AS diskWrite FROM StorageSample FACET hostname, device ${recent}`,
      });
      const { system, network: rates, interfaces, storage } = data.actor.account;
      return loads(
        { system: system.results, network: rates.results, interfaces: interfaces.results, storage: storage.results },
        from,
        known,
      );
    },
  };
}

export type NewRelic = ReturnType<typeof newrelic>;

/**
 * The rows as each machine's series, from `from`, after what is `known` of the day before them. A step New Relic has
 * nothing for keeps the figure known, and a machine with none left in its day is gone.
 *
 * A machine's network is that of its busiest interface over the day, which is the one to the internet: Docker's
 * bridges and Tailscale's interface carry traffic that also crosses it, so adding them up would count it twice. Its
 * disk is all of its disks added up: each is a device of its own, so nothing is counted twice.
 */
export function loads(rows: Rows, from: number, known: Map<string, Load> = new Map()): Map<string, Load> {
  const machines = new Map<string, Load>();
  const machine = (host: string) => {
    let load = machines.get(host);
    if (!load) {
      const before = known.get(host);
      const past = before ? (from - before.from) / step : 0;
      const day = (values: (number | null)[] = []) => Array.from({ length: steps }, (_, index) => values[index + past] ?? null);
      load = {
        from,
        step,
        cpu: day(before?.cpu),
        memory: day(before?.memory),
        memoryTotal: before?.memoryTotal ?? null,
        diskRead: day(before?.diskRead),
        diskWrite: day(before?.diskWrite),
        received: day(before?.received),
        sent: day(before?.sent),
      };
      machines.set(host, load);
    }
    return load;
  };
  for (const host of known.keys()) machine(host);

  /** A row's machine and step; null for one outside the day. */
  const place = (row: Step) => {
    const index = Math.floor((row.beginTimeSeconds - from) / step);
    return index >= 0 && index < steps ? { load: machine(hostOf(row)), index } : null;
  };

  /** The step each machine's memoryTotal is from, so the newest one wins whatever order the rows come in. */
  const totalAt = new Map<Load, number>();
  for (const row of rows.system) {
    const at = place(row);
    if (!at) continue;
    const { load, index } = at;
    load.cpu[index] = value(row, "cpu", 1) ?? load.cpu[index]!;
    load.memory[index] = value(row, "memory", 0) ?? load.memory[index]!;
    const total = value(row, "memoryTotal", 0);
    if (total !== null && index >= (totalAt.get(load) ?? -1)) {
      load.memoryTotal = total;
      totalAt.set(load, index);
    }
  }

  const busiest = new Map<string, { name: string; rate: number }>();
  for (const row of rows.interfaces) {
    const rate = (value(row, "received", 0) ?? 0) + (value(row, "sent", 0) ?? 0);
    if (rate >= (busiest.get(hostOf(row))?.rate ?? 0)) busiest.set(hostOf(row), { name: deviceOf(row), rate });
  }
  for (const row of rows.network) {
    const at = busiest.get(hostOf(row))?.name === deviceOf(row) ? place(row) : null;
    if (!at) continue;
    at.load.received[at.index] = value(row, "received", 0) ?? at.load.received[at.index]!;
    at.load.sent[at.index] = value(row, "sent", 0) ?? at.load.sent[at.index]!;
  }

  for (const field of ["diskRead", "diskWrite"] as const) {
    const sums = new Map<Load, Map<number, number>>();
    for (const row of rows.storage) {
      const at = place(row);
      const rate = value(row, field, 0);
      if (!at || rate === null) continue;
      const sum = sums.get(at.load) ?? new Map<number, number>();
      sums.set(at.load, sum.set(at.index, (sum.get(at.index) ?? 0) + rate));
    }
    for (const [load, sum] of sums) for (const [index, rate] of sum) load[field][index] = rate;
  }

  for (const [host, load] of machines) {
    const all = [load.cpu, load.memory, load.diskRead, load.diskWrite, load.received, load.sent];
    if (all.every((values) => values.every((one) => one === null))) machines.delete(host);
  }
  return machines;
}

/** A row's figure, to so many places; null when New Relic has none. */
function value(row: Row, field: string, places: number) {
  const raw = row[field];
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const scale = 10 ** places;
  return Math.round(raw * scale) / scale;
}

/** The interface or the disk a row is of. */
const deviceOf = (row: Row) => (Array.isArray(row.facet) ? (row.facet[1] ?? "") : "");

function hostOf(row: Row): string {
  const host = Array.isArray(row.facet) ? row.facet[0] : row.facet;
  return String(host ?? row.hostname ?? "").toLowerCase();
}
