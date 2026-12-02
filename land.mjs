// Copies Service Status from land (quack.host) into src, so status.quack.host shows the same page from the same
// files: the page itself, the components and data it draws with, the stylesheet and the pictures. They live in land;
// change them there, then run this: `node land.mjs`, or `node land.mjs <path to land>`. Each copy starts with a line
// saying where it came from. The layout and the 404 page are this site's own.
//
// One change is made on the way. This site has one page, so a link to any other page of quack.host's is written out
// to quack.host, and a link to Service Status leads here.
import fs from 'node:fs';
import path from 'node:path';

const land = path.resolve(process.argv[2] ?? '../land');

// From land's src, to the same place in this site's, but the page, which is this site's home page.
const pages = { 'pages/service-status.astro': 'pages/index.astro' };
const files = [
  'pages/service-status.astro',
  'pages/art/[name].svg.ts',
  'styles/global.css',
  'data/site.ts',
  'data/status.ts',
  'data/plane.ts',
  'components/art.astro',
  'components/box.astro',
  'components/button.astro',
  'components/cta-link.astro',
  'components/footer.astro',
  'components/goose-avatar.astro',
  'components/icon.astro',
  'components/lead.astro',
  'components/logo.astro',
  'components/navbar.astro',
  'components/plane-graphic.astro',
  'components/plane/plane-app.astro',
  'components/plane/sample.ts',
  'components/section.astro',
  'components/status-list.astro',
  'components/status-panel.ts',
  'components/status-places.ts',
  'components/status-row.astro',
];
// The pictures the layout, the logo and the QuackPlane drawing take from the site's root, and their caching rules.
const assets = ['mascot.svg', 'mascot.png', 'mascot-min.png', 'social-card.png', '_headers'];

/** A path on quack.host as this site links to it. */
const address = (pathname) => (pathname === '/service-status/' ? '/' : `https://quack.host${pathname}`);

/** The line that says where a copy came from, as a comment in the file's own language. */
function note(file) {
  const words = `Copied from land (src/${file}) by land.mjs. Change it there, then run \`node land.mjs\`.`;
  return file.endsWith('.css') ? `/* ${words} */\n` : `// ${words}\n`;
}

const icons = fs.readdirSync(path.join(land, 'src/icons')).map((name) => `icons/${name}`);

for (const file of [...files, ...icons]) {
  let text = fs.readFileSync(path.join(land, 'src', file), 'utf8').replace(/\r\n/g, '\n');
  if (!file.startsWith('icons/')) {
    text = text.replace(/(href(?:=|: )")(\/[^"#]*)/g, (_, start, pathname) => start + address(pathname));
    if (/href(?:=|: )"\//.test(text.replace(/href(?:=|: )"\/(?=["#])/g, ''))) throw new Error(`${file} still links into quack.host`);
    // In an .astro file the line goes inside the frontmatter, which has to come first.
    text = file.endsWith('.astro') ? text.replace(/^---\n/, `---\n${note(file)}`) : note(file) + text;
  }
  const to = path.join('src', pages[file] ?? file);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, text);
}

fs.mkdirSync('public', { recursive: true });
for (const asset of assets) fs.copyFileSync(path.join(land, 'public', asset), path.join('public', asset));

console.log(`${files.length + icons.length + assets.length} files from ${land}`);
