import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { getPlatformProxy } from "wrangler";
import { onRequest } from "../functions/api/service-status.ts";
import { onRequest as onUp } from "../functions/up.ts";
import { hetrixtools, labelOf } from "../tally/hetrixtools.ts";
import { d1, type Env } from "../tally/index.ts";
import { loads, newrelic, step } from "../tally/newrelic.ts";
import { round, type Answer, type Options, type Part, type Store } from "../tally/round.ts";
import type { ServiceStatus } from "../tally/status.ts";

const minute = 60;
const day = 24 * 60 * minute;
/** On the minute, as a Cron Trigger starts a round. */
const start = Math.floor(Date.now() / 1000 / minute) * minute;

/** HetrixTools and New Relic as their docs say they answer, with addresses that must never reach a page. */
function upstream(now: () => number) {
  const calls: string[] = [];
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const page = (current: number, next: number | null) => ({
    total: 4,
    total_filtered: 4,
    returned: 2,
    pagination: { current, last: 2, previous: current > 1 ? current - 1 : null, next },
  });
  const monitor = (id: string, name: string, target: string | null, extra: object = {}) => ({
    id,
    name,
    type: "service",
    target,
    resolve_address: "203.0.113.7",
    resolve_address_info: { ASN: "AS24940", ISP: "Hetzner", City: "Helsinki", Region: "Uusimaa", Country: "FI" },
    uptime_status: "up",
    monitor_status: "active",
    last_status_change: start - 3 * day,
    uptime: "99.9876",
    ...extra,
  });

  const fetch: typeof globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    calls.push(`${init?.method ?? "GET"} ${url.host}${url.pathname}${url.search}`);

    if (url.host === "api.hetrixtools.com") {
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer hetrix-key");
      const path = url.pathname.replace("/v3", "");
      const pageNumber = Number(url.searchParams.get("page"));
      if (path === "/status-pages") {
        return json({
          status_pages: [
            { id: "b".repeat(32), name: "Blacklists", type: "blacklist", monitors: [] },
            {
              id: "e8b1f3172d6e054d8bf49a3e03ed5358",
              name: "QuackHost Service Status",
              type: "uptime",
              monitors: ["teal", "wings", "sftp", "vault", "landing"],
              announcement_type: "warning",
              announcement_title: "greylag is restarting",
              announcement_body: "Back in five minutes.",
              announcement_affected: ["sftp"],
            },
          ],
          meta: { pagination: { current: 1, last: 1, previous: null, next: null } },
        });
      }
      if (path === "/uptime-monitors") {
        // Two pages, to be sure every page is read. teal is checked as it is today, by a heartbeat named after it;
        // greylag, a game node to come, by its two ports at its address.
        return pageNumber === 1
          ? json({
              monitors: [
                monitor("teal", "teal", null, { type: "heartbeat" }),
                monitor("wings", "Wings", "greylag.quack.host", { port: 8080 }),
                monitor("hidden", "Not on the page", "198.51.100.9"),
              ],
              meta: page(1, 2),
            })
          : json({
              monitors: [
                monitor("sftp", "SFTP", "Greylag.quack.host", {
                  port: 2022,
                  uptime_status: "down",
                  monitor_status: "maint",
                }),
                monitor("vault", "vault.quack.host", "https://vault.quack.host/", { type: "website" }),
                monitor("landing", "quack.host", "https://quack.host", { type: "website", uptime_status: "down" }),
              ],
              meta: page(2, null),
            });
      }
      const report = /^\/uptime-monitors\/(\w+)\/report$/.exec(path);
      if (report) {
        assert.equal(url.searchParams.get("days"), "30");
        return json({
          timezone: "UTC+00:00",
          data: {
            "2026-12-02": {
              uptime: { percentage: 100, downtimes: 0 },
              response_time: { frankfurt: 21.6, warsaw: 30.2, new_york: 0 },
            },
            "2026-12-01": { uptime: { percentage: 99.3056, downtimes: 1 }, response_time: { frankfurt: 22.4 } },
          },
          summary: { uptime: { percentage: 99.9769, downtimes: 1 } },
          history: { "2026-12": { uptime: { percentage: 99.9 } }, "2026-11": { uptime: { percentage: 100 } } },
        });
      }
      const downtimes = /^\/uptime-monitors\/(\w+)\/downtimes$/.exec(path);
      if (downtimes) {
        assert.equal(Number(url.searchParams.get("start_after")), now() - 30 * day);
        if (downtimes[1] !== "wings") return new Response(null, { status: 204 });
        return json({
          downtimes: [
            { id: "d1", start: start - 2 * day, end: start - 2 * day + 600, maintenance: false },
            { id: "d2", start: start - 60, end: 0, maintenance: true },
          ],
          meta: { pagination: { current: 1, last: 1, previous: null, next: null } },
        });
      }
    }

    if (url.host === "api.newrelic.com") {
      assert.equal(new Headers(init?.headers).get("api-key"), "relic-key");
      const { variables } = JSON.parse(String(init?.body));
      assert.equal(variables.account, 1234567);
      // The last hours, step by step, and the day of each interface as one.
      const [since, until] = /SINCE (\d+) UNTIL (\d+) TIMESERIES 10 minutes LIMIT 100$/.exec(variables.system)!.slice(1).map(Number) as [number, number];
      assert.ok(since <= until - 3_600_000);
      for (const name of ["network", "storage"]) assert.ok(variables[name].endsWith(variables.system.slice(variables.system.indexOf("SINCE"))), variables[name]);
      assert.ok(variables.interfaces.endsWith(`FACET hostname, interfaceName SINCE ${until - day * 1000} UNTIL ${until} LIMIT 100`), variables.interfaces);
      const [first, newest] = [until / 1000 - 3600, until / 1000 - step];
      // prettier-ignore
      return json({
        data: {
          actor: {
            account: {
              system: {
                results: [
                  { beginTimeSeconds: first, endTimeSeconds: first + step, facet: "greylag", hostname: "greylag", cpu: 12.345, memory: 1_020_000_000.4, memoryTotal: 4_000_000_000 },
                  { beginTimeSeconds: newest, endTimeSeconds: newest + step, facet: "greylag", hostname: "greylag", cpu: 50, memory: 1_100_000_000, memoryTotal: 8_000_000_000 },
                  { beginTimeSeconds: first, endTimeSeconds: first + step, facet: "teal", hostname: "teal", cpu: 2, memory: 30 },
                  { beginTimeSeconds: first, endTimeSeconds: first + step, facet: "owners-laptop", hostname: "owners-laptop", cpu: 5, memory: 5 },
                ],
              },
              network: {
                results: [
                  { beginTimeSeconds: first, facet: ["greylag", "enp5s0"], received: 125000.4, sent: 250000 },
                  { beginTimeSeconds: first, facet: ["greylag", "pelican0"], received: 900000, sent: 900000 },
                ],
              },
              interfaces: {
                results: [
                  { facet: ["greylag", "enp5s0"], received: 125000.4, sent: 250000 },
                  { facet: ["greylag", "pelican0"], received: 1000, sent: 1000 },
                  { facet: ["greylag", "tailscale0"], received: 20, sent: 20 },
                ],
              },
              storage: {
                results: [
                  { beginTimeSeconds: first, facet: ["greylag", "/dev/sda2"], diskRead: 3, diskWrite: 30.6 },
                  { beginTimeSeconds: first, facet: ["greylag", "/dev/sdb"], diskRead: 2, diskWrite: 4 },
                ],
              },
            },
          },
        },
      });
    }

    throw new Error(`unexpected call: ${url}`);
  };

  return { fetch, calls };
}

/** D1 as the tally sees it, kept in memory. */
function memory() {
  const parts = new Map<string, Part>();
  let answer: Answer | null = null;
  const store: Store = {
    async read() {
      return new Map([...parts].map(([name, part]) => [name, { ...part }]));
    },
    async write(changes) {
      for (const [name, part] of changes.parts) parts.set(name, { ...part });
      for (const name of changes.gone) parts.delete(name);
      if (changes.answer) answer = changes.answer;
    },
  };
  return { store, parts, answer: () => answer };
}

/**
 * The tally with a clock of its own: each `run` is a round, and the clock then moves on a minute; `wait` moves it on.
 * `wrap` stands between the tally and the upstream APIs, to change what they answer.
 */
function tally(options: { wrap?: (fetch: typeof globalThis.fetch) => typeof globalThis.fetch } & Partial<Options> = {}) {
  let clock = start;
  const { fetch: working, calls } = upstream(() => clock);
  const fetch = options.wrap ? options.wrap(working) : working;
  const { store, parts, answer } = memory();
  const lines: string[] = [];
  return {
    calls,
    lines,
    parts,
    wait(seconds: number) {
      clock += seconds;
    },
    async run() {
      await round({
        hetrixtools: hetrixtools("hetrix-key", fetch),
        newrelic: newrelic("relic-key", "us", 1234567, fetch),
        store: options.store ?? store,
        now: () => clock,
        log: (line) => lines.push(line),
      });
      clock += minute;
    },
    answer: () => answer(),
    status: () => JSON.parse(answer()!.body) as ServiceStatus,
  };
}

/**
 * The rounds until everything is in the answer: the load and five checks' reports, one a round, and each in the answer
 * of the round after.
 */
const all = 7;

/** What each round asks for beyond the states: `load`, or a check whose report it is. */
const extras = (calls: string[]) => [
  ...calls.flatMap((call) => /\/uptime-monitors\/(\w+)\/report/.exec(call)?.[1] ?? []),
  ...calls.filter((call) => call.includes("newrelic")).map(() => "load"),
];

/** The function as Cloudflare Pages calls it. */
function ask(TALLY: D1Database, init?: RequestInit) {
  const request = new Request("https://status.quack.host/api/service-status", init);
  return onRequest({ request, env: { TALLY } } as unknown as Parameters<typeof onRequest>[0]);
}

/** D1 as the function sees it, holding `answer`. */
const holding = (answer: Answer | null) => ({ prepare: () => ({ first: async () => answer }) }) as unknown as D1Database;

test("the name in an address of ours", () => {
  assert.equal(labelOf("teal.quack.host"), "teal");
  assert.equal(labelOf("Teal.Quack.Host."), "teal");
  assert.equal(labelOf("teal.quack.host:2022"), "teal");
  assert.equal(labelOf("https://vault.quack.host/"), "vault");
  assert.equal(labelOf("https://quack.host"), null);
  assert.equal(labelOf("203.0.113.7"), null);
  assert.equal(labelOf("teal.example.com"), null);
  assert.equal(labelOf(null), null);
});

/** A day's steps from `from`, and what New Relic has for one of them. */
const from = 1_000_000 * step;
const at = (index: number, facet: string | string[], figures: Record<string, number | null>) => ({ beginTimeSeconds: from + index * step, facet, ...figures });
const nothing = { system: [], network: [], interfaces: [], storage: [] };

test("a machine’s network is its busiest interface’s over the day, and its disks are added up", () => {
  const teal = loads(
    {
      system: [at(143, "teal", { cpu: 1.26, memory: 2, memoryTotal: 4096 }), at(142, "teal", { cpu: 1, memory: 1, memoryTotal: 2048 })],
      network: [
        at(142, ["teal", "docker0"], { received: 900, sent: 900 }),
        at(142, ["teal", "eth0"], { received: 100, sent: 50 }),
        at(143, ["teal", "eth0"], { received: null, sent: 70.6 }),
        at(144, ["teal", "eth0"], { received: 999, sent: 999 }),
      ],
      interfaces: [
        { facet: ["teal", "docker0"], received: 10, sent: 10 },
        { facet: ["teal", "eth0"], received: 60, sent: 40 },
        { facet: ["teal", "tailscale0"], received: 30, sent: null },
      ],
      storage: [
        at(142, ["teal", "/dev/sda2"], { diskRead: 3, diskWrite: 30.6 }),
        at(142, ["teal", "/dev/sdb"], { diskRead: 2, diskWrite: null }),
      ],
    },
    from,
  ).get("teal")!;
  assert.equal(teal.cpu.length, 144);
  assert.deepEqual(teal.cpu.slice(-3), [null, 1, 1.3]);
  assert.equal(teal.memoryTotal, 4096, "the newest step’s total, though an older row comes after it");
  assert.deepEqual(teal.received.slice(-3), [null, 100, null], "a burst on a bridge is not the machine’s network");
  assert.deepEqual(teal.sent.slice(-3), [null, 50, 71], "a step past the day is dropped");
  assert.deepEqual(teal.diskRead.slice(-3), [null, 5, null]);
  assert.deepEqual(teal.diskWrite.slice(-3), [null, 31, null]);
});

test("the last hour goes at the end of the day known before", () => {
  const known = loads({ ...nothing, system: [at(0, "teal", { cpu: 1 }), at(142, "teal", { cpu: 2 }), at(143, "teal", { cpu: 3 }), at(143, "greylag", { cpu: 9 })] }, from);
  // Half an hour later: a step New Relic has nothing for now keeps what it had, and one it has anew is the newer.
  const later = loads({ ...nothing, system: [at(142, "teal", { cpu: null }), at(143, "teal", { cpu: 4 }), at(146, "teal", { cpu: 5 })] }, from + 3 * step, known);
  const teal = later.get("teal")!;
  assert.equal(teal.from, from + 3 * step);
  assert.equal(teal.cpu.length, 144);
  assert.deepEqual(teal.cpu.slice(138), [null, 2, 4, null, null, 5]);
  assert.equal(teal.cpu[0], null, "what is over a day old is gone");
  // A machine that sends nothing keeps its day as it passes, and is gone once it has.
  assert.equal(later.get("greylag")!.cpu[140], 9);
  assert.equal(loads(nothing, from + 143 * step, known).get("greylag")!.cpu[0], 9);
  assert.equal(loads(nothing, from + 144 * step, known).size, 0);
});

test("asks New Relic for the last hour, and for what it missed while out of reach, up to six", async () => {
  const until = from + 144 * step;
  /** The minutes asked for, step by step and as one, when the day known ended so many minutes ago. */
  const asked = async (ago?: number) => {
    let minutes: string[] = [];
    const teal = loads({ ...nothing, system: [at(143, "teal", { cpu: 1 })] }, from).get("teal")!;
    const { load } = newrelic("relic-key", "us", 1, async (_input, init) => {
      const { system, interfaces } = JSON.parse(String(init!.body)).variables;
      minutes = [system, interfaces].map((query) => {
        const [since, end] = /SINCE (\d+) UNTIL (\d+)/.exec(query)!.slice(1).map((time) => (until - Number(time) / 1000) / minute);
        return `${since} to ${end} ago`;
      });
      return Response.json({ data: { actor: { account: Object.fromEntries(Object.keys(nothing).map((name) => [name, { results: [] }])) } } });
    });
    await load(new Map(ago === undefined ? [] : [["teal", { ...teal, from: from - ago * minute }]]), (until + 90) * 1000);
    return minutes;
  };
  assert.deepEqual(await asked(10), ["60 to 0 ago", "1440 to 0 ago"], "a round after the last");
  assert.deepEqual(await asked(0), ["60 to 0 ago", "1440 to 0 ago"], "again in the same ten minutes");
  assert.deepEqual(await asked(60), ["110 to 0 ago", "1440 to 0 ago"], "out of reach for an hour: that hour, and what is always asked for again before it");
  assert.deepEqual(await asked(2 * 24 * 60), ["360 to 0 ago", "1440 to 0 ago"], "for two days");
  assert.deepEqual(await asked(), ["360 to 0 ago", "1440 to 0 ago"], "never yet");
});

test("answers with every check on the status page, grouped by machine, with each machine’s load", async () => {
  const { run, status, calls, lines } = tally();
  for (let rounds = 0; rounds < all; rounds++) await run();
  const answer = status();

  assert.deepEqual(lines, []);
  assert.ok(answer.updated.state && answer.updated.history && answer.updated.load);
  assert.deepEqual(answer.notice, {
    kind: "warning",
    title: "greylag is restarting",
    body: "Back in five minutes.",
    affects: ["greylag"],
  });
  assert.deepEqual(
    answer.machines.map((machine) => [machine.name, machine.state, machine.checks.map((check) => check.name)]),
    [
      ["teal", "up", ["teal"]],
      ["greylag", "maintenance", ["Wings", "SFTP"]],
      ["vault.quack.host", "up", ["vault.quack.host"]],
      ["quack.host", "down", ["quack.host"]],
    ],
  );

  const [teal, greylag, vault, landing] = answer.machines;
  assert.equal(teal!.load!.cpu[138], 2, "teal’s check is named after it");
  const wings = greylag!.checks[0]!;
  assert.equal(wings.uptime, 99.9769);
  assert.equal(wings.since, new Date((start - 3 * day) * 1000).toISOString().replace(".000", ""));
  assert.deepEqual(wings.days, { "2026-12-01": 99.3056, "2026-12-02": 100 });
  assert.deepEqual(wings.answers, { frankfurt: 22, warsaw: 30 }, "on average, and nothing from where it was not timed");
  assert.deepEqual(
    wings.outages.map((outage) => [outage.end === null, outage.maintenance]),
    [
      [true, true],
      [false, false],
    ],
    "newest first, and an outage still going has no end",
  );
  assert.deepEqual(greylag!.checks[1]!.outages, [], "a 204 from HetrixTools is no outages");

  const load = greylag!.load!;
  assert.equal(load.step, 600);
  assert.deepEqual(load.cpu.slice(137), [null, 12.3, null, null, null, null, 50], "the hour ends the day");
  assert.equal(load.diskRead[138], 5, "every disk of a machine, added up");
  assert.equal(load.diskWrite[138], 35, "disk in whole bytes a second");
  assert.equal(load.memory[138], 1_020_000_000, "memory in whole bytes");
  assert.equal(load.memoryTotal, 8_000_000_000, "the newest step’s total");
  assert.equal(load.received[138], 125000);
  assert.equal(load.sent[138], 250000);
  assert.equal(vault!.load, null, "vault.quack.host is a site, and New Relic has no machine called vault");
  assert.equal(landing!.load, null);

  // Both pages of checks were read, and New Relic was asked once.
  assert.ok(calls.some((call) => call.includes("/uptime-monitors?per_page=200&page=2")));
  assert.equal(calls.filter((call) => call.startsWith("POST api.newrelic.com")).length, 1);
});

test("checks of one name are together before New Relic has their machine", async () => {
  const { run, status } = tally({
    wrap: (working) => async (input, init) => {
      if (String(input).includes("newrelic")) return new Response(null, { status: 403 });
      const response = await working(input, init);
      if (!String(input).includes("/uptime-monitors?")) return response;
      const body = (await response.json()) as { monitors: { id: string; name: string }[] };
      for (const monitor of body.monitors) monitor.name = { wings: "Greylag", sftp: "greylag" }[monitor.id] ?? monitor.name;
      return Response.json(body);
    },
  });
  await run();
  assert.deepEqual(
    status().machines.map((machine) => [machine.name, machine.state, machine.checks.length, machine.load]),
    [
      ["teal", "up", 1, null],
      ["Greylag", "maintenance", 2, null],
      ["vault.quack.host", "up", 1, null],
      ["quack.host", "down", 1, null],
    ],
  );
});

test("keeps what the Client Portal reads", async () => {
  const { run, answer } = tally();
  for (let rounds = 0; rounds < all; rounds++) await run();
  // As fare's Machines.php does, which takes a field that is gone for nothing being wrong: the machine a server is on by
  // its name, down or in maintenance since the first of its checks was, and the notice about it.
  const read = JSON.parse(answer()!.body);
  const trouble = (name: string) => {
    const machine = read.machines.find((one: { name: string }) => one.name === name);
    const since = machine.checks
      .filter((check: { state: string }) => check.state === machine.state)
      .map((check: { since: string }) => check.since)
      .sort()[0];
    return [machine.state, Date.parse(since) / 1000, read.notice.affects.includes(name)];
  };
  assert.deepEqual(trouble("greylag"), ["maintenance", start - 3 * day, true]);
  assert.deepEqual(trouble("quack.host"), ["down", start - 3 * day, false]);
  assert.equal(Date.parse(read.updated.state) / 1000, start + (all - 1) * minute, "and how old it is");
  assert.deepEqual(Object.keys(read.notice), ["kind", "title", "body", "affects"]);
});

test("never hands on an address, a target, a city or a check not on the status page", async () => {
  const { run, answer } = tally();
  for (let rounds = 0; rounds < all; rounds++) await run();
  const body = answer()!.body;
  for (const secret of [
    "203.0.113.7",
    "198.51.100.9",
    "Helsinki",
    "Hetzner",
    "quack.host:",
    "greylag.quack.host",
    "https://",
    "Not on the page",
    "owners-laptop",
    "enp5s0",
  ]) {
    assert.ok(!body.includes(secret), `the answer contains ${secret}`);
  }
});

test("asks for one thing a round beyond the states, each every ten minutes", async () => {
  const { run, calls } = tally();
  const rounds: string[][] = [];
  for (let count = 0; count < 13; count++) {
    const before = calls.length;
    await run();
    rounds.push(calls.slice(before));
  }
  assert.deepEqual(
    rounds.map(extras),
    [["load"], ["teal"], ["wings"], ["sftp"], ["vault"], ["landing"], [], [], [], [], ["load"], ["teal"], ["wings"]],
  );
  // The states take 3 here, as the checks are on two pages.
  for (const round of rounds) assert.ok(round.length <= 5, String(round));
});

test("a check that has gone up or down is asked about first, and once more", async () => {
  /** When vault last went up or down, by the clock of the round. */
  let turned: ((now: number) => number) | null = null;
  let now = start;
  const { run, calls } = tally({
    wrap: (working) => async (input, init) => {
      const response = await working(input, init);
      if (!turned || !String(input).includes("/uptime-monitors?")) return response;
      const body = (await response.json()) as { monitors: { id: string; last_status_change: number }[] };
      for (const monitor of body.monitors) if (monitor.id === "vault") monitor.last_status_change = turned(now);
      return Response.json(body);
    },
  });
  const next = async (rounds: number) => {
    const asked: string[] = [];
    for (let count = 0; count < rounds; count++) {
      const before = calls.length;
      await run();
      now += minute;
      asked.push(extras(calls.slice(before)).join() || "nothing");
    }
    return asked.join(", ");
  };
  await next(all);
  const at = now - 20;
  turned = () => at;
  assert.equal(await next(5), "vault, nothing, vault, load, teal", "the second time HetrixTools has had a minute to end the outage");
  // One that comes and goes every minute leaves the rest every other round.
  turned = (now) => now - 20;
  assert.equal(await next(6), "vault, wings, vault, sftp, vault, landing");
});

test("the states are in place before anything else is asked for", async () => {
  const { store } = memory();
  const events: string[] = [];
  const { run } = tally({
    store: {
      read: store.read,
      async write(changes) {
        events.push(`writes ${[...changes.parts.keys()].sort().join(", ")}${changes.answer ? " and the answer" : ""}`);
        await store.write(changes);
      },
    },
    wrap: (working) => (input, init) => {
      events.push(`asks ${new URL(String(input)).pathname}`);
      return working(input, init);
    },
  });
  await run();
  const written = events.indexOf("writes load, state and the answer");
  assert.ok(written > 0, events.join("\n"));
  assert.ok(events.slice(0, written).every((event) => /^asks \S*\/(status-pages|uptime-monitors)$/.test(event)), events.join("\n"));
  assert.equal(events.at(-1), "writes load");
  // Then the reports, one a round, until none is due.
  events.length = 0;
  for (let rounds = 1; rounds < all; rounds++) await run();
  const reports = ["teal", "wings", "sftp", "vault", "landing"].map((id) => `writes report ${id}, state and the answer; writes report ${id}`);
  assert.equal(events.filter((event) => event.startsWith("writes")).join("; "), [...reports, "writes state and the answer"].join("; "));
});

test("a round ended while it asks for one thing leaves the next ones to the rest", async () => {
  // New Relic never answers, and Cloudflare ends the round there.
  let end = () => {};
  const ended = new Promise<void>((done) => (end = done));
  const { run, wait, calls, status } = tally({
    wrap: (working) => (input, init) => (String(input).includes("newrelic") ? new Promise(end) : working(input, init)),
  });
  await Promise.race([run(), ended]);
  assert.equal(status().machines.length, 5, "the states are in place");
  const before = calls.length;
  wait(minute);
  await run();
  await run();
  assert.deepEqual(extras(calls.slice(before)), ["teal", "wings"]);
});

test("forgets the report of a check taken off the status page, and any part no round keeps", async () => {
  let dropped = false;
  const { run, parts, status } = tally({ wrap: (fetch) => without("landing", () => dropped, fetch) });
  parts.set("rows", { tried: start, at: start, value: "{}" });
  for (let rounds = 0; rounds < all; rounds++) await run();
  assert.ok(parts.has("report landing"));
  assert.ok(!parts.has("rows"));
  dropped = true;
  await run();
  assert.ok(!parts.has("report landing"));
  assert.ok(parts.has("report teal") && parts.has("state") && parts.has("load"));
  assert.deepEqual(
    status().machines.map((machine) => machine.name),
    ["teal", "greylag", "vault.quack.host"],
  );
});

test("keeps the last good figures when a part fails, and asks again only when it is next due", async () => {
  let broken = false;
  // What was asked while both APIs refuse.
  const failing: string[] = [];
  const { run, wait, status, lines } = tally({
    wrap: (working) => async (input, init) => {
      if (!broken) return working(input, init);
      failing.push(String(input));
      return new Response('{"status":"too_many_requests"}', {
        status: 429,
        headers: { "ratelimit-reset-user": String(start + 60) },
      });
    },
  });
  for (let rounds = 0; rounds < all; rounds++) await run();
  const good = status();

  broken = true;
  // Ten minutes on, so everything is due; then ten minutes of rounds, one a minute.
  wait(10 * minute);
  for (let rounds = 0; rounds < 11; rounds++) await run();

  assert.deepEqual(status(), good, "failed rounds change nothing, not even when the figures are from");
  assert.ok(good.machines[0]!.load, "teal keeps its load while New Relic refuses");
  assert.ok(lines.some((line) => /^state: HetrixTools \/\S+: 429, rate limited until \d{4}-/.test(line)), lines.join("\n"));
  assert.ok(lines.some((line) => line === "load: New Relic: 429"), lines.join("\n"));
  assert.equal(failing.filter((call) => call.includes("/status-pages")).length, 11, "the states every round");
  assert.equal(failing.filter((call) => call.includes("/report")).length, 0, "a rate limit stops the round");
  assert.equal(failing.filter((call) => call.includes("newrelic")).length, 2, "New Relic is asked every ten minutes");
});

test("an answer in a shape we do not know fails its part alone", async () => {
  let broken: RegExp | null = null;
  const { run, wait, status, lines } = tally({
    wrap: (working) => async (input, init) => {
      const response = await working(input, init);
      if (!broken?.test(String(input))) return response;
      return String(input).includes("/downtimes")
        ? Response.json({ downtimes: [{ id: "d1", started_at: "2026-12-01T12:00:00Z" }] })
        : Response.json({ status: "ok" });
    },
  });
  for (let rounds = 0; rounds < all; rounds++) await run();
  const good = status();

  broken = /uptime-monitors\?/;
  await run();
  assert.deepEqual(status(), good, "no list of checks is not a list with none in it");
  assert.deepEqual(lines, ["state: HetrixTools /uptime-monitors: an answer with no monitors"]);

  // The load is due first, then teal's report.
  broken = /\/downtimes/;
  wait(10 * minute);
  for (let rounds = 0; rounds < 3; rounds++) await run();
  const checks = (from: ServiceStatus) => from.machines.map((machine) => machine.checks);
  assert.deepEqual(checks(status()), checks(good), "the last good histories stay");
  assert.ok(status().updated.state! > good.updated.state!, "and the states go on being checked");
  assert.match(lines[1]!, /^report of teal: HetrixTools: undefined is not a time in seconds$/);
});

test("a machine down for over a day, which New Relic no longer has, keeps its checks and its last load", async () => {
  let silent = false;
  const { run, wait, status } = tally({
    wrap: (working) => async (input, init) => {
      const response = await working(input, init);
      if (!silent || !String(input).includes("newrelic")) return response;
      const body = (await response.json()) as { data: { actor: { account: Record<string, { results: { facet: string | string[] }[] }> } } };
      for (const answer of Object.values(body.data.actor.account)) {
        answer.results = answer.results.filter((row) => ![row.facet].flat().includes("greylag"));
      }
      return Response.json(body);
    },
  });
  for (let rounds = 0; rounds < all; rounds++) await run();
  const before = status().machines[1]!;

  silent = true;
  wait(day);
  for (let rounds = 0; rounds < 12; rounds++) await run();
  const [teal, greylag, ...sites] = status().machines;
  assert.equal(greylag!.name, "greylag");
  assert.deepEqual(greylag!.checks.map((check) => check.name), ["Wings", "SFTP"]);
  assert.deepEqual(greylag!.load, before.load, "from when it last sent any");
  assert.ok(teal!.load!.from > greylag!.load!.from);
  assert.equal(sites.length, 2);
});

test("speaks HTTP as a browser on status.quack.host needs", async () => {
  const early = await ask(holding(null));
  assert.equal(early.status, 503);
  assert.equal(early.headers.get("retry-after"), "60");

  const { run, answer } = tally();
  await run();
  await run();
  const db = holding(answer());
  const response = await ask(db);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "application/json; charset=utf-8");
  assert.equal(response.headers.get("cache-control"), "no-cache");
  assert.equal(response.headers.get("access-control-allow-origin"), null, "read from its own site only");
  const etag = response.headers.get("etag")!;
  assert.match(etag, /^W\/"[0-9a-f]{32}"$/);
  assert.equal(((await response.json()) as ServiceStatus).machines.length, 4);

  const again = await ask(db, { headers: { "if-none-match": etag } });
  assert.equal(again.status, 304);
  assert.equal(await again.text(), "");

  const head = await ask(db, { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");

  const post = await ask(db, { method: "POST" });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get("allow"), "GET, HEAD");
});

test("says at /up whether the figures still come", async () => {
  const up = async (answer: Answer | null) => {
    const response = await onUp({ env: { TALLY: holding(answer) } } as unknown as Parameters<typeof onUp>[0]);
    assert.equal(response.headers.get("cache-control"), "no-store");
    return [response.status, await response.text()];
  };
  assert.deepEqual(await up(null), [503, "no figures yet\n"]);
  const { run, answer, status } = tally();
  await run();
  assert.deepEqual(await up(answer()), [200, "up\n"]);
  // A machine being down is not the page's fault, and is told by its own check; the tally having stopped is.
  assert.ok(status().machines.some((machine) => machine.state === "down"));
  const old = status();
  old.updated.state = new Date(Date.now() - 6 * minute * 1000).toISOString();
  assert.deepEqual(await up({ etag: "", body: JSON.stringify(old) }), [503, `no figures since ${old.updated.state}\n`]);
});

test("keeps its figures in D1, and the function reads the answer from there", async (t) => {
  // D1 as Cloudflare runs it, on this computer, with the tables from the migrations.
  const proxy = await getPlatformProxy<Env>({ configPath: "tally/wrangler.toml", persist: false });
  t.after(() => proxy.dispose());
  const db = proxy.env.TALLY;
  const sql = readFileSync("tally/migrations/0001_figures.sql", "utf8").replace(/^\s*--.*$/gm, "");
  await db.batch(sql.split(";").filter((statement) => statement.trim()).map((statement) => db.prepare(statement)));

  let dropped = false;
  const { run } = tally({ store: d1(db), wrap: (fetch) => without("landing", () => dropped, fetch) });
  for (let rounds = 0; rounds < all; rounds++) await run();

  const response = await ask(db);
  assert.equal(response.status, 200);
  const answer = (await response.json()) as ServiceStatus;
  assert.equal(answer.machines.length, 4);
  assert.ok(answer.updated.history && answer.updated.load);
  const { results } = await db.prepare("SELECT part FROM figures ORDER BY part").all<{ part: string }>();
  assert.deepEqual(
    results.map((row) => row.part),
    ["load", "report landing", "report sftp", "report teal", "report vault", "report wings", "state"],
  );

  dropped = true;
  await run();
  assert.equal((await db.prepare("SELECT count(*) AS n FROM figures WHERE part = 'report landing'").first("n")), 0);
  assert.equal((await db.prepare("SELECT count(*) AS n FROM answer").first("n")), 1, "one answer, put in place");
  assert.equal(((await (await ask(db)).json()) as ServiceStatus).machines.length, 3);

  // A round that slow APIs held up, ending after the one started behind it.
  const store = d1(db);
  const state = async () => (await store.read()).get("state")!.value;
  const ends = (tried: number, words: string) =>
    store.write({ parts: new Map([["state", { tried, at: tried, value: words }]]), gone: [], answer: { etag: words, body: words } });
  const later = start + day;
  await ends(later, "newer");
  await ends(later - minute, "older");
  assert.deepEqual([await state(), await (await ask(db)).text()], ["newer", "newer"]);
  await ends(later + minute, "newest");
  assert.deepEqual([await state(), await (await ask(db)).text()], ["newest", "newest"]);
});

/** HetrixTools' status page without one check while `gone` says so, as when it is taken off in HetrixTools. */
function without(id: string, gone: () => boolean, fetch: typeof globalThis.fetch): typeof globalThis.fetch {
  return async (input, init) => {
    const response = await fetch(input, init);
    if (!gone() || !String(input).includes("/status-pages")) return response;
    const body = (await response.json()) as { status_pages: { monitors: string[] }[] };
    for (const page of body.status_pages) page.monitors = page.monitors.filter((check) => check !== id);
    return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
  };
}
