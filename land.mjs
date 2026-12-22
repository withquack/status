// Copies what Service Status shares with quack.host from land into src: the components it is built from, the
// stylesheet, the icons and the pictures, so status.quack.host reads as quack.host does. They live in land; change them
// there, then run this: `node land.mjs`, or `node land.mjs <path to land>`. Each copy starts with a line saying where
// it came from. The page and what only it uses (the list, its rows and their figures), the layout, the navbar and the
// 404 page are this site's own.
//
// The files are found by following imports from this site's own, so a file land adds or drops comes or goes with the
// next run. What is design's, copied by design.mjs, is left alone.
//
// One change is made on the way. A link to a page of quack.host's is written out to quack.host.
import fs from 'node:fs';
import path from 'node:path';

const land = path.resolve(process.argv[2] ?? '../land', 'src');
const here = path.resolve('src');

// The route that draws the pictures, and this site's own files.
const entries = ['pages/art/[name].svg.ts'];
const own = [
  'pages/index.astro',
  'pages/404.astro',
  // Draws the link card, quack.host's, from design's drawing code.
  'pages/cards/quack-host.png.ts',
  'layouts/layout.astro',
  'middleware.ts',
  'components/navbar.astro',
  'components/own-time.astro',
  'components/status-answer.ts',
  'components/status-figures.ts',
  'components/status-list.astro',
  'components/status-live.ts',
  'components/status-page.ts',
  'components/status-panel.ts',
  'components/status-places.ts',
  'components/status-row.astro',
  'components/status-words.ts',
  'data/status.ts',
  // Written by design's machines.mjs, from the ledger.
  'data/machines.ts',
];
// Design's, copied by design.mjs: its drawing code, what land takes from it too, and an icon land has not.
const designs = (file) => file.startsWith('art/') || ['keep.ts', 'lib/when.js'].includes(file);
const ownIcons = ['search.svg'];
// The pictures the layout, the logo, the link card and the QuackPlane drawing take from the site's root, and their
// caching rules, with the security headers of every page.
const assets = ['mascot.svg', 'mascot.png', 'mascot-min.png', '_headers'];

const marked = (text) => /^(---\n)?(\/\/|\/\*) Copied from land \(/.test(text.replace(/\r\n/g, '\n'));

/** The files under src a file imports, by their path from src: this site's own, or land's. */
function imports(file, root) {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  return [...text.matchAll(/(?:from|import)\s+"(\.{1,2}\/[^"?]+)(?:\?[^"]*)?"/g)].flatMap(([, spec]) => {
    const base = path.posix.join(path.posix.dirname(file), spec);
    const found = [base, `${base}.ts`, `${base}.astro`, `${base}/index.ts`].find(
      (name) =>
        !name.startsWith('../') &&
        (own.includes(name) || (fs.existsSync(path.join(land, name)) && fs.statSync(path.join(land, name)).isFile())),
    );
    return found ? [found] : [];
  });
}

// Everything this site's own files lead to in land, but what is design's.
const files = new Set();
const seen = new Set();
const queue = [...entries, ...own];
while (queue.length) {
  const file = queue.shift();
  if (seen.has(file) || designs(file)) continue;
  seen.add(file);
  const mine = own.includes(file);
  if (!mine) files.add(file);
  queue.push(...imports(file, mine ? here : land));
}

/** A path on quack.host as this site links to it. */
const address = (pathname) => `https://quack.host${pathname}`;

/** The line that says where a copy came from, as a comment in the file's own language. */
function note(file) {
  const words = `Copied from land (src/${file}) by land.mjs. Change it there, then run \`node land.mjs\`.`;
  return file.endsWith('.css') ? `/* ${words} */\n` : `// ${words}\n`;
}

// The copies from the last run go first, so a file land no longer uses goes with them, and so do land's icons.
for (const entry of fs.readdirSync(here, { recursive: true, withFileTypes: true })) {
  const file = path.join(entry.parentPath, entry.name);
  if (entry.isFile() && marked(fs.readFileSync(file, 'utf8'))) fs.rmSync(file);
}
for (const icon of fs.readdirSync(path.join(here, 'icons'))) {
  if (!ownIcons.includes(icon)) fs.rmSync(path.join(here, 'icons', icon));
}

for (const file of files) {
  let text = fs.readFileSync(path.join(land, file), 'utf8').replace(/\r\n/g, '\n');
  text = text.replace(/(href(?:=|: )")(\/[^"#]*)/g, (_, start, pathname) => start + address(pathname));
  if (/href(?:=|: )"\//.test(text.replace(/href(?:=|: )"\/(?=["#])/g, ''))) throw new Error(`${file} still links into quack.host`);
  // In an .astro file the line goes inside the frontmatter, which has to come first.
  text = file.endsWith('.astro') ? text.replace(/^---\n/, `---\n${note(file)}`) : note(file) + text;
  const to = path.join(here, file);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, text);
}

const icons = fs.readdirSync(path.join(land, 'icons')).filter((icon) => !ownIcons.includes(icon));

for (const icon of icons) {
  const text = fs.readFileSync(path.join(land, 'icons', icon), 'utf8').replace(/\r\n/g, '\n');
  fs.writeFileSync(path.join(here, 'icons', icon), text);
}

fs.mkdirSync('public', { recursive: true });
for (const asset of assets) fs.copyFileSync(path.join(land, '../public', asset), path.join('public', asset));

console.log(`${files.size + icons.length + assets.length} files from ${path.dirname(land)}`);
