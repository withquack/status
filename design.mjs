// Copies what status.quack.host takes from design (AyeMate/design): the drawing code, so its pictures are drawn with
// the family's one renderer, kit and scenes; keep.ts, which keeps a number beside its unit; when.js, which says a moment
// in UTC on a server and in the reader's own time in their browser; and the search icon. They live in design; change
// them there, then run this: `node design.mjs`, or `node design.mjs <path to design>`. Each copy but the icon starts
// with a line saying where it came from.
import fs from 'node:fs';
import path from 'node:path';

const design = path.resolve(process.argv[2] ?? '../design');
const here = path.resolve('src');

/** Each file by its path in design, and here under src. */
const files = [
  // The renderer, its pieces and scenes; what shows them by night; and what draws the link card from them: cards.ts,
  // and letters.ts, which sets the name on the card in Plex.
  ...['voxel.ts', 'kit.ts', 'scenes.ts', 'night.astro', 'cards.ts', 'letters.ts'].map((name) => [`src/art/${name}`, `art/${name}`]),
  ['src/keep.ts', 'keep.ts'],
  ['drawings/join/src/lib/when.js', 'lib/when.js'],
  // The rest of the icons are land's (land.mjs).
  ['src/icons/search.svg', 'icons/search.svg'],
];

for (const [from, to] of files) {
  const text = fs.readFileSync(path.join(design, from), 'utf8').replace(/\r\n/g, '\n');
  const note = `// Copied from design (${from}) by design.mjs. Change it there, then run \`node design.mjs\`.\n`;
  const file = path.join(here, to);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // In an .astro file the line goes inside the frontmatter, which has to come first.
  fs.writeFileSync(file, to.endsWith('.svg') ? text : to.endsWith('.astro') ? text.replace(/^---\n/, `---\n${note}`) : note + text);
}
console.log(`${files.length} files from ${design}`);
