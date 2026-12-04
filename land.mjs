// Copies Service Status from land (quack.host) into src, so status.quack.host shows the same page from the same
// files: the page itself, everything it imports, the stylesheet and the pictures. They live in land; change them
// there, then run this: `node land.mjs`, or `node land.mjs <path to land>`. Each copy starts with a line saying where
// it came from. The layout, the navbar and the 404 page are this site's own, and what they import is copied too.
//
// The files are found by following imports from the page, so a file land adds or drops comes or goes with the next
// run. The drawing code in src/art is design's, copied by design.mjs, and is left alone.
//
// One change is made on the way. This site has one page, so a link to any other page of quack.host's is written out
// to quack.host, and a link to Service Status leads here.
import fs from 'node:fs';
import path from 'node:path';

const land = path.resolve(process.argv[2] ?? '../land', 'src');
const here = path.resolve('src');

// The page, which is this site's home page, and the route that draws its pictures.
const pages = { 'pages/service-status.astro': 'pages/index.astro' };
const entries = ['pages/service-status.astro', 'pages/art/[name].svg.ts'];
const own = ['layouts/layout.astro', 'components/navbar.astro', 'pages/404.astro'];
// The pictures the layout, the logo and the QuackPlane drawing take from the site's root, and their caching rules.
const assets = ['mascot.svg', 'mascot.png', 'mascot-min.png', 'social-card.png', '_headers'];

const marked = (text) => /^(---\n)?(\/\/|\/\*) Copied from land \(/.test(text.replace(/\r\n/g, '\n'));

/** The files under src a file imports, by their path from src: in land if it is land's, here if it is this site's. */
function imports(file, root) {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  return [...text.matchAll(/(?:from|import)\s+"(\.{1,2}\/[^"?]+)(?:\?[^"]*)?"/g)].flatMap(([, spec]) => {
    const base = path.posix.join(path.posix.dirname(file), spec);
    const found = [base, `${base}.ts`, `${base}.astro`, `${base}/index.ts`].find(
      (name) => !name.startsWith('../') && fs.existsSync(path.join(land, name)) && fs.statSync(path.join(land, name)).isFile(),
    );
    return found ? [found] : [];
  });
}

// Everything the page and this site's own files lead to, but this site's own files and design's drawing code.
const files = new Set();
const queue = [...entries, ...own.flatMap((file) => imports(file, here))];
while (queue.length) {
  const file = queue.shift();
  if (files.has(file) || own.includes(pages[file] ?? file) || file.startsWith('art/')) continue;
  files.add(file);
  queue.push(...imports(file, land));
}

/** A path on quack.host as this site links to it. */
const address = (pathname) => (pathname === '/service-status/' ? '/' : `https://quack.host${pathname}`);

/** The line that says where a copy came from, as a comment in the file's own language. */
function note(file) {
  const words = `Copied from land (src/${file}) by land.mjs. Change it there, then run \`node land.mjs\`.`;
  return file.endsWith('.css') ? `/* ${words} */\n` : `// ${words}\n`;
}

// The copies from the last run go first, so a file land no longer uses goes with them. The icons are all land's.
for (const entry of fs.readdirSync(here, { recursive: true, withFileTypes: true })) {
  const file = path.join(entry.parentPath, entry.name);
  if (entry.isFile() && marked(fs.readFileSync(file, 'utf8'))) fs.rmSync(file);
}
fs.rmSync(path.join(here, 'icons'), { recursive: true, force: true });

for (const file of files) {
  let text = fs.readFileSync(path.join(land, file), 'utf8').replace(/\r\n/g, '\n');
  text = text.replace(/(href(?:=|: )")(\/[^"#]*)/g, (_, start, pathname) => start + address(pathname));
  if (/href(?:=|: )"\//.test(text.replace(/href(?:=|: )"\/(?=["#])/g, ''))) throw new Error(`${file} still links into quack.host`);
  // In an .astro file the line goes inside the frontmatter, which has to come first.
  text = file.endsWith('.astro') ? text.replace(/^---\n/, `---\n${note(file)}`) : note(file) + text;
  const to = path.join(here, pages[file] ?? file);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, text);
}

const icons = fs.readdirSync(path.join(land, 'icons'));
fs.mkdirSync(path.join(here, 'icons'));
for (const icon of icons) {
  const text = fs.readFileSync(path.join(land, 'icons', icon), 'utf8').replace(/\r\n/g, '\n');
  fs.writeFileSync(path.join(here, 'icons', icon), text);
}

fs.mkdirSync('public', { recursive: true });
for (const asset of assets) fs.copyFileSync(path.join(land, '../public', asset), path.join('public', asset));

console.log(`${files.size + icons.length + assets.length} files from ${path.dirname(land)}`);
