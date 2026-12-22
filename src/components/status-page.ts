/**
 * Service Status' page from an answer of /api/service-status: every part
 * of it that the figures decide, as HTML, by its name. The page has a place
 * for each (index.astro, status-list.astro) and a pattern for a machine's
 * row (status-row.astro).
 *
 * `written` puts them into the page whole, at Cloudflare's edge
 * (functions/index.ts) and in dev (src/middleware.ts), so the answer is
 * there from the first frame and without scripts; and in the reader's
 * browser status-live.ts writes the ones that have changed since, every
 * minute.
 */
import { rowId, type Machine, type ServiceStatus } from "../data/status.ts";
import { answerOf, type Picture } from "./status-answer.ts";
import { countedFrom, outagesOn, since, stale, thirtyDays, worst, type Day } from "./status-figures.ts";
import { panelOf } from "./status-panel.ts";
import { about, dayOf, esc, forDevelopment, moment, percent, plural, tag, type Reader } from "./status-words.ts";

/** A machine's row: what its pattern has a place for, each by its name there. */
export type Row = { name: string; developing: boolean; words: Record<string, string> };

export type Page = { picture: Picture; answer: string; checked: string; notice: string; rows: Row[] };

export function pageOf(status: ServiceStatus | null, reader: Reader, late = false): Page {
  bridge(status);
  const old = !status || stale(status, reader.now);
  return { ...answerOf(status, reader, late), rows: (status?.machines ?? []).map((machine) => rowOf(machine, reader, old)) };
}

/**
 * Until the tally that sends each check's days by their dates is deployed: it sent them as a list, each with how long
 * the check took to answer each place that day.
 */
function bridge(status: ServiceStatus | null) {
  for (const check of (status?.machines ?? []).flatMap((machine) => machine.checks)) {
    if (!Array.isArray(check.days)) continue;
    const list = check.days as { date: string; uptime: number | null; response: Record<string, number> }[];
    const times: Record<string, number[]> = {};
    for (const [where, ms] of list.flatMap((day) => Object.entries(day.response))) (times[where] ??= []).push(ms);
    check.days = Object.fromEntries(list.flatMap(({ date, uptime }) => (uptime === null ? [] : [[date, uptime]])));
    check.answers = Object.fromEntries(
      Object.entries(times).map(([where, all]) => [where, Math.round(all.reduce((sum, ms) => sum + ms, 0) / all.length)]),
    );
  }
}

/* ---------------------------------------------------------------------
 * A row
 * ------------------------------------------------------------------- */

/** What a day's bar says, from the best to nothing: how it is drawn (status-list.astro), and its words in the legend and in a count of days. */
export const levels = [
  { least: 100, name: "all", words: "100%", many: "at 100%" },
  { least: 99, name: "most", words: "99% or more", many: "at 99% or more" },
  { least: 0, name: "less", words: "less than 99%", many: "at less than 99%" },
  { least: null, name: "none", words: "no figures", many: "with no figures" },
];

const levelOf = ({ uptime }: Day) =>
  levels.find(({ least }) => (least === null || uptime === null ? least === uptime : uptime >= least))!;

/** What a row says at its end, of its 30 days or of one: a figure in primary text, as the charts write theirs, and its words in the line's own. */
const figure = (value: string, words: string) => `<span class="shrink-0"><span class="text-primary">${value}</span>${words}</span>`;

/** A day as its bar reads when it is pointed at: its date, in UTC as the bars are, and its figure. */
export function readingOf(machine: Machine, { date, uptime }: Day, now: number) {
  const outages = outagesOn(machine, date);
  return {
    date: dayOf(date, now),
    figure:
      uptime === null ? `<span class="shrink-0">No figures</span>`
      : figure(percent(uptime), outages ? `, ${plural(outages, "outage")}` : ""),
  };
}

function rowOf(machine: Machine, reader: Reader, old: boolean): Row {
  const days = thirtyDays(machine, reader.now);
  const known = days.some((day) => day.uptime !== null);
  const each = days.map(levelOf);
  const count = (level: (typeof levels)[number]) => each.filter((one) => one === level).length;
  // Over the last 30 days, or since the first of them HetrixTools has figures for: a new machine, or the days after
  // HetrixTools was not checking, says from when.
  const uptime = worst(machine.checks.map((check) => check.uptime));
  const start = countedFrom(days);
  const over = start ? ` since ${dayOf(start, reader.now)}` : " over 30\u00a0days";
  const from = old ? null : since(machine);

  const words: Record<string, string> = {
    state: tag(machine.state, old),
    days: each.map(({ name }) => `<i data-level="${name}"></i>`).join(""),
    summary: `The last 30\u00a0days: ${levels.filter(count).map((level) => `${plural(count(level), "day")} ${level.many}`).join(", ")}.`,
    since: from ? `Since ${moment("since", from, reader)}` : "",
    // Beside since when, a phone has room for the figure alone.
    uptime: uptime === null || !known ? "" : figure(percent(uptime), from ? `<span class="max-[26rem]:hidden">${over}</span>` : over),
    ...panelOf(machine, days, reader),
  };
  const { city, country } = about(machine.name);
  return {
    name: machine.name,
    developing: forDevelopment(machine.name),
    words: { ...words, id: rowId(machine.name), name: esc(machine.name), city: esc(city), country: esc(country) },
  };
}

/** A row's HTML: its pattern, with its words where the pattern has their names, as %state%. */
export const fill = (pattern: string, row: Row) =>
  pattern.replace(/%(\w+)%/g, (_, name: string) => row.words[name] ?? "");

/* ---------------------------------------------------------------------
 * The whole page
 * ------------------------------------------------------------------- */

/**
 * The page as it is built, with the figures in it: each part between the comments that name its place, as
 * <!--answer--> and <!--/answer-->, and the figures themselves for the page's script, with when they were written in. It
 * is written on a server, so its times are in UTC until own-time.astro has said them again. The answer's place is the
 * first: what stands before it is sent before the figures are known (functions/index.ts).
 */
export function written(page: string, figures: string, now: number) {
  const { picture, rows, ...parts } = pageOf(JSON.parse(figures) as ServiceStatus, { now, utc: true });
  const pattern = templateOf(page, "row");
  const list = (developing: boolean) =>
    rows.filter((row) => row.developing === developing).map((row) => fill(pattern, row)).join("");
  const words: Record<string, string> = {
    ...parts,
    picture: templateOf(page, picture),
    used: list(false),
    developing: list(true),
    figures: `<script type="application/json" data-figures data-written="${now}">${figures.replace(/</g, "\\u003c")}</script>`,
  };
  // In one pass, as the page is long and this is done for every visitor.
  const filled: string[] = [];
  const whole = page.replace(places, (place, name: string) => {
    const html = words[name];
    if (html === undefined) return place;
    filled.push(name);
    return `<!--${name}-->${html}<!--/${name}-->`;
  });
  const missing = Object.keys(words).filter((name) => !filled.includes(name));
  if (missing.length) throw new Error(`the page has no place for its ${missing.join(", ")}`);
  if (filled[0] !== "answer") throw new Error(`the place for its ${filled[0]} stands before the answer's`);
  return whole;
}

/** A place in the page, with what stands in it until it is filled. */
const places = /<!--(\w+)-->[^]*?<!--\/\1-->/g;

/** What is in one of the page's templates, by its name. */
function templateOf(page: string, name: string) {
  const open = page.indexOf(`<template data-of="${name}"`);
  if (open < 0) throw new Error(`the page has no template of its ${name}`);
  return page.slice(page.indexOf(">", open) + 1, page.indexOf("</template>", open));
}
