// Copied from design (src/keep.ts) by design.mjs. Change it there, then run `node design.mjs`.
/**
 * A number keeps what it counts, a month its day and a law its section, on
 * one line: "a 4 GiB server" never ends a line at the 4, "Cancel on December
 * 12" never at December, and "§ 3-4" never at its sign or its hyphen
 * (design.md, under Voice). Each page goes through here on its way out, from
 * the site's src/middleware.ts, and the space between the two becomes one
 * that does not break, so nobody has to remember to write it.
 *
 * Only the words of a page are read: its head, its tags and what they hold,
 * its scripts, and anything in code, which is copied as it stands, are left
 * as they are. Words a script writes later are its own to keep.
 *
 * It is design's (src/keep.ts): a site copies it with its design.mjs.
 */
const unit =
  '[KMGT]i?B|[kMG]bps|[MG]Hz|ms|px|(?:second|minute|hour|day|night|week|month|year|thread)s?';
const month =
  'January|February|March|April|May|June|July|August|September|October|November|December';

/**
 * What comes before such a space, and the space. Never by looking back for it (?<=): Service Status runs this in the
 * browser, and Safari before 16.4, an iPad on iPadOS 15, runs nothing of a script that does.
 */
const pairs = new RegExp(
  [
    `\\d (?=(?:${unit})\\b)`, // 4 GiB, 72 hours
    `\\b(?:${month}) (?=\\d{1,2}\\b)`, // December 12
    `\\b\\d{2}:\\d{2} (?=UTC\\b)`, // 03:12 UTC
    `\\b(?:NOK|USD|EUR) (?=\\d)`, // NOK 50,000
    `§ (?=\\d)`, // § 3-4
  ].join('|'),
  'g',
);
/** A law's section, § 3-4 or §§ 2-2 and 2-5, to where it ends: after each hyphen in it goes a word joiner, which nobody sees. */
const sections = /§[^.;()]*/g;

const together = (words: string) =>
  words
    .replace(pairs, (pair) => `${pair.slice(0, -1)}\u00a0`)
    .replace(sections, (law) => law.replace(/\d-(?=\d)/g, '$&\u2060'));

/** What is left alone, whole, or a single tag; then the words between two tags. */
const parts =
  /<(head|script|style|pre|code|textarea|svg)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->|<(?:"[^"]*"|'[^']*'|[^>"'])*>|[^<]+/gi;

export const kept = (html: string) =>
  html.replace(parts, (part) => (part[0] === '<' ? part : together(part)));

/** A page, its numbers kept; anything that is not a page, as it came. */
export const keep = async (response: Response) =>
  response.headers.get('content-type')?.includes('text/html')
    ? new Response(kept(await response.text()), response)
    : response;
