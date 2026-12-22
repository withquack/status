/**
 * A picture for each place HetrixTools checks from, beside its name under
 * "How fast it answers": a 16 by 16 tile drawn square by square, as the
 * account button's goose is, in the palette's tones. One goose swims under
 * the Golden Gate. A place with no drawing of its own, of the twelve
 * HetrixTools has, gets the pin.
 *
 * Drawn at 32px, so a square is 2px; on a display scaled to 125%, 175% or
 * 225% the pixel rule in global.css brings it down, as it does the arrow,
 * so every square stays whole screen pixels.
 */
type Tile = {
  tone: string;
  /** Each character's color; "." is the tile's tone. */
  keys: Record<string, string>;
  grid: string[];
};

const tiles: Record<string, Tile> = {
  new_york: {
    tone: "#0043ce",
    keys: { Y: "#f1c21b", G: "#3ddbd9", g: "#009d9a", S: "#c6c6c6", s: "#8d8d8d" },
    grid: [
      "....Y...........",
      "...YYY..........",
      "...GGG..........",
      "....G...........",
      "....G..G.G.G....",
      "....G...GGG.....",
      ".....G.GGGGG....",
      ".....G..GgG.....",
      "......GGGGGG....",
      ".......GGGGgg...",
      ".......GGGGgg...",
      ".......GGGGG....",
      "......GGGGGGG...",
      ".....SSSSSSSSS..",
      "......sssssss...",
      ".....SSSSSSSSS..",
    ],
  },
  san_francisco: {
    tone: "#0072c3",
    keys: { R: "#fa4d56", W: "#003a6d", w: "#1192e8", O: "#f4f4f4", o: "#ff9c20" },
    grid: [
      "................",
      "..RR........RR..",
      "..RRR......RRR..",
      ".RRRR......RRRR.",
      "R.RR.R....R.RR.R",
      "R.RR..R..R..RR.R",
      "..RR...RR...RR..",
      "..RR........RR..",
      "RRRRRRRRRRRRRRRR",
      "..RR........RR..",
      "WWRRWWWWWWWWRRWW",
      "WWWWWWWWOoWWWWWW",
      "WWwwWWWWOWWWwwWW",
      "WWWWWOOOOWWWWWWW",
      "WWWWWWwwWWWWWWWW",
      "WWWWWWWWWWwwWWWW",
    ],
  },
  frankfurt: {
    tone: "#6929c4",
    keys: { T: "#e0e0e0", t: "#a8a8a8", L: "#f1c21b", M: "#31135e", m: "#8a3ffc" },
    grid: [
      ".......T........",
      "...T...T........",
      "..TTt.TTt.......",
      "..TTt.TTt..T....",
      "..TLt.TTt.TTt...",
      "..TTt.TLt.TTt...",
      "..TTt.TTt.TLt...",
      "..TTt.TTt.TTt.T.",
      "TtTTtTTLtTTTtTTt",
      "TtTLtTTTtTLTtTLt",
      "TtTTtTTTtTTTtTTt",
      "TtTTtTTTtTTTtTTt",
      "MMMMMMMMMMMMMMMM",
      "MmMMMMmMMMMmMMMM",
      "MMMMmMMMMMMMMMmM",
      "MMMMMMMMMmMMMMMM",
    ],
  },
  sydney: {
    tone: "#007d79",
    keys: { S: "#f4f4f4", s: "#c6c6c6", B: "#8d8d8d", W: "#004144", w: "#08bdba" },
    grid: [
      "................",
      "................",
      "...S............",
      "...SS...........",
      "...SSs....S.....",
      "..SSSSs...SS....",
      "..SSSSSs..SSs...",
      ".SSSSSSs.SSSSs..",
      ".SSSSSSSsSSSSs.S",
      "SSSSSSSSsSSSSSsS",
      "BBBBBBBBBBBBBBBB",
      "BBBBBBBBBBBBBBBB",
      "WWWWWWWWWWWWWWWW",
      "WWwwWWWWWWWwwWWW",
      "WWWWWWwwWWWWWWWW",
      "WWWWWWWWWWWWWwwW",
    ],
  },
};

const pin: Tile = {
  tone: "#393939",
  keys: { P: "#a8a8a8" },
  grid: [
    "................",
    "................",
    "......PPPP......",
    ".....PPPPPP.....",
    "....PPPPPPPP....",
    "....PPP..PPP....",
    "....PPP..PPP....",
    "....PPPPPPPP....",
    ".....PPPPPP.....",
    ".....PPPPPP.....",
    "......PPPP......",
    "......PPPP......",
    ".......PP.......",
    ".......PP.......",
    "................",
    "................",
  ],
};

/** A tile as SVG: its tone, then one path a color, each row's squares of that color merged. */
function svg(tile: Tile) {
  const runs: Record<string, string> = {};
  tile.grid.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const key = row.charAt(x);
      let end = x;
      while (end < row.length && row[end] === key) end++;
      if (key !== ".") runs[key] = `${runs[key] ?? ""}M${x} ${y}h${end - x}v1h${x - end}z`;
      x = end;
    }
  });
  const paths = Object.entries(runs)
    .map(([key, d]) => `<path fill="${tile.keys[key]}" d="${d}"/>`)
    .join("");
  return `<svg class="pixel-tile shrink-0" viewBox="0 0 16 16" width="32" height="32" shape-rendering="crispEdges" aria-hidden="true"><path fill="${tile.tone}" d="M0 0h16v16H0z"/>${paths}</svg>`;
}

const drawn = new Map(Object.entries(tiles).map(([place, tile]) => [place, svg(tile)]));
const drawnPin = svg(pin);

/** A place's tile, by HetrixTools' name for the place. */
export const placeTile = (place: string) => drawn.get(place) ?? drawnPin;
