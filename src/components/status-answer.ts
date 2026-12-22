/**
 * What Service Status says first, under its title: whether we are up, when
 * that was checked, the one notice there is, and the picture of the state,
 * as design's Moments has them.
 *
 * A fault of ours is said first: which machine it is and since when in the
 * line, then in the notice what it means, what is known, and that nothing
 * is asked of the reader, in the words the Client Portal has for it
 * (design's drawings/client, machine-notice.astro). Nothing is said twice:
 * a notice written in HetrixTools gives its text, and its title only when
 * that says more than the line over it.
 */
import { statusPage, type Machine, type ServiceStatus } from "../data/status.ts";
import { kept } from "../keep.ts";
import { outagesOf, since, stale } from "./status-figures.ts";
import { and, counted, esc, forDevelopment, isSite, lasted, minute, moment, type Reader } from "./status-words.ts";

/** A picture of design's, by its name in src/art/scenes.ts. */
export type Picture = "up" | "down" | "works" | "unseen";

export type Answer = { picture: Picture; answer: string; checked: string; notice: string };

type Notice = NonNullable<ServiceStatus["notice"]>;

const hetrix = `<a href="${statusPage}" class="link">HetrixTools' own page</a>`;

/** `late` is when the reader's browser asked again and got no answer. */
export function answerOf(status: ServiceStatus | null, reader: Reader, late = false): Answer {
  const at = status?.updated.state;
  if (!status || !at) {
    return { picture: "unseen", answer: unknown, checked: `The figures did not arrive. ${hetrix} has them too.`, notice: "" };
  }

  // Not known is not down: states this old say nothing of now.
  const old = stale(status, reader.now);
  const checked = `${old ? "Last checked" : "Checked"} ${moment("at", at, reader)}.${old || late ? ` For anything newer, see ${hetrix}.` : ""}`;
  const theirs = status.notice;
  if (old) return { picture: "unseen", answer: unknown, checked, notice: theirs ? asWritten(theirs) : "" };

  // What customers rely on: what we develop on is listed apart, and left out here.
  const all = status.machines.filter((machine) => !forDevelopment(machine.name));
  const are = (state: Machine["state"]) => all.filter((machine) => machine.state === state);
  const [up, down, works, paused] = [are("up"), are("down"), are("maintenance"), are("paused")];

  if (down.length) {
    return { picture: "down", answer: line(down, all, "down", reader), checked, notice: ofFault(down, all, about(theirs, down)) };
  }
  if (works.length) {
    return { picture: "works", answer: line(works, all, "in maintenance", reader), checked, notice: ofWork(works, about(theirs, works)) };
  }
  if (!up.length) {
    return { picture: "unseen", answer: "Nothing is checked right now.", checked, notice: theirs ? asWritten(theirs) : "" };
  }

  const answer =
    paused.length ? `Everything is up but ${named(paused, all)}, which ${paused.length === 1 ? "is" : "are"} not checked right now.`
    : status.machines.every((machine) => machine.state === "up") ? "Everything is up."
    : "Everything customers rely on is up.";
  // A notice that a machine is down, left up after it came back, is over.
  const over = theirs?.affects.length && !saysMore(theirs.title, theirs.affects, faults);
  const notice = theirs && !over ? asWritten(theirs) : ofReturn(up, reader);
  const wrong = theirs && !over && (theirs.kind === "critical" || theirs.kind === "warning");
  return { picture: wrong ? "works" : "up", answer, checked, notice };
}

const unknown = "We can't tell right now.";

/* ---------------------------------------------------------------------
 * The line
 * ------------------------------------------------------------------- */

/** "One machine is down: mallard, since 03:12." Past three, the rows under it say which. */
function line(those: Machine[], all: Machine[], how: string, reader: Reader) {
  const every = those.length === all.length && all.length > 1;
  const names = those.map((machine) => machine.name);
  const who = every ? "Everything is" : `${counted(names)} ${those.length === 1 ? "is" : "are"}`;
  const from = together(those);
  return `${who} ${how}${every || those.length > 3 ? "" : `: ${esc(and(names))}`}${from ? `, since ${moment("since", from, reader)}` : ""}.`;
}

/** Up to three by name, more by their number: "mallard and greylag", "4 of 12". */
const named = (those: Machine[], all: Machine[]) =>
  those.length > 3 ? `${those.length} of ${all.length}` : esc(and(those.map((machine) => machine.name)));

/** When it happened to all of them, if that was at one time, give or take the minutes the checks are apart. */
function together(those: Machine[]) {
  const times = those.map(since);
  const known = times.filter((time) => time !== null).sort();
  const first = known[0];
  if (!first || known.length < times.length) return null;
  return Date.parse(known[known.length - 1]!) - Date.parse(first) <= 5 * minute ? first : null;
}

/* ---------------------------------------------------------------------
 * The notice
 * ------------------------------------------------------------------- */

type Tone = "error" | "warning" | "info" | "success";

const rails: Record<Tone, string> = {
  error: "shadow-[inset_3px_0_0_var(--color-support-error)]",
  warning: "shadow-[inset_3px_0_0_var(--color-support-warning)]",
  info: "shadow-[inset_3px_0_0_var(--color-support-info)]",
  success: "shadow-[inset_3px_0_0_var(--color-support-success)]",
};

/** As design's Notice: on Layer, its status color down its left edge. */
const panel = (tone: Tone, title: string, text: string) =>
  `<section role="${tone === "error" ? "alert" : "status"}" class="mt-6 bg-layer p-4 ${rails[tone]}">` +
  `<h2 class="text-balance type-heading-02">${title}</h2>` +
  (text && `<p class="mt-2 max-w-[36rem] whitespace-pre-line text-pretty text-secondary">${text}</p>`) +
  `</section>`;

/** Words written in HetrixTools: as they are, each number kept on its line, and a title without its full stop. */
const theirWords = (text: string) => kept(esc(text.trim()));
const theirTitle = (title: string) => theirWords(title.replace(/\.\s*$/, ""));
const sentence = (text: string) => (/[.!?:)]$/.test(text) ? text : `${text}.`);

/** Something of ours is down: what that means, what is known, and that nothing is asked of the reader. */
function ofFault(down: Machine[], all: Machine[], theirs: Notice | null) {
  const machines = down.filter((machine) => !isSite(machine.name));
  const every = machines.length > 1 && machines.length === all.filter((machine) => !isSite(machine.name)).length;
  const back = machines.length === 1 ? "it is back" : "they are back";
  const meaning =
    !machines.length ? `Servers run on without ${down.length === 1 ? "it" : "them"}`
    : every ? "Nobody can join a server until the machines are back"
    : machines.length === down.length ? `Nobody can join ${machines.length === 1 ? "its" : "their"} servers until ${back}`
    : `Nobody can join the servers on ${which(machines)} until ${back}`;
  const title = theirs && saysMore(theirs.title, down.map((machine) => machine.name), faults) ? theirTitle(theirs.title) : null;
  const text = [
    title && `${meaning}.`,
    theirs?.body.trim() ? theirWords(sentence(theirs.body.trim())) : "We are on it.",
    "The fault is ours, and there is nothing for you to do.",
    machines.length ? "Backups are kept elsewhere, and are safe." : "",
  ];
  return panel("error", title ?? meaning, text.filter(Boolean).join(" "));
}

/** Work of ours is going on. */
function ofWork(works: Machine[], theirs: Notice | null) {
  const machines = works.filter((machine) => !isSite(machine.name));
  const one = works.length === 1;
  const meaning =
    !machines.length ? `Servers run on without ${one ? "it" : "them"}`
    : machines.length === works.length ? `${one ? "Its" : "Their"} servers may restart`
    : `Servers on ${which(machines)} may restart`;
  const title = theirs && saysMore(theirs.title, works.map((machine) => machine.name), work) ? theirTitle(theirs.title) : null;
  const text =
    theirs?.body.trim() ? theirWords(theirs.body)
    : `There is nothing for you to do.${machines.length ? " Backups are kept elsewhere, and are safe." : ""}`;
  return panel("info", title ?? meaning, text);
}

/** The machines, when the line over the notice has named sites too. */
const which = (machines: Machine[]) => (machines.length > 3 ? "the machines" : esc(and(machines.map((machine) => machine.name))));

/** For twelve hours, so whoever finds in the morning that their server stopped at night reads why. */
const recent = 12 * 60 * minute;

/** A machine came back: until when it was down, and for how long, with any that went down with it. */
function ofReturn(up: Machine[], reader: Reader) {
  const over = up
    .filter((machine) => !isSite(machine.name))
    .flatMap((machine) => {
      const outage = outagesOf(machine).find((one) => !one.maintenance);
      return outage?.end && reader.now - Date.parse(outage.end) < recent ? [{ name: machine.name, start: outage.start, end: outage.end }] : [];
    })
    .sort((a, b) => (a.end < b.end ? 1 : -1));
  const last = over[0];
  if (!last) return "";
  const those = over.filter((one) => one.end >= last.start);
  const start = those.map((one) => one.start).sort()[0]!;
  const one = those.length === 1;
  const names = those.length > 3 ? counted(those.map(({ name }) => name)) : esc(and(those.map(({ name }) => name)));
  return panel(
    "success",
    `${names} ${one ? "is" : "are"} up again, since ${moment("since", last.end, reader)}`,
    `${one ? "It was" : "They were"} down for ${lasted(Date.parse(last.end) - Date.parse(start))}, from ${moment("since", start, reader)}, and ${one ? "its" : "their"} servers with ${one ? "it" : "them"}. The fault was ours.`,
  );
}

/* ---------------------------------------------------------------------
 * A notice written in HetrixTools
 * ------------------------------------------------------------------- */

const tones: Record<Notice["kind"], Tone> = { positive: "success", info: "info", warning: "warning", critical: "error" };

/** The notice as it was written, and what it is about when its words do not name it. */
function asWritten({ kind, title, body, affects }: Notice) {
  const said = `${title} ${body}`.toLowerCase();
  const unnamed = affects.length > 0 && !affects.some((name) => said.includes(name.toLowerCase()));
  const text = [body.trim(), unnamed ? `About ${and(affects)}.` : ""].filter(Boolean).join("\n");
  return panel(tones[kind], theirTitle(title), theirWords(text));
}

/** The notice, when it is about these machines, or does not say what it is about. */
const about = (notice: Notice | null, those: Machine[]) =>
  notice && (!notice.affects.length || notice.affects.some((name) => those.some((machine) => machine.name === name))) ? notice : null;

const faults = ["down", "offline", "unreachable"];
const work = ["in", "under", "maintenance"];

/**
 * Whether a notice's title says more than the line over it does: "mallard is down" does not, and "mallard's network card
 * is being replaced" does.
 */
function saysMore(title: string, names: string[], how: string[]) {
  const said = new Set([...names.map((name) => name.toLowerCase()), ...how, "is", "are", "and", "since", "at", "utc", "machine", "site", "the"]);
  const words = title.toLowerCase().split(/\s+/).map((word) => word.replace(/[,.:;!]+$/, ""));
  return words.some((word) => word && !said.has(word) && !/^\d{1,2}:\d{2}$/.test(word));
}
