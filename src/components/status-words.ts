/**
 * How Service Status says things: names, states, numbers and times.
 *
 * Plain functions that return text or HTML, as are those in
 * status-figures.ts, status-answer.ts, status-panel.ts and status-page.ts
 * beside it, since the page is written in two places by the same code: whole,
 * before it is sent, at Cloudflare's edge (functions/index.ts), and again
 * every minute in the reader's browser (status-live.ts).
 */
import { forDevelopment as developedOn, machineWhere } from "../data/machines.ts";
import type { State } from "../data/status.ts";
import { when } from "../lib/when.js";

/** The moment the page is read at, and whether it says its times in UTC, as a server has to, or in the reader's own. */
export type Reader = { now: number; utc: boolean };

export const minute = 60_000;

export const esc = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/* ---------------------------------------------------------------------
 * Times
 * ------------------------------------------------------------------- */

/**
 * A moment as when.js says it. A server says it in UTC, and own-time.astro then says it in the reader's own time, before
 * it is drawn. `from` is when the stretch that ended at it began.
 */
export const moment = (form: Parameters<typeof when>[0], iso: string, reader: Reader, from?: string) =>
  `<time datetime="${iso}" data-when="${form}"${from ? ` data-from="${from}"` : ""}>${when(form, iso, from ?? reader.now, reader.utc)}</time>`;

const utcDay = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", timeZone: "UTC" });
const utcDayInYear = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** A day in UTC, as HetrixTools counts them, 2026-12-19: December 19, with its year when that is not this one. */
export const dayOf = (date: string, now: number) =>
  (new Date(now).toISOString().startsWith(date.slice(0, 5)) ? utcDay : utcDayInYear).format(new Date(date)).replace(" ", "\u00a0");

export function lasted(ms: number) {
  const minutes = Math.round(ms / minute);
  if (minutes < 1) return "under a minute";
  if (minutes < 60) return plural(minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return [plural(hours, "hour"), minutes % 60 ? plural(minutes % 60, "minute") : ""].join(" ").trim();
  const days = Math.floor(hours / 24);
  return [plural(days, "day"), hours % 24 ? plural(hours % 24, "hour") : ""].join(" ").trim();
}

/* ---------------------------------------------------------------------
 * Numbers, each kept on one line with what it counts, as src/keep.ts keeps
 * those of a page that is built
 * ------------------------------------------------------------------- */

export const plural = (count: number, word: string) => `${count}\u00a0${word}${count === 1 ? "" : "s"}`;

/** Rounded down, so a day with any downtime never reads as 100%. */
export function percent(value: number) {
  const down = Math.floor(value * 100 + 1e-6) / 100;
  return `${down.toFixed(2).replace(/\.?0+$/, "")}%`;
}

const units = ["B", "KiB", "MiB", "GiB", "TiB"];

/** In binary units, as QuackPlane writes them: 441 MiB, 1.5 GiB. */
export function bytes(count: number) {
  let value = count;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${unit > 0 && value < 10 ? value.toFixed(1) : Math.round(value)}\u00a0${units[unit]}`;
}

/** The speed of a link, in bits as it is sold and as QuackPlane writes it: 850 kbps, 1.2 Mbps. It is counted in bytes. */
export function speed(count: number) {
  const kilobits = (count * 8) / 1000;
  if (kilobits < 0.5) return "0\u00a0bps";
  if (kilobits < 999.5) return `${Math.round(kilobits)}\u00a0kbps`;
  return kilobits < 999_950 ? `${(kilobits / 1000).toFixed(1)}\u00a0Mbps` : `${(kilobits / 1_000_000).toFixed(1)}\u00a0Gbps`;
}

/* ---------------------------------------------------------------------
 * States
 * ------------------------------------------------------------------- */

/** Each state's word, as design's States has it, and its tag's colors; `was` is its word once no check has come for a while. */
export const states: Record<State, { word: string; was: string; tag: string }> = {
  up: { word: "Up", was: "Was up", tag: "bg-green-70 text-green-20" },
  down: { word: "Down", was: "Was down", tag: "bg-red-70 text-red-20" },
  maintenance: { word: "Maintenance", was: "Was in maintenance", tag: "bg-blue-70 text-blue-20" },
  paused: { word: "Not checked", was: "Not checked", tag: "bg-gray-70 text-gray-10" },
};

/** As Tag (tag.astro): a pill, in a state's color, or in gray when what it says is no longer known to be so. */
export const tag = (state: State, old: boolean) =>
  `<span class="inline-flex h-6 items-center rounded-full px-2 type-label-01 ${states[old ? "paused" : state].tag}">${states[state][old ? "was" : "word"]}</span>`;

/* ---------------------------------------------------------------------
 * Names
 * ------------------------------------------------------------------- */

/**
 * What we develop on, as teal: anyone may open it, but no customer's server depends on it. It is listed apart, under
 * "For development", and left out of the line that says whether we are up.
 */
export const forDevelopment = (name: string) => developedOn.includes(name.toLowerCase());

/** A site goes by its address, as vault.quack.host does, and a machine by its name, a duck's or a goose's. */
export const isSite = (name: string) => name.includes(".");

/**
 * What a row says beside its name: where a machine of ours is; a site says nothing. The country is apart, as
 * `country`, for the row to leave out on a phone, where the line has room for the city only.
 */
export function about(name: string) {
  const where = machineWhere[name.toLowerCase()] ?? "";
  const comma = where.lastIndexOf(", ");
  return comma === -1 ? { city: where, country: "" } : { city: where.slice(0, comma), country: where.slice(comma) };
}

/** "mallard", "mallard and greylag", "mallard, greylag and brant". */
export const and = (names: string[]) =>
  names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

const numbers = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

/** How many there are, at the start of a sentence: "One machine", "Two machines and one site". */
export function counted(names: string[]) {
  const sites = names.filter(isSite).length;
  const said = [
    { count: names.length - sites, word: "machine" },
    { count: sites, word: "site" },
  ]
    .filter(({ count }) => count)
    .map(({ count, word }) => `${numbers[count] ?? count} ${word}${count === 1 ? "" : "s"}`)
    .join(" and ");
  return said.charAt(0).toUpperCase() + said.slice(1);
}
