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
  const old = !status || stale(status, reader.now);
  return { ...answerOf(status, reader, late), rows: (status?.machines ?? []).map((machine) => rowOf(machine, reader, old)) };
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
  const count = (level: (typeof levels)[number]) => days.filter((day) => levelOf(day) === level).length;
  // Over the last 30 days, or since the first of them HetrixTools has figures for: a new machine, or the days after
  // HetrixTools was not checking, says from when.
  const uptime = worst(machine.checks.map((check) => check.uptime));
  const start = countedFrom(days);
  const over = start ? ` since ${dayOf(start, reader.now)}` : " over 30\u00a0days";
  const from = old ? null : since(machine);

  const words: Record<string, string> = {
    state: tag(machine.state, old),
    days: days.map((day) => `<i data-level="${levelOf(day).name}"></i>`).join(""),
    summary: `The last 30\u00a0days: ${levels.filter(count).map((level) => `${plural(count(level), "day")} ${level.many}`).join(", ")}.`,
    since: from ? `Since ${moment("since", from, reader)}` : "",
    // Beside since when, a phone has room for the figure alone.
    uptime: uptime === null || !known ? "" : figure(percent(uptime), from ? `<span class="max-[26rem]:hidden">${over}</span>` : over),
    ...panelOf(machine, reader),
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
  const places: Record<string, string> = {
    ...parts,
    picture: templateOf(page, picture),
    used: list(false),
    developing: list(true),
    figures: `<script type="application/json" data-figures data-written="${now}">${figures.replace(/</g, "\\u003c")}</script>`,
  };
  for (const [name, html] of Object.entries(places)) {
    const [open, close] = [`<!--${name}-->`, `<!--/${name}-->`];
    const from = page.indexOf(open) + open.length;
    const to = page.indexOf(close, from);
    if (from < open.length || to < 0) throw new Error(`the page has no place for its ${name}`);
    if (from < page.indexOf("<!--answer-->")) throw new Error(`the place for its ${name} stands before the answer's`);
    page = page.slice(0, from) + html + page.slice(to);
  }
  return page;
}

/** What is in one of the page's templates, by its name. */
function templateOf(page: string, name: string) {
  const found = new RegExp(`<template data-of="${name}"[^>]*>([\\s\\S]*?)</template>`).exec(page);
  if (!found) throw new Error(`the page has no template of its ${name}`);
  return found[1]!;
}
