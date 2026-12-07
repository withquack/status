// Copied from design (src/art/letters.ts) by design.mjs. Change it there, then run `node design.mjs`.
/**
 * Words set as outlines in IBM Plex, for pictures that leave our pages,
 * such as link cards: a PNG made from an SVG has no fonts of its own, so
 * every letter is written into it as a path. The fonts are the same
 * files the sites serve, from @fontsource, read when the site is built.
 * Pairs are kerned as Plex's own tables say.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
// opentype.js is published as CommonJS: its functions are on the default export.
import opentype, { type Font } from "opentype.js";

const files = {
  light: "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-300-normal.woff",
  regular: "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff",
  semibold: "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff",
  mono: "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff",
} as const;

export type Face = keyof typeof files;

const require = createRequire(import.meta.url);
const loaded = new Map<Face, Font>();

function font(face: Face): Font {
  let found = loaded.get(face);
  if (!found) {
    const bytes = readFileSync(require.resolve(files[face]));
    found = opentype.parse(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    );
    loaded.set(face, found);
  }
  return found;
}

/** How wide a line of text is, in pixels. */
export const measure = (text: string, face: Face, size: number) =>
  font(face).getAdvanceWidth(text, size, { kerning: true });

/** How far Plex's capitals rise above the baseline, in pixels. */
export const capHeight = (face: Face, size: number) => {
  const own = font(face);
  return ((own.tables.os2?.sCapHeight ?? 698) / own.unitsPerEm) * size;
};

/**
 * One line of text as an SVG path, its baseline at `y` and its start at
 * `x`. The coordinates are kept to two decimals, which no one can see at
 * any size a card is shown, and which keeps the file small.
 */
export function line(
  text: string,
  options: { face: Face; size: number; x: number; y: number; fill: string },
): string {
  const { face, size, x, y, fill } = options;
  const d = font(face)
    .getPath(text, x, y, size, { kerning: true })
    .toPathData({ decimalPlaces: 2, flipY: false });
  return `<path d="${d}" fill="${fill}"/>`;
}
