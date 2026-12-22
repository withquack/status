import assert from "node:assert/strict";
import { test } from "node:test";
import { onRequestGet } from "../functions/index.ts";
import { answerOf } from "../src/components/status-answer.ts";
import { outagesOf, outagesOn, present, thirtyDays } from "../src/components/status-figures.ts";
import { pageOf, readingOf, written } from "../src/components/status-page.ts";
import { chartsOf, linesOf, spoken } from "../src/components/status-panel.ts";
import type { Check, Load, Machine, ServiceStatus } from "../src/data/status.ts";
import { kept } from "../src/keep.ts";

const minute = 60_000;
const now = Date.parse("2026-12-22T18:00:00Z");
/** As a server reads it, in UTC, so the words are the same wherever the tests run. */
const reader = { now, utc: true };

/** What a reader sees of some HTML. */
const text = (html: string) =>
  html
    .replace(/<\/(h2|h3|p|td|th|tr|span)>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(code))
    .replace(/\s+/g, " ")
    .trim();

const days = (uptime: Record<string, number> = {}, count = 30): Check["days"] =>
  Object.fromEntries(
    Array.from({ length: count }, (_, index) => {
      const date = new Date(now - (count - 1 - index) * 1440 * minute).toISOString().slice(0, 10);
      return [date, uptime[date] ?? 100];
    }),
  );
const check = (name: string, extra: Partial<Check> = {}): Check => ({
  name,
  state: "up",
  since: "2026-11-01T00:00:00Z",
  uptime: 100,
  days: days(),
  answers: { new_york: 35, frankfurt: 90 },
  outages: [],
  ...extra,
});
const load: Load = {
  from: "2026-12-21T18:00:00Z",
  step: 600,
  cpu: Array.from({ length: 144 }, (_, index) => index / 2),
  memory: Array.from({ length: 144 }, () => 441 * 1024 ** 2),
  memoryTotal: 899 * 1024 ** 2,
  received: Array.from({ length: 144 }, () => 125_000),
  sent: Array.from({ length: 144 }, () => 250_000),
  diskRead: Array.from({ length: 144 }, () => 0),
  diskWrite: Array.from({ length: 144 }, () => 2048),
};
/** A game node, checked on each of its two ports. */
const node = (name: string, state: Machine["state"] = "up", extra: Partial<Check> = {}): Machine => ({
  name,
  state,
  checks: ["Wings", "SFTP"].map((port) => check(port, { state, ...extra })),
  load,
});
const site = (name: string, state: Machine["state"] = "up", extra: Partial<Check> = {}): Machine => ({ name, state, checks: [check(name, { state, ...extra })], load: null });
const teal = (state: Machine["state"] = "up") => ({ ...node("teal", state), load });
const down = { since: "2026-12-22T03:12:20Z", outages: [{ start: "2026-12-22T03:12:20Z", end: null, maintenance: false }] };

const answer = (machines: Machine[], notice: ServiceStatus["notice"] = null, state = "2026-12-22T17:59:20Z"): ServiceStatus => ({
  updated: { state, history: state, load: state },
  notice,
  machines,
});
const rest = [node("greylag"), site("plane.quack.host"), site("vault.quack.host"), teal()];

/** Every state a reader can meet, as made-up answers of the API. */
const states = {
  up: answer([node("mallard"), ...rest]),
  "down, what customers rely on being up": answer([node("mallard"), ...rest.slice(0, 3), teal("down")]),
  "one machine down": answer([node("mallard", "down", down), ...rest]),
  "two machines down, together": answer([node("mallard", "down", down), node("greylag", "down", { ...down, since: "2026-12-22T03:14:00Z" }), node("brant"), ...rest.slice(1)]),
  "two machines down, a day apart": answer([node("mallard", "down", { ...down, since: "2026-12-21T02:00:00Z" }), node("greylag", "down", down), ...rest.slice(1)]),
  "a site down": answer([node("mallard"), node("greylag"), site("plane.quack.host", "down", down), site("vault.quack.host"), teal()]),
  "a machine and a site down": answer([node("mallard", "down", down), node("greylag"), site("plane.quack.host", "down", down), site("vault.quack.host"), teal()]),
  "everything down": answer([node("mallard", "down", down), node("greylag", "down", down), site("plane.quack.host", "down", down), site("vault.quack.host", "down", down), teal()]),
  "in maintenance": answer([node("mallard", "maintenance"), ...rest]),
  "not checked": answer([node("mallard", "paused"), ...rest]),
  "nothing checked": answer([node("mallard", "paused"), node("greylag", "paused"), teal()]),
  "back since the morning": answer([node("mallard", "up", { since: "2026-12-22T07:58:00Z", outages: [{ start: "2026-12-22T07:12:00Z", end: "2026-12-22T07:58:00Z", maintenance: false }] }), ...rest]),
  "last checked three hours ago": answer([node("mallard", "down", down), ...rest], null, "2026-12-22T15:00:00Z"),
  "without figures": null,
} satisfies Record<string, ServiceStatus | null>;

const said = (status: ServiceStatus | null, late = false) => {
  const { picture, ...words } = answerOf(status, reader, late);
  return [picture, ...Object.values(words).map(text)];
};

test("says in one line whether we are up, and which machine is down since when", () => {
  const lines = Object.fromEntries(Object.entries(states).map(([name, status]) => [name, said(status).slice(0, 2)]));
  assert.deepEqual(lines, {
    up: ["up", "Everything is up."],
    "down, what customers rely on being up": ["up", "Everything customers rely on is up."],
    "one machine down": ["down", "One machine is down: mallard, since 03:12 UTC."],
    "two machines down, together": ["down", "Two machines are down: mallard and greylag, since 03:12 UTC."],
    "two machines down, a day apart": ["down", "Two machines are down: mallard and greylag."],
    "a site down": ["down", "One site is down: plane.quack.host, since 03:12 UTC."],
    "a machine and a site down": ["down", "One machine and one site are down: mallard and plane.quack.host, since 03:12 UTC."],
    "everything down": ["down", "Everything is down, since 03:12 UTC."],
    "in maintenance": ["works", "One machine is in maintenance: mallard."],
    "not checked": ["up", "Everything is up but mallard, which is not checked right now."],
    "nothing checked": ["unseen", "Nothing is checked right now."],
    "back since the morning": ["up", "Everything is up."],
    "last checked three hours ago": ["unseen", "We can't tell right now."],
    "without figures": ["unseen", "We can't tell right now."],
  });
});

test("says when that was, and where to look when it is old", () => {
  const checked = (status: ServiceStatus | null, late?: boolean) => said(status, late)[2];
  assert.equal(checked(states.up), "Checked at 17:59 UTC.");
  assert.equal(checked(states.up, true), "Checked at 17:59 UTC. For anything newer, see HetrixTools' own page.");
  assert.equal(checked(states["last checked three hours ago"]), "Last checked at 15:00 UTC. For anything newer, see HetrixTools' own page.");
  assert.equal(checked(null), "The figures did not arrive. HetrixTools' own page has them too.");
});

test("a fault of ours says what it means, what is known and that nothing is asked", () => {
  const notice = (name: keyof typeof states) => said(states[name])[3];
  const ours = "We are on it. The fault is ours, and there is nothing for you to do.";
  const safe = "Backups are kept elsewhere, and are safe.";
  assert.equal(notice("up"), "");
  assert.equal(notice("one machine down"), `Nobody can join its servers until it is back ${ours} ${safe}`);
  assert.equal(notice("two machines down, together"), `Nobody can join their servers until they are back ${ours} ${safe}`);
  assert.equal(notice("two machines down, a day apart"), `Nobody can join a server until the machines are back ${ours} ${safe}`);
  assert.equal(notice("a site down"), `Servers run on without it ${ours}`);
  assert.equal(notice("a machine and a site down"), `Nobody can join the servers on mallard until it is back ${ours} ${safe}`);
  assert.equal(notice("everything down"), `Nobody can join a server until the machines are back ${ours} ${safe}`);
  assert.equal(notice("in maintenance"), `Its servers may restart There is nothing for you to do. ${safe}`);
  assert.equal(notice("back since the morning"), "mallard is up again, since 07:58 UTC It was down for 46 minutes, from 07:12 UTC, and its servers with it. The fault was ours.");
});

test("a notice from HetrixTools says what is known, and its title only when it says more than the line", () => {
  const notice = (title: string, body: string, machines = states["one machine down"].machines) =>
    said(answer(machines, { kind: "critical", title, body, affects: ["mallard"] }))[3];
  const rest = "The fault is ours, and there is nothing for you to do. Backups are kept elsewhere, and are safe.";
  assert.equal(notice("mallard is down", "Its network card is being replaced"), `Nobody can join its servers until it is back Its network card is being replaced. ${rest}`);
  assert.equal(notice("mallard's network card broke.", "Back by 05:00 UTC."), `mallard's network card broke Nobody can join its servers until it is back. Back by 05:00 UTC. ${rest}`);
  // Left up after the machine came back, it is over; about anything else, it stands as it was written.
  assert.equal(notice("mallard is down", "Its network card is being replaced.", states.up.machines), "");
  assert.equal(notice("Backups run late tonight", "By an <hour>.", states.up.machines), "Backups run late tonight By an <hour>. About mallard.");
});

test("an outage every check of a machine saw is one, and one that began since the last report counts", () => {
  const times = (from: string, to: string | null, maintenance = false) => ({ start: `2026-12-${from}:00Z`, end: to && `2026-12-${to}:00Z`, maintenance });
  const machine = (wings: Partial<Check>, sftp: Partial<Check>): Machine => ({ name: "mallard", state: "up", checks: [check("Wings", wings), check("SFTP", sftp)], load: null });
  assert.deepEqual(
    outagesOf(
      machine(
        { outages: [times("22T03:12", "22T03:58"), times("10T05:00", "10T05:10", true)] },
        { outages: [times("22T03:13", "22T03:57"), times("15T09:00", "15T09:02")] },
      ),
    ),
    [
      { ...times("22T03:12", "22T03:58"), only: [] },
      { ...times("15T09:00", "15T09:02"), only: ["SFTP"] },
      { ...times("10T05:00", "10T05:10", true), only: ["Wings"] },
    ],
  );
  // Down since the last report, and up again since the last report.
  const since = "2026-12-22T17:50:00Z";
  assert.deepEqual(outagesOf(machine({ state: "down", since }, {})), [{ start: since, end: null, maintenance: false, only: ["Wings"] }]);
  assert.deepEqual(outagesOf(machine({ since, outages: [times("22T17:40", null)] }, { since, outages: [times("22T17:40", null)] })), [
    { start: "2026-12-22T17:40:00Z", end: since, maintenance: false, only: [] },
  ]);
});

test("a day has its worst check's uptime, and its outages when it is read", () => {
  const machine: Machine = {
    name: "mallard",
    state: "up",
    checks: [
      check("Wings", { days: days({ "2026-12-21": 96.739 }), outages: [{ start: "2026-12-20T23:50:00Z", end: "2026-12-21T00:37:00Z", maintenance: false }] }),
      check("SFTP", { days: days({ "2026-12-21": 99.5 }, 3) }),
    ],
    load: null,
  };
  const month = thirtyDays(machine, now);
  assert.equal(month.length, 30);
  assert.deepEqual(month.at(-1), { date: "2026-12-22", uptime: 100 });
  assert.deepEqual(month.at(-2), { date: "2026-12-21", uptime: 96.739 });
  assert.deepEqual([19, 20, 21, 22].map((day) => outagesOn(machine, `2026-12-${day}`)), [0, 1, 1, 0]);
  const reading = readingOf(machine, month.at(-2)!, now);
  assert.deepEqual([reading.date, reading.figure].map(text), ["December 21", "96.73% , 1 outage"]);
  // Before the machine's first check there is nothing to say, and so in the year before.
  const fresh = { ...machine, checks: [check("Wings", { days: days({}, 3) })] };
  assert.equal(text(readingOf(fresh, thirtyDays(fresh, now)[0]!, now).figure), "No figures");
  assert.match(text(pageOf(answer([fresh]), reader).rows[0]!.words.uptime!), /^100% since December 20$/);
  assert.equal(text(readingOf(fresh, { date: "2025-12-30", uptime: null }, now).date), "December 30, 2025");
  // Nor does a machine just added claim a month without outages.
  const outages = (checks: Check[]) => text(pageOf(answer([{ ...machine, checks }]), reader).rows[0]!.words.outages!);
  assert.match(outages([check("Wings")]), /30 days None\.$/);
  assert.match(outages(fresh.checks), /30 days None since December 20\.$/);
  assert.match(outages([check("Wings", { days: {} })]), /30 days No figures yet\.$/);
});

test("a row says since when, and what is known once the checks have stopped", () => {
  const row = (status: ServiceStatus, name: string) => pageOf(status, reader).rows.find((one) => one.name === name)!;
  const words = (status: ServiceStatus, name: string) => ["state", "since", "uptime"].map((part) => text(row(status, name).words[part]!));
  assert.deepEqual(words(states.up, "mallard"), ["Up", "", "100% over 30 days"]);
  assert.deepEqual(words(states["one machine down"], "mallard"), ["Down", "Since 03:12 UTC", "100% over 30 days"]);
  assert.deepEqual(words(states["last checked three hours ago"], "mallard"), ["Was down", "", "100% over 30 days"]);
  assert.equal(row(states.up, "teal").developing, true);
  assert.equal(row(states.up, "mallard").developing, false);
  assert.match(text(row(states["one machine down"], "mallard").words.outages!), /Today, December 22, 03:12 UTC 14 hours 48 minutes so far$/);
  assert.match(text(row(states.up, "mallard").words.answers!), /From Answers in New York 35 ms Frankfurt 90 ms$/);
  assert.equal(row(states.up, "vault.quack.host").words.load, "");
});

test("a chart says its present figure, and nothing of now once its figures have ended", () => {
  const [processor, memory, network, disk] = chartsOf(load, now);
  assert.equal(spoken(processor!).replace(/\u00a0/g, " "), "Processor over the last 24 hours: now 71.5%, highest 71.5%.");
  assert.equal(spoken(memory!).replace(/\u00a0/g, " "), "Memory over the last 24 hours: now 441 MiB of 899 MiB, highest 441 MiB of 899 MiB.");
  assert.equal(spoken(network!).replace(/\u00a0/g, " "), "Network over the last 24 hours: In: now 1.0 Mbps, highest 1.0 Mbps; Out: now 2.0 Mbps, highest 2.0 Mbps.");
  assert.equal(spoken(disk!).replace(/\u00a0/g, " "), "Disk over the last 24 hours: Read: now 0 B/s, highest 0 B/s; Written: now 2.0 KiB/s, highest 2.0 KiB/s.");
  assert.equal(present([1, 2, null, null]), 2);
  assert.equal(present([1, ...Array.from({ length: 6 }, () => null)]), null);
  assert.equal(chartsOf(load, now)[0]!.ended, null);
  assert.equal(chartsOf(load, now + 3 * 60 * minute)[0]!.ended, "2026-12-22T18:00:00.000Z");
  // A step without a figure parts the line.
  const gap = { ...load, cpu: load.cpu.map((value, index) => (index === 70 ? null : value)) };
  assert.equal(linesOf(chartsOf(gap, now)[0]!).match(/<polyline/g)!.length, 2);
});

/** The page as it is built, with a place for each part and the patterns they come from. */
const built = `<head></head><h1>Is QuackHost up?</h1>${["answer", "checked", "notice", "used", "developing", "picture"].map((name) => `<div id="${name}"><!--${name}-->built<!--/${name}--></div>`).join("")}
<template data-of="row"><details id="%id%" data-machine="%name%"><b>%state%</b>%city%%country%</details></template>
${["up", "down", "works", "unseen"].map((name) => `<template data-of="${name}"><img src="/art/${name}.svg"></template>`).join("")}<!--figures--><!--/figures-->`;
/** D1 as the page's function reads it: in a session that the copy of it nearest the reader may answer. */
const near = (statement: object) => ({
  withSession(first: string) {
    assert.equal(first, "first-unconstrained");
    return { prepare: () => statement };
  },
});
const partOf = (page: string, name: string) => new RegExp(`<!--${name}-->([\\s\\S]*?)<!--/${name}-->`).exec(page)![1]!;

test("writes each part into its place in the page, and the figures for the script", () => {
  const figures = JSON.stringify(answer([...states["one machine down"].machines, site("</script><b>&\"%state%")]));
  const page = written(built, figures, now);
  assert.equal(text(partOf(page, "answer")), "One machine is down: mallard, since 03:12 UTC.");
  assert.equal(partOf(page, "picture"), '<img src="/art/down.svg">');
  assert.equal(partOf(page, "used").match(/<details/g)!.length, 5);
  assert.match(partOf(page, "developing"), /^<details id="teal" data-machine="teal"><b><span[^>]*>Up<\/span><\/b>Frankfurt, Germany<\/details>$/);
  // A name is text wherever it stands, and never a place of its own.
  assert.match(partOf(page, "used"), /<details id="-script-b-state-" data-machine="&#60;\/script&#62;&#60;b&#62;&#38;&#34;%state%">/);
  const script = /^<script type="application\/json" data-figures data-written="(\d+)">(.*)<\/script>$/.exec(partOf(page, "figures"))!;
  assert.equal(Number(script[1]), now);
  assert.deepEqual(JSON.parse(script[2]!), JSON.parse(figures));
  assert.ok(!script[2]!.includes("<"));
  assert.throws(() => written(built.replace("<!--notice-->", ""), figures, now), /no place for its notice/);
  assert.throws(() => written(built.replace('data-of="down"', 'data-of="gone"'), figures, now), /no template of its down/);
  assert.throws(() => written(built.replace("<h1>", "<h1><!--checked--><!--/checked-->"), figures, now), /its checked stands before the answer's/);
});

test("every number is on the line of what it counts", () => {
  for (const status of Object.values(states)) {
    const { rows, picture, ...parts } = pageOf(status, reader);
    for (const html of [...Object.values(parts), ...rows.flatMap((row) => Object.values(row.words))]) assert.equal(html, kept(html));
  }
});

test("the page is sent whole with its figures, and as it was built when they do not come", async (t) => {
  t.mock.method(console, "error", () => {});
  const headers = { "content-type": "text/html; charset=utf-8", etag: '"built"', "x-frame-options": "DENY" };
  const get = async (TALLY: unknown, status = 200) => {
    let asked: Headers | null = null;
    const response = await onRequestGet({
      request: new Request("https://status.quack.host/", { headers: { "if-none-match": '"built"', "accept-language": "en" } }),
      env: { TALLY },
      next: async (request: Request) => {
        asked = request.headers;
        return new Response(status === 200 ? built : null, { status, headers });
      },
    } as never);
    return { response, page: await response.text(), asked: asked! as Headers };
  };

  const figures = JSON.stringify({ ...states.up, updated: { ...states.up.updated, state: new Date().toISOString() } });
  const whole = await get(near({ first: async () => figures }));
  assert.equal(text(partOf(whole.page, "answer")), "Everything is up.");
  assert.equal(whole.response.headers.get("cache-control"), "no-cache");
  assert.equal(whole.response.headers.get("etag"), null);
  assert.equal(whole.response.headers.get("x-frame-options"), "DENY");
  // The file is asked for whole, whatever the browser has.
  assert.deepEqual([...whole.asked.keys()], ["accept-language"]);
  assert.equal((await get(near({ first: async () => null }), 304)).response.status, 304);

  const failures: Record<string, unknown> = {
    "no figures yet": near({ first: async () => null }),
    "D1 refuses": near({ first: async () => Promise.reject(new Error("D1_ERROR")) }),
    "D1 refuses before it is asked": {
      withSession() {
        throw new Error("D1_ERROR");
      },
    },
    "D1 does not answer": near({ first: () => new Promise(() => {}) }),
    "nonsense in D1": near({ first: async () => "{" }),
    "a deployment without D1": undefined,
  };
  await Promise.all(
    Object.entries(failures).map(async ([name, tally]) => {
      const { response, page } = await get(tally);
      assert.equal(response.status, 200, name);
      assert.equal(page, built, name);
      assert.equal(response.headers.get("etag"), null, name);
    }),
  );
});

test("a page filled in once serves the rest of its minute, until the figures change", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now });
  const writtenAt = async (figures: ServiceStatus) => {
    const response = await onRequestGet({
      request: new Request("https://status.quack.host/"),
      env: { TALLY: near({ first: async () => JSON.stringify(figures) }) },
      next: async () => new Response(built, { headers: { "content-type": "text/html; charset=utf-8" } }),
    } as never);
    return (Number(/data-written="(\d+)"/.exec(await response.text())![1]) - now) / 1000;
  };
  assert.equal(await writtenAt(states.up), 0);
  t.mock.timers.setTime(now + 50_000);
  assert.equal(await writtenAt(states.up), 0);
  assert.equal(await writtenAt(states["one machine down"]), 50);
  t.mock.timers.setTime(now + 61_000);
  assert.equal(await writtenAt(states["one machine down"]), 61);
});

test("the page starts before D1 has answered", async () => {
  let reply = (_: unknown) => {};
  const response = await onRequestGet({
    request: new Request("https://status.quack.host/"),
    env: { TALLY: near({ first: () => new Promise((done) => (reply = done)) }) },
    next: async () => new Response(built, { headers: { "content-type": "text/html; charset=utf-8" } }),
  } as never);
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  assert.equal((await reader.read()).value, built.slice(0, built.indexOf("<!--answer-->")));
  reply(JSON.stringify(states.up));
  assert.match((await reader.read()).value!, /^<!--answer-->[^]*<!--\/figures-->$/);
});
