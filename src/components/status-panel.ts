/**
 * What a machine's row shows opened: its outages, how fast it answers and
 * its load over the last 24 hours, as design's plan for Service Status has
 * it. Every row shows the same parts in the same order, however many
 * checks it has; a machine's load, which a site has none of, comes last.
 */
import type { Load, Machine } from "../data/status.ts";
import { countedFrom, outagesOf, present, type Day } from "./status-figures.ts";
import { placeTile } from "./status-places.ts";
import { bytes, dayOf, esc, lasted, minute, moment, speed, type Reader } from "./status-words.ts";

/** Each part by its name in the row (status-row.astro), as HTML; empty when the machine has none of it. `days` are its last 30. */
export function panelOf(machine: Machine, days: Day[], reader: Reader) {
  return { outages: outages(machine, days, reader), answers: answers(machine), load: machine.load ? load(machine.load, reader) : "" };
}

const heading = (title: string) => `<h3 class="type-heading-01">${title}</h3>`;

/**
 * As Table in design: the header row on Layer 02, a hairline above every
 * row and under the last, given back from the row's padding as thick as the
 * screen draws it, so each row is a whole multiple of 4px tall. The table
 * paints the header row's 44px itself: a row's own color is painted cell by
 * cell, and shows a seam where two of them meet between screen pixels.
 */
function table(head: string[], rows: string[][]) {
  // 8px between two cells on the smallest phone, as design's Table, so two columns fit it.
  const sides = "px-4 max-[22rem]:not-first:pl-2 max-[22rem]:not-last:pr-2";
  const cell = "pt-line-4 align-top font-normal whitespace-nowrap border-t border-subtle";
  const body = rows
    .map((row, index) => {
      const pad = index === rows.length - 1 ? "border-b pb-line-4" : "pb-4";
      return `<tr>${row
        .map((value, column) =>
          column ? `<td class="${sides} ${cell} ${pad}">${value}</td>` : `<th scope="row" class="${sides} ${cell} ${pad}">${value}</th>`,
        )
        .join("")}</tr>`;
    })
    .join("");
  return `<div class="mt-4 overflow-x-auto"><table class="w-full border-separate border-spacing-0 bg-[linear-gradient(var(--background-color-layer-02)_2.75rem,transparent_0)] text-left type-body-01 forced-colors:bg-none">
    <thead><tr>${head.map((name) => `<th scope="col" class="whitespace-nowrap ${sides} py-3 type-heading-01">${name}</th>`).join("")}</tr></thead>
    <tbody>${body}</tbody>
  </table></div>`;
}

/* ---------------------------------------------------------------------
 * Outages
 * ------------------------------------------------------------------- */

/**
 * When each was and how long it lasted, two columns, so they fit a phone. Under the first is what else there is to
 * know of it: that it was planned, or that one check alone was out.
 */
function outages(machine: Machine, days: Day[], reader: Reader) {
  const title = heading("Outages in the last 30\u00a0days");
  const all = outagesOf(machine);
  if (!all.length) {
    // Said as far back as there are figures, as the row's uptime is; of a machine just added there are none yet.
    const from = countedFrom(days);
    const none = from ? `None since ${dayOf(from, reader.now)}.` : days.some((day) => day.uptime !== null) ? "None." : "No figures yet.";
    return `${title}<p class="mt-2 text-secondary">${none}</p>`;
  }
  return (
    title +
    table(
      ["When", "Lasted"],
      all.map(({ start, end, maintenance, only }) => {
        const more = [maintenance ? "Planned maintenance" : "", only.length ? `${esc(only.join(", "))} only` : ""].filter(Boolean).join(", ");
        const length = lasted((end ? Date.parse(end) : reader.now) - Date.parse(start));
        return [
          `<span class="block whitespace-normal">${moment("row", start, reader)}${end ? ` to ${moment("until", end, reader, start)}` : ""}</span>` +
            (more && `<span class="block whitespace-normal text-secondary">${more}</span>`),
          end ? length : `${length} so far`,
        ];
      }),
    )
  );
}

/* ---------------------------------------------------------------------
 * How fast it answers
 * ------------------------------------------------------------------- */

/** "New York" from HetrixTools' new_york. */
const place = (key: string) =>
  key
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

/**
 * How long the machine takes to answer each place, on average over the days there are figures for: "From New York,
 * answers in 296 ms". A machine with several checks has one figure for a place, as the same machine answers them all.
 * Each place has its tile beside its name, so every cell's line is the tile's 32px, and a row 64px with its hairline.
 */
function answers(machine: Machine) {
  const times: Record<string, number[]> = {};
  for (const [key, ms] of machine.checks.flatMap((check) => Object.entries(check.answers))) (times[key] ??= []).push(ms);
  const rows = Object.entries(times).map(([key, all]) => [
    `<span class="flex h-8 items-center gap-3 max-[22rem]:gap-2">${placeTile(key)}${esc(place(key))}</span>`,
    `<span class="flex h-8 items-center">${Math.round(all.reduce((sum, ms) => sum + ms, 0) / all.length)}\u00a0ms</span>`,
  ]);
  // A heartbeat, as teal's agent sends, is no answer to time.
  return rows.length ? heading("How fast it answers, on average") + table(["From", "Answers in"], rows) : "";
}

/* ---------------------------------------------------------------------
 * Load
 * ------------------------------------------------------------------- */

type Series = { name?: string; color: string; filled: boolean; values: (number | null)[] };

export type Chart = {
  label: string;
  series: Series[];
  top: number;
  format: (value: number) => string;
  /** What the figure is out of, written after it, as memory's "441 MiB of 899 MiB". */
  of?: string;
  /** When the first step starts, and how long each is, in milliseconds. */
  from: number;
  step: number;
  /** When its figures end, once that is over an hour ago, as while New Relic refuses the tally; null when it is now. */
  ended: string | null;
};

/**
 * QuackPlane's two, for the first line of a chart and the second, told apart by every kind of color vision, and none of
 * them a status color.
 */
const cyan = "#1192e8";
const magenta = "#ee5396";

/** The first of 1, 2 and 5 of a power of ten that is no less: a chart's top. */
function round(value: number) {
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 5, 10].find((step) => step * magnitude >= value)! * magnitude;
}

/** The top of a chart in bytes, round in the unit the peak is written in. */
function ceiling(bytes: number) {
  let unit = 1;
  while (bytes / unit >= 1024 && unit < 1024 ** 3) unit *= 1024;
  const top = round(Math.max(bytes / unit, 1));
  // 1000 KiB is written 1 MiB.
  return top >= 1000 && unit < 1024 ** 4 ? 1024 * unit : top * unit;
}

/** QuackPlane's four graphs, in its order and its words; the first line of each is filled. */
export function chartsOf(load: Load, now: number): Chart[] {
  const from = Date.parse(load.from);
  const step = load.step * 1000;
  // The newest step is up to half an hour old as the tally fetches them.
  const end = from + load.cpu.length * step;
  const ended = now - end > 60 * minute ? new Date(end).toISOString() : null;
  const peak = (values: (number | null)[], least: number) => Math.max(least, ...values.filter((value) => value !== null));
  // Memory in use out of what the machine has, the chart's top being all of it, as QuackPlane writes it.
  const memory = load.memoryTotal
    ? { top: load.memoryTotal, of: bytes(load.memoryTotal) }
    : { top: ceiling(peak(load.memory, 1)) };
  const all = { from, step, ended };
  return [
    { ...all, label: "Processor", top: 100, format: (value) => `${value.toFixed(1)}%`, series: [{ color: cyan, filled: true, values: load.cpu }] },
    { ...all, label: "Memory", ...memory, format: bytes, series: [{ color: cyan, filled: true, values: load.memory }] },
    {
      ...all,
      label: "Network",
      // To 10 kbps at least, and a disk's to 1 KiB/s, so a quiet day still has a line worth reading. In bytes, as it is counted.
      top: round(peak([...load.received, ...load.sent], 1250) * 8) / 8,
      format: speed,
      series: [
        { name: "In", color: cyan, filled: true, values: load.received },
        { name: "Out", color: magenta, filled: false, values: load.sent },
      ],
    },
    {
      ...all,
      label: "Disk",
      top: ceiling(peak([...load.diskRead, ...load.diskWrite], 1024)),
      format: (value) => `${bytes(value)}/s`,
      series: [
        { name: "Read", color: cyan, filled: true, values: load.diskRead },
        { name: "Written", color: magenta, filled: false, values: load.diskWrite },
      ],
    },
  ];
}

function load(figures: Load, reader: Reader) {
  const charts = chartsOf(figures, reader.now);
  return (
    heading(charts[0]!.ended ? "Load when it was last sent" : "Load over the last 24\u00a0hours") +
    `<div class="mt-4 grid gap-x-8 gap-y-6 md:grid-cols-2">${charts.map((spec) => chart(spec, reader)).join("")}</div>`
  );
}

/** One figure of a chart, as it is written beside the chart's name. */
export const reading = (spec: Chart, value: number | null) =>
  value === null ? "no figure" : spec.of ? `${spec.format(value)} of ${spec.of}` : spec.format(value);

/** What a chart shows, for whoever cannot see it: "Processor over the last 24 hours: now 2.3%, highest 14.0%." */
export function spoken(spec: Chart) {
  const said = spec.series.map((series) => {
    const known = series.values.filter((value) => value !== null);
    const now = `${spec.ended ? "last" : "now"} ${reading(spec, present(series.values))}`;
    return `${series.name ? `${series.name}: ` : ""}${now}, highest ${reading(spec, known.length ? Math.max(...known) : null)}`;
  });
  return `${spec.label} over ${spec.ended ? "the 24 hours before its figures end" : "the last 24 hours"}: ${said.join("; ")}.`;
}

/** Where a value is on its chart, as a share of the height, from the top. */
export const height = (spec: Chart, value: number) => 100 - (Math.min(value, spec.top) / spec.top) * 100;

/**
 * A chart's lines. They are drawn in the reader's browser (status-live.ts), from the figures the page brings with it:
 * only an opened row shows them, and as part of the page they would be the same 144 values sent twice, and a quarter of
 * the work of writing it.
 */
export const linesOf = (spec: Chart) =>
  spec.series
    .map((series) => {
      const runs: string[][] = [[]];
      series.values.forEach((value, index) => {
        if (value === null) runs.push([]);
        else runs[runs.length - 1]!.push(`${index},${height(spec, value).toFixed(2)}`);
      });
      return runs
        .filter((run) => run.length > 1)
        .map((run) => {
          const [first, last] = [run[0]!.split(",")[0], run[run.length - 1]!.split(",")[0]];
          const area = series.filled ? `<polygon points="${first},100 ${run.join(" ")} ${last},100" fill="${series.color}" fill-opacity="0.18"/>` : "";
          return `${area}<polyline points="${run.join(" ")}" fill="none" stroke="${series.color}" stroke-width="1.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
        })
        .join("");
    })
    .join("");

/**
 * A chart of 24 hours, all but its lines: its name, its present figures, its scale and its times. Without scripts it is
 * the figures alone. The marks at its end are for the moment being read (status-live.ts).
 */
function chart(spec: Chart, reader: Reader) {
  const width = spec.series[0]!.values.length - 1;
  const readouts = spec.series
    .map((series) => {
      const value = `<span data-value class="text-primary">${reading(spec, present(series.values))}</span>`;
      return series.name
        ? `<span class="inline-flex items-center gap-1.5"><span class="size-2 forced-color-adjust-none" style="background:${series.color}"></span>${series.name} ${value}</span>`
        : value;
    })
    .join("");

  // 20 + 4 + 20 for the name and the figures, 8 + 64 + 4 + 16 for the chart and its times: 136px. The scale's column
  // is as wide on every chart, room for its longest figure, 500 KiB/s, so the four charts start at one line. The lines
  // at the scale's top and at 0 are borders right outside those 64px: drawn on their edges with the rest, each would
  // fall between two rows of the screen's pixels, and come out pale in both.
  return `<figure data-chart class="min-w-0">
    <figcaption>
      <span class="block type-heading-01">${spec.label}${spec.ended ? "" : `<span class="in-[.js]:hidden"> now</span>`}</span>
      <span class="mt-1 flex h-5 gap-4 whitespace-nowrap type-body-01 tabular-nums text-secondary">${readouts}</span>
    </figcaption>
    <div class="mt-2 hidden grid-cols-[4rem_minmax(0,1fr)] gap-x-2 in-[.js]:grid">
      <div class="flex h-16 flex-col justify-between whitespace-nowrap text-right text-[0.75rem] leading-none tracking-[0.32px] text-helper" aria-hidden="true">
        <span>${spec.format(spec.top).replace(/\.0(?=\D)/, "")}</span><span>0</span>
      </div>
      <div data-plot class="relative h-16 cursor-crosshair touch-pan-y">
        <span class="absolute inset-x-0 bottom-full border-t border-subtle"></span><span class="absolute inset-x-0 top-full border-t border-gray-70"></span>
        <svg class="absolute inset-0 size-full overflow-visible" viewBox="0 0 ${width} 100" preserveAspectRatio="none" aria-hidden="true"><g data-drawn></g></svg>
        <span data-marks hidden class="pointer-events-none absolute inset-0"><span data-mark class="absolute inset-y-0 w-px bg-gray-30"></span>${spec.series.map((series) => `<span data-mark class="absolute -ml-[3.5px] -mt-1 size-2" style="background:${series.color}"></span>`).join("")}</span>
      </div>
      <span></span>
      <div class="mt-1 flex justify-between type-label-01 text-helper" aria-hidden="true">
        <span>24\u00a0hours ${spec.ended ? "before" : "ago"}</span><span data-at>${spec.ended ? moment("since", spec.ended, reader) : "Now"}</span>
      </div>
    </div>
  </figure>`;
}
