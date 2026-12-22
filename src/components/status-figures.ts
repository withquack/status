/**
 * A machine's figures, put together from its checks: one machine may have
 * several, as a game node has one on each of its two ports, and a reader
 * asks about the machine. So a day's uptime is its worst check's, and an
 * outage that all of its checks saw is one outage.
 */
import type { Machine, ServiceStatus } from "../data/status.ts";
import { minute } from "./status-words.ts";

const day = 24 * 60 * minute;

/** Whether the checks have stopped coming, so nothing here says how things are now: they come every minute. */
export const stale = (status: ServiceStatus, now: number) =>
  !status.updated.state || now - Date.parse(status.updated.state) > 5 * minute;

export const worst = (values: (number | null)[]) => {
  const known = values.filter((value) => value !== null);
  return known.length ? Math.min(...known) : null;
};

/** A stretch a machine was out for, from its first check that went down to its last that came back. */
export type Outage = {
  start: string;
  /** Null while it goes on. */
  end: string | null;
  /** Work of ours that was planned, rather than a fault. */
  maintenance: boolean;
  /** The checks that were out, by name, when the machine's others were not; empty when all of them were. */
  only: string[];
};

/**
 * A machine's outages in the last 30 days, newest first. The states come every minute and the outages every ten, so
 * one that began since then is taken from its check's state, and so is the end of one that is over.
 */
export function outagesOf(machine: Machine): Outage[] {
  type One = { start: string; end: string | null; maintenance: boolean; checks: string[] };
  const each = machine.checks.flatMap((check): One[] => {
    const back = check.state === "up" ? check.since : null;
    const known = check.outages.map((outage) => ({
      start: outage.start,
      end: outage.end ?? (back && back > outage.start ? back : null),
      maintenance: outage.maintenance,
      checks: [check.name],
    }));
    const missed = check.state === "down" && check.since && !known.some((outage) => outage.end === null);
    return missed ? [...known, { start: check.since!, end: null, maintenance: false, checks: [check.name] }] : known;
  });

  const merged: One[] = [];
  for (const one of each.sort((a, b) => (a.start < b.start ? -1 : 1))) {
    const last = merged[merged.length - 1];
    if (last && (last.end === null || one.start <= last.end)) {
      last.end = last.end === null || one.end === null ? null : last.end > one.end ? last.end : one.end;
      last.maintenance &&= one.maintenance;
      last.checks.push(...one.checks);
    } else {
      merged.push(one);
    }
  }

  // Checks that share a name, as teal's two do, are not told apart by it.
  const named = new Set(machine.checks.map((check) => check.name)).size === machine.checks.length;
  return merged.reverse().map(({ start, end, maintenance, checks }) => {
    const out = [...new Set(checks)];
    return { start, end, maintenance, only: named && out.length < machine.checks.length ? out : [] };
  });
}

/** A day in UTC, as HetrixTools counts them, 2026-12-19, and its uptime. */
export type Day = { date: string; uptime: number | null };

let last: string[] = [];

/** The last 30 days to today, the same for every machine. */
function lastDays(now: number) {
  const today = new Date(now).toISOString().slice(0, 10);
  if (last[29] !== today) {
    last = Array.from({ length: 30 }, (_, index) => new Date(Date.parse(today) - (29 - index) * day).toISOString().slice(0, 10));
  }
  return last;
}

/**
 * A machine's last 30 days, each with its worst check's uptime; null on a day HetrixTools has no figures for, as before
 * a check was made or while it was not checking.
 */
export function thirtyDays(machine: Machine, now: number): Day[] {
  const known = new Map<string, number>();
  for (const { date, uptime } of machine.checks.flatMap((check) => check.days)) {
    if (uptime !== null) known.set(date, Math.min(uptime, known.get(date) ?? 100));
  }
  return lastDays(now).map((date) => ({ date, uptime: known.get(date) ?? null }));
}

/** How many times a machine was out on a day, planned work not counted. */
export const outagesOn = (machine: Machine, date: string) =>
  outagesOf(machine).filter(
    ({ start, end, maintenance }) => !maintenance && start.slice(0, 10) <= date && (end === null || end.slice(0, 10) >= date),
  ).length;

/**
 * The first of the 30 days with figures, when some of them have none: the row's uptime and its outages are counted
 * from then. Null when every day has figures, or none has.
 */
export function countedFrom(days: Day[]) {
  const counted = days.filter((entry) => entry.uptime !== null);
  return counted.length && counted.length < days.length ? counted[0]!.date : null;
}

/**
 * Since when a machine is as it is: down since its first check went down, up since its last outage ended, in the last
 * 30 days. Without one that would be when the check began, or a date older than any figure on the page, and the row's
 * uptime already says it better. When work on it began is known only once it has stopped answering.
 */
export function since(machine: Machine) {
  if (machine.state === "paused") return null;
  if (machine.state === "down") {
    return machine.checks.flatMap((check) => (check.state === "down" && check.since ? [check.since] : [])).sort()[0] ?? null;
  }
  const newest = outagesOf(machine)[0];
  if (!newest) return null;
  return machine.state === "up" ? newest.end : newest.end === null ? newest.start : null;
}

/**
 * A chart's present figure: the newest there is of its last hour, as New Relic has a step some minutes late. Null when
 * the hour has none, as when the machine is down: what it last sent is not how it is now.
 */
export const present = (values: (number | null)[]) =>
  values.slice(-6).reverse().find((value) => value !== null) ?? null;
