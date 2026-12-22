// Copied from design (src/art/cards.ts) by design.mjs. Change it there, then run `node design.mjs`.
/**
 * Link cards: the picture a link to one of our pages shows where it is
 * pasted, in Discord, a message or a post. Every site's pages say which
 * card is theirs in their head (og:image), and the site draws it when it
 * is built, from this file, as it draws its scenes.
 *
 * A card is the page's own picture, on the ground it stands on there,
 * with the QuackHost goose and name in its corner. It holds no other
 * words: wherever a card is shown, the page's title and description are
 * shown beside it, as text, so words in the picture would say them twice.
 */
import { capHeight, line, measure } from "./letters";
import { scenes, type SceneName } from "./scenes";
import type { Art, Frame } from "./voxel";

/** What a link card is drawn at: the size every service that shows one asks for. */
export const linkCard: Frame = { width: 1200, height: 630 };

/** What GitHub draws a repository's preview at, for its social preview setting. */
export const repositoryCard: Frame = { width: 1280, height: 640 };

export interface Card {
  /** The page's picture, or pictures side by side, as the page shows them. */
  pictures: SceneName[];
  /** The ground the picture stands on in the page. */
  ground: string;
  /** The pages that show this card, in words, for the design site. */
  for: string;
}

/**
 * The grounds, by where the picture stands on its page: the home page's
 * sky (Blue 90), the page itself (Gray 100), and the box tones of the
 * pictures that have one (Carbon's 80 steps, as on quack.host).
 */
const grounds = {
  sky: "#001d6c",
  page: "#161616",
  purple: "#491d8b",
  blue: "#002d9c",
  cyan: "#003a6d",
  teal: "#004144",
  green: "#044317",
  magenta: "#740937",
} as const;

/**
 * Every card, by name. A page with a picture of its own takes that
 * picture's card; every other page takes its site's.
 */
export const cards = {
  "quack-host": {
    pictures: ["island"],
    ground: grounds.sky,
    for: "quack.host's pages without a picture of their own, and Service Status",
  },
  hardware: {
    pictures: ["hardware"],
    ground: grounds.purple,
    for: "quack.host/hardware",
  },
  vault: {
    pictures: ["java", "bedrock", "terraria", "hytale", "valheim", "plane"],
    ground: grounds.page,
    for: "QuackVault's home page",
  },
  java: {
    pictures: ["java"],
    ground: grounds.green,
    for: "QuackVault's Minecraft: Java Edition guides",
  },
  bedrock: {
    pictures: ["bedrock"],
    ground: grounds.blue,
    for: "QuackVault's Minecraft: Bedrock Edition guides",
  },
  terraria: {
    pictures: ["terraria"],
    ground: grounds.teal,
    for: "QuackVault's Terraria guides",
  },
  hytale: {
    pictures: ["hytale"],
    ground: grounds.purple,
    for: "QuackVault's Hytale guides",
  },
  valheim: {
    pictures: ["valheim"],
    ground: grounds.magenta,
    for: "QuackVault's Valheim guides",
  },
  plane: {
    pictures: ["plane"],
    ground: grounds.cyan,
    for: "QuackPlane, and QuackVault's QuackPlane guides",
  },
} satisfies Record<string, Card>;

export type CardName = keyof typeof cards;

/**
 * The public repositories' previews, by repository: the picture its
 * README opens with, so a link to the code looks like the site it makes.
 */
export const repositories = {
  land: { ...cards["quack-host"], for: "withquack/land" },
  vault: { ...cards.vault, for: "withquack/vault" },
  status: { pictures: ["up"], ground: grounds.page, for: "withquack/status" },
  plane: { ...cards.plane, for: "withquack/plane" },
} satisfies Record<string, Card>;

/** A picture's paths by day, unwrapped, and the box they are drawn in: a card is drawn once, so it cannot know the hour. */
export const inner = (art: Art) => {
  const box = art.svg.match(/viewBox="([^"]+)"/)![1].split(" ").map(Number);
  const body = (art.svg.match(/<path[^>]*>/g) ?? []).filter((path) => !path.includes("display=")).join("");
  return { box, body };
};

/**
 * A picture cut to its own drawing, with `padding` around it. A scene that
 * shares a frame with others comes with that frame's empty room around it;
 * alone on a card, it has no neighbors to keep in step with, and is drawn
 * as large as the card lets it be.
 */
export function trimmed(art: Art, padding = 4): Art {
  const { body } = inner(art);
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [, d] of body.matchAll(/ d="([^"]+)"/g))
    for (const [, x, y] of d.matchAll(/(-?[\d.]+(?:e-?\d+)?) (-?[\d.]+(?:e-?\d+)?)/g)) {
      xs.push(Number(x));
      ys.push(Number(y));
    }
  const minX = Math.min(...xs) - padding;
  const minY = Math.min(...ys) - padding;
  const width = Math.max(...xs) + padding - minX;
  const height = Math.max(...ys) + padding - minY;
  return {
    width,
    height,
    svg: `<svg viewBox="${minX} ${minY} ${width} ${height}">${body}</svg>`,
  };
}

/**
 * The goose and the name, as in every site's header, set at `size`
 * pixels tall, its top left corner at `x`, `y`. The goose's drawing is
 * passed in as its SVG source, as each site keeps its own copy.
 */
function mark(mascot: string, x: number, y: number, size: number) {
  const box = mascot.match(/viewBox="([^"]+)"/)![1];
  const paths = [...mascot.matchAll(/<path[^>]*\/>/g)].map(([path]) => path).join("");
  const goose = `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${box}" fill="none">${paths}</svg>`;
  // The name is half the goose's size, its capitals centered on the goose,
  // and starts a sixth of the goose's size after it.
  const text = "QuackHost";
  const type = Math.round(size / 2);
  const start = x + size + Math.round(size / 6);
  const name = line(text, {
    face: "semibold",
    size: type,
    x: start,
    y: Math.round(y + (size + capHeight("semibold", type)) / 2),
    fill: "#ffffff",
  });
  return {
    svg: goose + name,
    right: Math.ceil(start + measure(text, "semibold", type)),
  };
}

/**
 * A card as an SVG document, `frame` in size. The pictures stand side by
 * side on one line at one scale, as large as the card lets them be, and
 * centered, so a square cut from the middle, as some apps show a card,
 * still holds them.
 */
export function draw(card: Card, mascot: string, frame: Frame = linkCard): string {
  // Each picture cut to its drawing. Scenes that share a frame are drawn
  // standing on its bottom edge, so cut, they still stand on one line.
  return drawn(card.pictures.map((name) => trimmed(scenes[name]())), card.ground, mascot, frame);
}

/** The same, from pictures that are no scenes, as a place in someone's world (world.ts) is. */
export function drawn(arts: Art[], ground: string, mascot: string, frame: Frame = linkCard): string {
  const { width, height } = frame;
  const margin = Math.round(height * 0.1);
  const markSize = Math.round(height * 0.1);
  const corner = mark(mascot, margin, margin, markSize);
  const gaps = Math.round(width * 0.04) * (arts.length - 1);
  const row = {
    width: arts.reduce((sum, art) => sum + art.width, 0),
    height: Math.max(...arts.map((art) => art.height)),
  };
  // The pictures take whichever room draws them larger: the card's whole
  // width under the mark, or its whole height between the mark and its
  // mirror on the right, since they are centered. In it they are centered
  // both ways.
  const under = margin + markSize + Math.round(margin / 2);
  const rooms = [
    { top: under, width: width - margin * 2, height: height - margin - under },
    {
      top: margin,
      width: width - (corner.right + Math.round(margin / 2)) * 2,
      height: height - margin * 2,
    },
  ].map((room) => ({
    ...room,
    scale: Math.min((room.width - gaps) / row.width, room.height / row.height),
  }));
  const { top, height: tall, scale } = rooms.reduce((a, b) => (b.scale > a.scale ? b : a));
  const drawn = row.width * scale + gaps;
  let left = Math.round((width - drawn) / 2);
  const bottom = Math.round(top + (tall + row.height * scale) / 2);

  const placed = arts
    .map((art) => {
      const { box, body } = inner(art);
      const w = art.width * scale;
      const h = art.height * scale;
      const svg = `<svg x="${left.toFixed(2)}" y="${(bottom - h).toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" viewBox="${box.join(" ")}" stroke-linejoin="round">${body}</svg>`;
      left += w + gaps / Math.max(arts.length - 1, 1);
      return svg;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="${ground}"/>${placed}${corner.svg}</svg>`;
}

/** A card as a PNG, which every service that shows one can read. */
export async function png(svg: string): Promise<Uint8Array> {
  const { default: sharp } = await import("sharp");
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}
