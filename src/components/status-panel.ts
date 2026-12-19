/**
 * Service Status' words and figures, and what an opened machine shows:
 * its outages, how fast it answers and its load over the last 24 hours,
 * as design's plan for Service Status has it.
 *
 * Plain functions that return HTML, so the same drawing is made in two
 * places: when the site is built, from the figures the API had then, to
 * give every panel its size from the first frame (status-row.astro keeps
 * it out of sight until the page has fresh figures), and in the page,
 * from the figures it fetches (status-list.astro).
 */
import { forDevelopment as developedOn, machineWhere } from "../data/machines";
import type { Check, Load, Machine, State } from "../data/status";
import { placeTile } from "./status-places";

export const states: Record<State, { label: string; tag: string }> = {
  up: { label: "Up", tag: "bg-green-70 text-green-20" },
  down: { label: "Down", tag: "bg-red-70 text-red-20" },
  maintenance: { label: "Maintenance", tag: "bg-blue-70 text-blue-20" },
  paused: { label: "Not checked", tag: "bg-gray-70 text-gray-10" },
};

/**
 * What we develop on, as teal and livery: anyone may open it, but no customer's server depends on it. Listed apart,
 * under "For development", and left out of the line that says whether everything customers rely on is up.
 */
export const forDevelopment = (name: string) => developedOn.includes(name.toLowerCase());

/**
 * What a row says beside its name: where a machine of ours is; a site says nothing. The country is apart, as
 * `country`, for the row to leave out on a phone, where the line has room for the city only.
 */
export function about(name: string) {
  const where = machineWhere[name.toLowerCase()] ?? "";
  const comma = where.lastIndexOf(", ");
  return comma === -1 ? { city: where, country: "" } : { city: where.slice(0, comma), country: where.slice(comma) };
}

/** As Tag (tag.astro): a pill, here in a state's colors. */
export const tagClass = (state: State) =>
  `inline-flex h-6 items-center rounded-full px-2 type-label-01 ${states[state].tag}`;


export const esc = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export const minute = 60_000;

export const time = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const day = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long" });
const dayInYear = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric" });
export const utcDay = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", timeZone: "UTC" });
export const utcDayInYear = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** A moment in the reader's own time: 14:02 today, November 29, 23:51 this year, November 18, 2025, before. */
export function when(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return time.format(date);
  if (date.getFullYear() === now.getFullYear()) return `${day.format(date)}, ${time.format(date)}`;
  return dayInYear.format(date);
}

function lasted(ms: number) {
  const minutes = Math.round(ms / minute);
  if (minutes < 1) return "under a minute";
  if (minutes < 60) return plural(minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return [plural(hours, "hour"), minutes % 60 ? plural(minutes % 60, "minute") : ""].join(" ").trim();
  const days = Math.floor(hours / 24);
  return [plural(days, "day"), hours % 24 ? plural(hours % 24, "hour") : ""].join(" ").trim();
}

/** Rounded down, so a day with any downtime never reads as 100%. */
export function percent(value: number) {
  const down = Math.floor(value * 100 + 1e-6) / 100;
  return `${down.toFixed(2).replace(/\.?0+$/, "")}%`;
}

const units = ["B", "KiB", "MiB", "GiB", "TiB"];

/** In binary units, as QuackPlane writes them: 441 MiB, 1.5 GiB. */
function bytes(count: number) {
  let value = count;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${unit > 0 && value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

const rate = (count: number) => `${bytes(count)}/s`;

/** The top of a chart in bytes: 1, 2 or 5 of a power of ten in the unit the peak is written in. */
function ceiling(bytes: number) {
  let unit = 1;
  while (bytes / unit >= 1024 && unit < 1024 ** 3) unit *= 1024;
  const value = Math.max(bytes / unit, 1);
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const top = [1, 2, 5, 10].find((step) => step * magnitude >= value)! * magnitude;
  // 1000 KiB is written 1 MiB.
  return top >= 1000 && unit < 1024 ** 4 ? 1024 * unit : top * unit;
}

/** "New York" from HetrixTools' new_york. */
const place = (key: string) =>
  key
    .split("_")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");

export const worst = (values: (number | null)[]) => {
  const known = values.filter((value): value is number => value !== null);
  return known.length ? Math.min(...known) : null;
};

/**
 * A chart's present figure: the newest there is of its last hour, as New Relic has a step some minutes late. Null when
 * the hour has none, as when the machine is down: what it last sent is not how it is now.
 */
export const present = (values: (number | null)[]) =>
  values.slice(-6).reverse().find((value) => value !== null) ?? null;

/* ---------------------------------------------------------------------
 * A machine's figures, from its checks
 * ------------------------------------------------------------------- */

/**
 * The last 30 days to today, in UTC as HetrixTools counts them: each day's worst uptime of the machine's checks, null
 * on a day HetrixTools has no figures for, as before a check was made or while it was not checking.
 */
export function thirtyDays(machine: Machine) {
  const today = new Date();
  return Array.from({ length: 30 }, (_, index) => {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 29 + index));
    const key = date.toISOString().slice(0, 10);
    const days = machine.checks.map((check) => check.days.find((entry) => entry.date === key));
    return {
      date,
      uptime: worst(days.map((entry) => entry?.uptime ?? null)),
      outages: days.reduce((sum, entry) => sum + (entry?.outages ?? 0), 0),
    };
  });
}

/**
 * The first of the 30 days with figures, when some of them have none: the row's uptime and its outages are counted
 * from then. Null when every day has figures, or none has.
 */
export function countedFrom(days: ReturnType<typeof thirtyDays>) {
  const counted = days.filter((entry) => entry.uptime !== null);
  return counted.length && counted.length < days.length ? counted[0].date : null;
}

/**
 * Down since the first check went down; up since the last one came back, but only from an outage in the last 30 days.
 * Without one it would be when the check began, or a date older than any figure on the page, and the row's uptime
 * already says it better.
 */
export function since(machine: Machine) {
  const times = machine.checks
    .filter((check) => check.state === machine.state && check.since)
    .map((check) => check.since!)
    .sort();
  if (!times.length || machine.state === "paused") return null;
  if (machine.state === "up" && !machine.checks.some((check) => check.outages.length)) return null;
  return machine.state === "down" ? times[0] : times[times.length - 1];
}

/* ---------------------------------------------------------------------
 * The panel of an opened row
 * ------------------------------------------------------------------- */

export type Series = { name?: string; color: string; filled: boolean; values: (number | null)[] };

export type Chart = {
  label: string;
  series: Series[];
  top: number;
  format: (value: number) => string;
  /** What the figure is out of, written after it, as memory's "441 MiB / 899 MiB". */
  of?: string;
  /** When the first step starts, and how long each is, in milliseconds. */
  from: number;
  step: number;
  /** When its figures end, once that is over an hour ago, as while New Relic refuses the tally; null when it is now. */
  ended: string | null;
};

function section(title: string, body: string) {
  return `<section class="mt-8 first:mt-0">
    <h3 class="type-heading-01">${title}</h3>
    ${body}
  </section>`;
}

/**
 * As Table in design: the header row on Layer 02, a hairline above every
 * row and under the last, each row a whole multiple of 4px tall.
 */
function table(head: string[], rows: string[][]) {
  // 8px between two cells on the smallest phone, as design's Table, so a table of two columns fits it.
  const sides = "px-4 max-[22rem]:not-first:pl-2 max-[22rem]:not-last:pr-2";
  const cell = "pt-[calc(1rem-1px)] align-top font-normal whitespace-nowrap border-t border-subtle";
  const body = rows
    .map((row, index) => {
      const pad = index === rows.length - 1 ? "border-b pb-[calc(1rem-1px)]" : "pb-4";
      return `<tr>${row
        .map((value, column) =>
          column ? `<td class="${sides} ${cell} ${pad}">${value}</td>` : `<th scope="row" class="${sides} ${cell} ${pad}">${value}</th>`,
        )
        .join("")}</tr>`;
    })
    .join("");
  return `<div class="mt-4 overflow-x-auto"><table class="w-full border-separate border-spacing-0 text-left type-body-01">
    <thead><tr class="bg-layer-02">${head.map((name) => `<th scope="col" class="whitespace-nowrap ${sides} py-3 type-heading-01">${name}</th>`).join("")}</tr></thead>
    <tbody>${body}</tbody>
  </table></div>`;
}

/** One figure of a chart, as it is written beside the chart's name. */
export const reading = (spec: Chart, value: number | null) =>
  value === null ? "no figure" : spec.of ? `${spec.format(value)} / ${spec.of}` : spec.format(value);

/** A line chart of the last 24 hours, with the present value under its name, as the QuackPlane drawing has it. */
function chart(spec: Chart) {
  const width = spec.series[0].values.length - 1;
  const y = (value: number) => (100 - (Math.min(value, spec.top) / spec.top) * 100).toFixed(2);
  const marks = spec.series
    .map((series) => {
      const runs: string[][] = [[]];
      series.values.forEach((value, index) => {
        if (value === null) runs.push([]);
        else runs[runs.length - 1].push(`${index},${y(value)}`);
      });
      return runs
        .filter((run) => run.length > 1)
        .map((run) => {
          const area = series.filled
            ? `<polygon points="${run[0].split(",")[0]},100 ${run.join(" ")} ${run[run.length - 1].split(",")[0]},100" fill="${series.color}" fill-opacity="0.18" />`
            : "";
          return `${area}<polyline points="${run.join(" ")}" fill="none" stroke="${series.color}" stroke-width="1.5" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
        })
        .join("");
    })
    .join("");

  const readouts = spec.series
    .map((series) => {
      const now = present(series.values);
      const value = `<span data-value class="text-primary">${reading(spec, now)}</span>`;
      return series.name
        ? `<span class="inline-flex items-center gap-1.5"><span class="size-2" style="background:${series.color}"></span>${series.name} ${value}</span>`
        : value;
    })
    .join("");

  const summary = spec.series
    .map((series) => {
      const now = present(series.values);
      const known = series.values.filter((value): value is number => value !== null);
      const peak = known.length ? Math.max(...known) : null;
      return `${series.name ? `${series.name}: ` : ""}${spec.ended ? "last" : "now"} ${reading(spec, now)}, highest ${reading(spec, peak)}`;
    })
    .join("; ");

  // 20 + 4 + 20 for the name and the figures, 8 + 64 + 4 + 16 for the chart and its times: 136px. The scale's column
  // is as wide on every chart, room for its longest figure, 500 KiB/s, so the four charts start at one line.
  return `<figure data-chart class="min-w-0">
    <figcaption>
      <span class="block type-heading-01">${spec.label}</span>
      <span class="mt-1 flex h-5 gap-4 whitespace-nowrap type-body-01 tabular-nums text-secondary">${readouts}</span>
    </figcaption>
    <div class="mt-2 grid grid-cols-[4rem_minmax(0,1fr)] gap-x-2">
      <div class="flex h-16 flex-col justify-between whitespace-nowrap text-right text-[0.75rem] leading-none tracking-[0.32px] text-helper" aria-hidden="true">
        <span>${spec.format(spec.top).replace(/\.0(?=\D)/, "")}</span><span>0</span>
      </div>
      <div data-plot class="relative h-16 touch-pan-y">
        <svg class="absolute inset-0 size-full overflow-visible" viewBox="0 0 ${width} 100" preserveAspectRatio="none" role="img" aria-label="${esc(`${spec.label} over ${spec.ended ? `the 24 hours to ${spec.ended}` : "the last 24 hours"}: ${summary}.`)}">
          <line x1="0" x2="${width}" y1="0" y2="0" stroke="#393939" stroke-width="1" vector-effect="non-scaling-stroke" />
          <line x1="0" x2="${width}" y1="100" y2="100" stroke="#525252" stroke-width="1" vector-effect="non-scaling-stroke" />
          ${marks}
          <line data-cross x1="0" x2="0" y1="0" y2="100" stroke="#c6c6c6" stroke-width="1" vector-effect="non-scaling-stroke" visibility="hidden" />
        </svg>
      </div>
      <span></span>
      <div class="mt-1 flex justify-between type-label-01 text-helper" aria-hidden="true">
        <span>24 hours ${spec.ended ? "before" : "ago"}</span><span data-at>${spec.ended ?? "Now"}</span>
      </div>
    </div>
  </figure>`;
}

function loadCharts(load: Load): Chart[] {
  const from = Date.parse(load.from);
  const step = load.step * 1000;
  // The newest step is up to half an hour old as the tally fetches them.
  const end = from + load.cpu.length * step;
  const ended = Date.now() - end > 60 * minute ? when(new Date(end).toISOString()) : null;
  // Traffic's scale goes to 1 KiB/s at least, as QuackPlane's does, so a quiet day still has one worth reading.
  const peak = (values: (number | null)[], least: number) =>
    Math.max(least, ...values.filter((value): value is number => value !== null));
  const percentOf = (value: number) => `${value.toFixed(1)}%`;
  // Memory in use out of what the machine has, the chart's top being all of it, as QuackPlane writes it.
  const memory = load.memoryTotal
    ? { top: load.memoryTotal, of: bytes(load.memoryTotal) }
    : { top: ceiling(peak(load.memory, 1)) };
  // QuackPlane's four graphs, in its order, its words and its colors; the first line of each is filled.
  return [
    { label: "CPU", top: 100, format: percentOf, from, step, ended, series: [{ color: "#33b1ff", filled: true, values: load.cpu }] },
    { label: "Memory", ...memory, format: bytes, from, step, ended, series: [{ color: "#be95ff", filled: true, values: load.memory }] },
    {
      label: "Network",
      top: ceiling(peak([...load.received, ...load.sent], 1024)),
      format: rate,
      from,
      step,
      ended,
      series: [
        { name: "In", color: "#f1c21b", filled: true, values: load.received },
        { name: "Out", color: "#78a9ff", filled: false, values: load.sent },
      ],
    },
    {
      label: "Disk I/O",
      top: ceiling(peak([...load.diskRead, ...load.diskWrite], 1024)),
      format: rate,
      from,
      step,
      ended,
      series: [
        { name: "Read", color: "#f1c21b", filled: true, values: load.diskRead },
        { name: "Written", color: "#78a9ff", filled: false, values: load.diskWrite },
      ],
    },
  ];
}

function loadSection(charts: Chart[]) {
  return section(
    charts[0].ended ? "Load when it was last sent" : "Load over the last 24 hours",
    `<div class="mt-4 grid gap-x-8 gap-y-6 md:grid-cols-2">${charts.map(chart).join("")}</div>`,
  );
}

function outagesSection(machine: Machine) {
  // Which check each was on, when the machine's checks have names to tell them apart.
  const several = new Set(machine.checks.map((check) => check.name)).size > 1;
  const outages = machine.checks
    .flatMap((check) => check.outages.map((outage) => ({ ...outage, check: check.name })))
    .sort((a, b) => (a.start < b.start ? 1 : -1));
  if (!outages.length) {
    // Said as far back as there are figures, as the row's uptime is.
    const from = countedFrom(thirtyDays(machine));
    return section(
      "Outages in the last 30 days",
      `<p class="mt-2 text-secondary">${from ? `None since ${utcDay.format(from)}.` : "None."}</p>`,
    );
  }
  // Most are outages, so what kind each was is only said when some was planned maintenance.
  const planned = outages.some((outage) => outage.maintenance);
  return section(
    "Outages in the last 30 days",
    table(
      ["Started", "Ended", "Lasted", ...(several ? ["Check"] : []), ...(planned ? ["Kind"] : [])],
      outages.map((outage) => {
        const start = new Date(outage.start);
        const end = outage.end ? new Date(outage.end) : null;
        const length = (end ?? new Date()).getTime() - start.getTime();
        return [
          moment(start),
          end ? (end.toDateString() === start.toDateString() ? time.format(end) : moment(end, true)) : "Not yet",
          end ? lasted(length) : `${lasted(length)} so far`,
          ...(several ? [esc(outage.check)] : []),
          ...(planned ? [outage.maintenance ? "Planned maintenance" : "Outage"] : []),
        ];
      }),
    ),
  );
}

/**
 * When an outage started or ended, in the reader's own time and always to the minute: 14:02 today, November 29, 23:51
 * this year, December 29, 2025, 23:51 before. An end on another day than its start always says its day.
 */
function moment(date: Date, withDay = false) {
  const now = new Date();
  if (!withDay && date.toDateString() === now.toDateString()) return time.format(date);
  const onDay = date.getFullYear() === now.getFullYear() ? day.format(date) : dayInYear.format(date);
  return `${onDay}, ${time.format(date)}`;
}

/**
 * Each place's average answer over the days it has figures for, a place to a row, so the table is as narrow as its
 * checks are few and fits a phone: "From New York, answers in 296 ms". Each place has its tile beside its name, so
 * every cell's line is the tile's 32px, and a row 64px with its hairline.
 */
function responseSection(machine: Machine) {
  const places = [...new Set(machine.checks.flatMap((check) => check.days.flatMap((entry) => Object.keys(entry.response))))];
  if (!places.length) return "";
  const average = (check: Check, key: string) => {
    const values = check.days.map((entry) => entry.response[key]).filter((ms) => ms !== undefined);
    return values.length ? `${Math.round(values.reduce((sum, ms) => sum + ms, 0) / values.length)} ms` : "";
  };
  // A column for each check that is timed: a heartbeat, as teal's agent sends, has no answer to time.
  const timed = machine.checks.filter((check) => check.days.some((entry) => Object.keys(entry.response).length));
  const several = timed.length > 1;
  return section(
    "How fast it answers, on average",
    table(
      ["From", ...(several ? timed.map((check) => esc(check.name)) : ["Answers in"])],
      places.map((key) => [
        `<span class="flex h-8 items-center gap-3 max-[22rem]:gap-2">${placeTile(key)}${esc(place(key))}</span>`,
        ...timed.map((check) => `<span class="flex h-8 items-center">${average(check, key)}</span>`),
      ]),
    ),
  );
}

/**
 * Everything an opened row shows, and its charts, for the pointer to read.
 * Every row shows the same parts in the same order, however many checks
 * it has: its outages say which check a fault was on, so there is no
 * table of checks. A machine's load, which a site has none of, comes last.
 */
export function panel(machine: Machine) {
  const charts = machine.load ? loadCharts(machine.load) : [];
  const html = [
    outagesSection(machine),
    responseSection(machine),
    charts.length ? loadSection(charts) : "",
  ].join("");
  return { html, charts };
}
