// Copies the drawing code from design (withquack/design) into src/art, so status.quack.host draws its pictures with the
// family's one renderer, kit and scenes. They live in design; change them there, then run this: `node design.mjs`, or
// `node design.mjs <path to design>`. Each copy starts with a line saying where it came from.
import fs from 'node:fs';
import path from 'node:path';

const from = path.resolve(process.argv[2] ?? '../design', 'src/art');
const to = path.resolve('src/art');

// The renderer, its pieces and scenes, and what draws the link card from them: cards.ts, and letters.ts, which sets
// the name on the card in Plex.
const files = ['voxel.ts', 'kit.ts', 'scenes.ts', 'cards.ts', 'letters.ts'];

fs.mkdirSync(to, { recursive: true });
for (const file of files) {
  const text = fs.readFileSync(path.join(from, file), 'utf8').replace(/\r\n/g, '\n');
  const note = `// Copied from design (src/art/${file}) by design.mjs. Change it there, then run \`node design.mjs\`.\n`;
  fs.writeFileSync(path.join(to, file), note + text);
}
console.log(`${files.length} files from ${from}`);
