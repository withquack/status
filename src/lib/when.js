// Copied from design (drawings/join/src/lib/when.js) by design.mjs. Change it there, then run `node design.mjs`.
/**
 * A moment as the page says it (design.md, Voice): on the 24-hour clock, as
 * a server's log writes it; within a week by its day, and further off by
 * its date, the month in words.
 *
 * It is plain JavaScript with nothing imported, as it runs twice, from this
 * one file: on the server, which cannot know the reader's time zone and so
 * says UTC, and at the end of the page in their browser, which says the
 * same moment in their own time before anything is drawn
 * (components/own-time.astro). So a page read without scripts is still true.
 *
 * @param {"at" | "ahead" | "clock" | "since" | "row" | "until" | "day"} form at: when something happened, after a verb, "at 22:14",
 *   "yesterday at 22:14", "on Monday at 22:14", "on December 6". ahead: when something will, "tomorrow at 22:14". clock: the
 *   time of day alone. since: after that word, "22:14", "yesterday at 22:14", "Monday at 22:14", "December 6". row: in a
 *   list its reader finds a day in, "Saturday, December 5, 18:12", "Today, December 7, 03:12". until: the end of a stretch
 *   that began at `now`, "18:44" on the same day, "December 6, 00:12" on another. day: the day alone, for what is told
 *   apart by it, "today", "yesterday", "Friday", "November 21".
 * @param {string} iso the moment
 * @param {string | number | Date} now the moment it is read at
 * @param {boolean} utc in UTC, saying so, or in the reader's own time
 * @returns {string}
 */
export function when(form, iso, now, utc) {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  /** A date's year, month, day, weekday, hour and minute, where it is read. */
  const read = (/** @type {string | number | Date} */ value) => {
    const date = new Date(value);
    return utc
      ? [date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCDay(), date.getUTCHours(), date.getUTCMinutes()]
      : [date.getFullYear(), date.getMonth(), date.getDate(), date.getDay(), date.getHours(), date.getMinutes()];
  };
  const [year, month, day, weekday, hour, minute] = read(iso);
  const [thisYear, thisMonth, today] = read(now);
  const clock = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}${utc ? "\u00a0UTC" : ""}`;
  if (form === "clock") return clock;
  const date = `${months[month]}\u00a0${day}${year === thisYear ? "" : `, ${year}`}`;
  const away = Math.round((Date.UTC(year, month, day) - Date.UTC(thisYear, thisMonth, today)) / 86400000);
  if (form === "row") return `${away === 0 ? "Today" : away === -1 ? "Yesterday" : days[weekday]}, ${date}, ${clock}`;
  if (form === "until") return away === 0 ? clock : `${date}, ${clock}`;
  if (form === "day") return away >= 0 ? "today" : away === -1 ? "yesterday" : away > -7 ? days[weekday] : date;
  const apart = form === "ahead" ? away : -away;
  const on = form === "since" ? "" : "on ";
  if (apart <= 0) return form === "since" ? clock : `at ${clock}`;
  if (apart === 1) return `${form === "ahead" ? "tomorrow" : "yesterday"} at ${clock}`;
  if (apart < 7) return `${on}${days[weekday]} at ${clock}`;
  return `${on}${date}`;
}
