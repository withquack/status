/**
 * Service Status in the reader's browser. The page comes with its figures
 * in it (status-page.ts), and this:
 *
 * - asks for them again every minute while the page is in view, as often as
 *   the tally does, and writes what has changed where it stands;
 * - reads a day of a machine's 30, or a moment of its last 24 hours, under
 *   the pointer, a finger or the arrow keys;
 * - searches the list.
 *
 * Nothing in sight moves (design.md, Principles). A part that gets shorter
 * keeps its height, and one that would push what is being read waits until
 * the page is out of sight. The answer is not held back, as it is what the
 * reader waits for, nor is a notice where one stood. A part the reader is
 * in, with the keyboard, the pointer or words they have marked, is left
 * alone until they are out of it.
 */
import { statusApi, type Load, type ServiceStatus } from "../data/status";
import type { Picture } from "./status-answer";
import { present, thirtyDays } from "./status-figures";
import { fill, pageOf, readingOf, type Row } from "./status-page";
import { chartsOf, height, linesOf, reading, spoken } from "./status-panel";
import { minute, moment, type Reader } from "./status-words";

const all = <T extends HTMLElement = HTMLElement>(selector: string, within: ParentNode = document) => [
  ...within.querySelectorAll<T>(selector),
];
const one = <T extends HTMLElement = HTMLElement>(selector: string, within: ParentNode = document) =>
  within.querySelector<T>(selector)!;
/** A part of the page, or of a row, by its name. */
const part = (name: string, within?: ParentNode) => one(`[data-part="${name}"]`, within);

const root = one("[data-status]");
const pattern = one<HTMLTemplateElement>('template[data-of="row"]').innerHTML;
const rowOf = (name: string) => one<HTMLDetailsElement>(`details[data-machine="${CSS.escape(name)}"]`);

/** The row the page's address names, as #teal does; null for none, or an address that cannot be read. */
const named = () => {
  try {
    const row = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    return row instanceof HTMLDetailsElement && row.dataset.machine ? row : null;
  } catch {
    return null;
  }
};

const figures = document.querySelector<HTMLElement>("[data-figures]");
let status = JSON.parse(figures?.textContent ?? "null") as ServiceStatus | null;
/** When the page was written, by the server's clock: long ago, for one the browser kept and has opened again. */
const written = Number(figures?.dataset.written);
/** How far the reader's clock is ahead of the server's, so a wrong one never makes new figures old. */
let ahead = 0;
/**
 * Whether the last ask got no answer, and when it was. The page is as good as one when it comes with figures; with ones
 * a round of the tally should have renewed, from a copy of D1 that is behind, it asks at once.
 */
let late = false;
let asked = status && written - Date.parse(status.updated.state ?? "") < 2 * minute ? Math.min(Date.now(), written) : 0;
/** Whether that ask reached no one at all. */
let lost = false;

const reader = (): Reader => ({ now: Date.now() - ahead, utc: false });
const machineOf = (row: HTMLElement) => status?.machines.find((machine) => machine.name === row.dataset.machine);
/** The load a row's charts were written from: an earlier one than its machine has now, while that waits to be written. */
const drawn = new WeakMap<HTMLElement, Load>();

/* ---------------------------------------------------------------------
 * Writing what has changed
 * ------------------------------------------------------------------- */

/** The parts of a row that change, and those of them whose height does. */
const parts = ["state", "days", "summary", "since", "uptime", "outages", "answers", "load"];
const flowing = ["outages", "answers", "load"];

/** What each part of the page says, by its name, a row's after its machine's: at first what was written into it. */
const said = new Map<string, string>();
let picture: Picture | null = null;
if (status) {
  const page = pageOf(status, { now: written, utc: false });
  picture = page.picture;
  for (const name of ["answer", "checked", "notice"] as const) said.set(name, page[name]);
  for (const row of page.rows) remember(row);
}

function remember(row: Row) {
  for (const name of parts) said.set(`${row.name} ${name}`, row.words[name]!);
}

/** Whether something has yet to be written, as it would have moved what is in sight or the reader was in it. */
let waits = false;

/** What is in sight, and how far down. Of a page that is itself out of sight, nothing is. */
const inSight = () =>
  document.hidden
    ? []
    : all("main :is(h1, h2, h3, summary, figure, tr, [data-part]), footer").flatMap((element) => {
        const box = element.getBoundingClientRect();
        return box.height && box.bottom > 48 && box.top < innerHeight ? [{ element, top: box.top }] : [];
      });

const moved = (seen: ReturnType<typeof inSight>) =>
  seen.some(({ element, top }) => element.isConnected && Math.abs(element.getBoundingClientRect().top - top) > 0.5);

/** Whether the reader is in a part. */
function busy(old: HTMLElement) {
  const marked = getSelection();
  return (
    old.contains(document.activeElement) ||
    (reads !== null && reads.row.contains(old) && (reads.of === "days" ? ["days", "since", "uptime"] : ["load"]).includes(old.dataset.part!)) ||
    Boolean(marked && !marked.isCollapsed && marked.containsNode(old, true))
  );
}

function write(key: string, html: string, old: HTMLElement, flows = false) {
  if (said.get(key) === html) return;
  if (busy(old)) {
    waits = true;
    return;
  }
  const before = [...old.childNodes];
  const room = old.style.minHeight;
  const tall = old.offsetHeight;
  const seen = flows && !(key === "notice" && said.get(key)) ? inSight() : [];
  old.innerHTML = html;
  if (flows && !document.hidden && old.offsetHeight < tall) old.style.minHeight = `${tall}px`;
  if (moved(seen)) {
    old.style.minHeight = room;
    old.replaceChildren(...before);
    waits = true;
    return;
  }
  said.set(key, html);
}

/** The rows, each in its place in its list: one more, one fewer or in another order, as the tally has them. */
function arrange(rows: Row[], first: boolean) {
  for (const list of all("[data-list]")) {
    const wanted = rows.filter((row) => row.developing === (list.dataset.list === "developing"));
    const standing = [...list.children] as HTMLElement[];
    if (wanted.map((row) => row.name).join() === standing.map((row) => row.dataset.machine).join()) continue;
    if (list.contains(document.activeElement)) {
      waits = true;
      continue;
    }
    const made = new Set<Row>();
    const seen = first ? [] : inSight();
    list.replaceChildren(
      ...wanted.map((row) => {
        const old = standing.find((element) => element.dataset.machine === row.name);
        if (old) return old;
        made.add(row);
        const template = document.createElement("template");
        template.innerHTML = fill(pattern, row);
        return template.content.firstElementChild!;
      }),
    );
    if (moved(seen)) {
      list.replaceChildren(...standing);
      waits = true;
      continue;
    }
    for (const row of made) {
      remember(row);
      const element = rowOf(row.name);
      if (element === named()) element.open = true;
      ready(element);
    }
  }
}

/** A page sent without its figures kept the list a window's height (status-list.astro), which its rows seldom need. */
function settle() {
  const room = root.style.minHeight;
  if (!room) return;
  const seen = inSight();
  root.style.minHeight = "";
  if (!moved(seen)) return;
  root.style.minHeight = room;
  waits = true;
}

/** The picture of the state, once it has loaded, so the old one stands until then. It is in the hour the page opened in (art/night.astro). */
async function paint(name: Picture) {
  if (name === picture) return;
  picture = name;
  const box = part("picture");
  const next = one<HTMLTemplateElement>(`template[data-of="${name}"]`).content.firstElementChild!.cloneNode(true) as HTMLImageElement;
  if (all<HTMLImageElement>("img").some((image) => image.src.endsWith("#night"))) next.src += "#night";
  if (box.offsetParent) {
    next.loading = "eager";
    await next.decode().catch(() => {});
  }
  if (picture === name) box.replaceChildren(next);
}

/** Whether something was down and nothing has said we are up since: work on it may come between, or asks that fail. */
let awaited = picture === "down";

function draw() {
  const first = !said.size;
  const page = pageOf(status, reader(), late);
  waits = false;
  // For whoever left the page open behind another to see when we are up again: its tab says so.
  if (document.hidden && awaited && page.picture === "up") document.title = `Up again: ${title}`;
  if (page.picture === "down" || page.picture === "up") awaited = page.picture === "down";
  write("answer", page.answer, part("answer"));
  write("checked", page.checked, part("checked"));
  write("notice", page.notice, part("notice"), !first);
  void paint(page.picture);
  arrange(page.rows, first);
  if (page.rows.length) settle();
  for (const row of page.rows) {
    const element = rowOf(row.name);
    if (!element) continue;
    for (const name of parts) write(`${row.name} ${name}`, row.words[name]!, part(name, element), element.open && flowing.includes(name));
    // The charts' lines go with the figures and the scale beside them, so when those wait, they do.
    if (said.get(`${row.name} load`) === row.words.load) ready(element);
  }
  find();
}

/* ---------------------------------------------------------------------
 * Asking again
 * ------------------------------------------------------------------- */

const title = document.title;
// Astro's dev server answers only paths that end in a slash (trailingSlash, astro.config.mjs), and passes this one on
// without it.
const api = import.meta.env.DEV ? `${statusApi}/` : statusApi;

async function ask() {
  asked = Date.now();
  lost = false;
  try {
    const response = await fetch(api);
    if (!response.ok) throw new Error(`${response.status}`);
    status = (await response.json()) as ServiceStatus;
    const theirs = Date.parse(response.headers.get("date") ?? "");
    if (theirs) ahead = Date.now() - theirs;
    late = false;
  } catch (error) {
    late = true;
    // What fetch throws when there was no answer, not even one that refuses.
    lost = error instanceof TypeError;
  }
  try {
    draw();
  } catch (error) {
    // A page left open while the site was built again may not know these figures' shape. Opened again it does, and has
    // them in it; at most once a minute, in case it is the page of today that fails.
    if (performance.now() < minute) throw error;
    location.reload();
  }
}

/**
 * Every minute in view, as often as the tally fetches each state; the browser's cache asks with the last answer's ETag,
 * so an unchanged answer costs nothing. Out of view, every two minutes, and only from something being down until we are
 * up again.
 *
 * In view, an ask that reached no one is made again at the next look, which costs no one anything: a computer that has
 * just woken says it is on a network a moment before it is.
 */
function look() {
  const wait = document.hidden ? (awaited ? 2 * minute : Infinity) : lost ? 0 : minute;
  if (Date.now() - asked >= wait) void ask();
}

setInterval(look, 5000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    document.title = title;
    look();
    return;
  }
  // Out of sight, the page may settle: what was kept tall lets go, and what waited is written.
  for (const kept of all('[data-part][style*="min-height"]')) kept.style.minHeight = "";
  if (waits) draw();
});
// Back on a network after an ask failed, as on a computer that has just woken.
addEventListener("online", () => {
  if (late) void ask();
});
// A page sent without its figures asks for them at once, and so does one the browser had kept, which says how things were.
if (status) look();
else void ask();

/* ---------------------------------------------------------------------
 * Reading a day, or a moment of the last 24 hours
 *
 * What is read stands in place of what is there at rest: a day's date and
 * figure where the row says since when and its uptime, and a moment's
 * figures where each chart has the present ones, in all four at once, with
 * a line down each where it is.
 * ------------------------------------------------------------------- */

type Reading = { row: HTMLElement; of: "days" | "load"; at: number; by: "mouse" | "touch" | "keys" };

let reads: Reading | null = null;

function read(next: Reading | null) {
  const last = reads;
  if (last && (last.row !== next?.row || last.of !== next.of)) {
    reads = null;
    (last.of === "days" ? markDay : markMoment)(last.row, null);
  }
  reads = next;
  if (next) (next.of === "days" ? markDay : markMoment)(next.row, next.at);
}

const announced = one("[data-said]");

function markDay(row: HTMLElement, at: number | null) {
  const machine = machineOf(row);
  if (!machine) return;
  const now = reader().now;
  [...part("days", row).children].forEach((bar, index) => bar.toggleAttribute("data-point", index === at));
  const day = at === null ? null : readingOf(machine, thirtyDays(machine, now)[at]!, now);
  part("since", row).innerHTML = day?.date ?? said.get(`${machine.name} since`)!;
  part("uptime", row).innerHTML = day?.figure ?? said.get(`${machine.name} uptime`)!;
  announced.textContent = day && reads?.by === "keys" ? `${day.date}: ${part("uptime", row).textContent}` : "";
}

function markMoment(row: HTMLElement, at: number | null) {
  const load = drawn.get(row);
  if (!load) return;
  const { now } = reader();
  chartsOf(load, now).forEach((spec, index) => {
    const chart = all("[data-chart]", row)[index]!;
    const last = spec.series[0]!.values.length - 1;
    const values = spec.series.map((series) => (at === null ? present(series.values) : (series.values[at] ?? null)));
    all("[data-value]", chart).forEach((value, which) => (value.textContent = reading(spec, values[which]!)));
    // The step's end, as the figure is its average.
    const then = at === null ? spec.ended : new Date(spec.from + (at + 1) * spec.step).toISOString();
    const time = one("[data-at]", chart);
    time.innerHTML = then ? moment(at === null ? "since" : "clock", then, reader()) : "Now";

    one("[data-marks]", chart).hidden = at === null;
    all("[data-mark]", chart).forEach((mark, which) => {
      const value = which ? values[which - 1]! : 0;
      mark.hidden = value === null;
      if (at === null || value === null) return;
      mark.style.left = `${(at / last) * 100}%`;
      if (which) mark.style.top = `${height(spec, value)}%`;
    });

    const plot = one("[data-plot]", chart);
    plot.setAttribute("aria-valuenow", String(at ?? last));
    plot.setAttribute(
      "aria-valuetext",
      `${time.textContent}, ${spec.series.map((series, which) => `${series.name ? `${series.name} ` : ""}${reading(spec, values[which]!)}`).join(", ")}`,
    );
  });
}

/** What a row needs of a script: its charts' lines, which are read by keys as a slider is, and its days by the arrows. */
function ready(row: HTMLElement) {
  one("summary", row).setAttribute("aria-describedby", "days-keys");
  const load = machineOf(row)?.load;
  if (!load) return;
  drawn.set(row, load);
  chartsOf(load, reader().now).forEach((spec, index) => {
    const chart = all("[data-chart]", row)[index]!;
    one("[data-drawn]", chart).innerHTML = linesOf(spec);
    const words = { role: "slider", tabindex: "0", "aria-label": spoken(spec), "aria-valuemin": "0", "aria-valuemax": String(spec.series[0]!.values.length - 1) };
    for (const [name, value] of Object.entries(words)) one("[data-plot]", chart).setAttribute(name, value);
  });
  markMoment(row, reads?.row === row && reads.of === "load" ? reads.at : null);
}

for (const row of all("details[data-machine]", root)) ready(row);

/** What is under the pointer, if it is on a day or on a chart: a day goes from the edge of its bar to the next, so the gaps between them read too. */
function under(event: PointerEvent): Reading | null {
  const on = (event.target as Element).closest?.<HTMLElement>('[data-part="days"], [data-plot]');
  const row = on?.closest<HTMLElement>("details");
  if (!on || !row) return null;
  const box = on.getBoundingClientRect();
  const across = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
  const by = event.pointerType === "touch" ? "touch" : "mouse";
  if (!on.hasAttribute("data-plot")) return { row, of: "days", at: Math.min(29, Math.floor(across * 30)), by };
  return { row, of: "load", at: Math.round(across * Number(on.getAttribute("aria-valuemax"))), by };
}

// A finger's day or moment is read before it moves, and stays until it touches something else.
document.addEventListener("pointerdown", (event) => {
  const next = under(event);
  if (next || reads?.by === "touch") read(next);
});
root.addEventListener("pointermove", (event) => {
  const next = under(event);
  if (next) read(next);
  else if (reads?.by === "mouse") read(null);
});
root.addEventListener("pointerleave", () => {
  if (reads?.by === "mouse") read(null);
});

root.addEventListener("keydown", (event) => {
  const target = event.target as HTMLElement;
  const row = target.closest<HTMLElement>("details");
  const of = target.matches("[data-plot]") ? "load" : target.matches("summary") ? "days" : null;
  if (!row || !of || event.altKey || event.ctrlKey || event.metaKey) return;
  const last = of === "days" ? 29 : Number(target.getAttribute("aria-valuemax"));
  const at = reads?.row === row && reads.of === of ? reads.at : null;
  if (event.key === "Escape" && at !== null) return read(null);
  // The first press reads the newest. An hour at a time by Page Up and Page Down, on a chart.
  const from = at ?? last + 1;
  const steps: Record<string, number> = { ArrowLeft: from - 1, ArrowRight: from + 1 };
  if (of === "load") Object.assign(steps, { ArrowDown: from - 1, ArrowUp: from + 1, PageDown: from - 6, PageUp: from + 6 });
  if (of === "load" || at !== null) Object.assign(steps, { Home: 0, End: last });
  const to = steps[event.key];
  if (to === undefined) return;
  event.preventDefault();
  read({ row, of, at: Math.min(last, Math.max(0, to)), by: "keys" });
});
root.addEventListener("focusout", () => {
  if (reads?.by === "keys") read(null);
});

/* ---------------------------------------------------------------------
 * The search: a row shows while its name or its place holds what is typed,
 * in any case. When nothing is found, a line says so where the rows were.
 * ------------------------------------------------------------------- */

const search = one<HTMLInputElement>("[data-search]");
const none = one("[data-none]");

function find() {
  const typed = search.value.trim();
  const words = typed.toLowerCase();
  let found = 0;
  for (const row of all("details[data-machine]", root)) {
    const text = `${row.dataset.machine} ${one("[data-where]", row).textContent}`.toLowerCase();
    const matches = text.includes(words);
    row.toggleAttribute("data-unmatched", !matches);
    if (matches) found++;
  }
  // Said aloud when it changes, so not written again with every refresh.
  const line = words && !found ? `No machine or site has “${typed}” in its name or place.` : "";
  if (none.textContent !== line) none.textContent = line;
}

search.addEventListener("input", find);
// Escape empties the search, as it does in a browser that clears a search field itself.
search.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !search.value) return;
  search.value = "";
  find();
});
// Back brings what was typed with it.
if (search.value) find();

addEventListener("hashchange", () => {
  const row = named();
  if (row) row.open = true;
});
