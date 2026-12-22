// Copied from design (src/art/kit.ts) by design.mjs. Change it there, then run `node design.mjs`.
/**
 * The building set for QuackHost's illustrations: block kinds, the goose,
 * and the objects it shares its scenes with. Each piece draws itself into
 * a Scene at a given spot. Positions are in units (a quarter of a block)
 * and name the piece's back corner at ground level.
 *
 * A piece is described once, facing the viewer's left: x runs across it,
 * y runs toward its front and z is up. Asked to face right, it is drawn
 * mirrored.
 */
import {
  BLOCK,
  type BlockKind,
  type BoxOptions,
  type Scene,
  type Shade,
  type Vec,
} from "./voxel";

/* ------------------------------------------------------------------ */
/* Blocks                                                              */
/* ------------------------------------------------------------------ */

const dirt = { left: "#6b4a34", right: "#4e3524" };
const grassLip: Shade = { top: "#42be65", left: "#24a148", right: "#198038" };
const snowLip: Shade = { top: "#f2f4f8", left: "#dde1e6", right: "#c1c7cd" };

export const kinds = {
  grass: { top: "#42be65", ...dirt, lip: grassLip },
  // A second, slightly darker green, so a lawn is not one flat color.
  grassDark: { top: "#3bb45d", ...dirt, lip: grassLip },
  dirt: { top: "#7d573d", ...dirt },
  stone: { top: "#8d8d8d", left: "#6f6f6f", right: "#525252" },
  deepStone: { top: "#6f6f6f", left: "#5a5a5a", right: "#424242" },
  bedrock: { top: "#525252", left: "#424242", right: "#333333" },
  concrete: { top: "#c6c6c6", left: "#a8a8a8", right: "#8d8d8d" },
  water: { top: "#4589ff", left: "#0f62fe", right: "#0043ce" },
  trunk: { top: "#7d573d", left: "#5c3d28", right: "#46301f" },
  leaves: { top: "#24a148", left: "#198038", right: "#0e6027" },
  // What turns up underground.
  gold: { top: "#fddc69", left: "#f1c21b", right: "#d2a106" },
  amethyst: { top: "#be95ff", left: "#a56eff", right: "#8a3ffc" },
  crystal: { top: "#3ddbd9", left: "#08bdba", right: "#009d9a" },
  lava: { top: "#ffb784", left: "#ff832b", right: "#eb6200", gives: { color: "#ff832b", reach: 3 } },
  // Winter: where a server is kept cold.
  snow: { top: "#f2f4f8", ...dirt, lip: snowLip },
  snowDark: { top: "#dde1e6", ...dirt, lip: snowLip },
} satisfies Record<string, BlockKind>;

export type KindName = keyof typeof kinds;

/**
 * Turns a small map into blocks. Each row runs along x, rows stack along
 * y, and every character names a kind through the legend ("." is empty).
 * `height` lifts a cell by that many blocks, `depth` continues it
 * downwards, and `below` names what the lower blocks are made of.
 */
export function ground(
  layout: string[],
  legend: Record<
    string,
    { kind: KindName; height?: number; depth?: number; below?: KindName }
  >,
): Map<string, BlockKind> {
  const blocks = new Map<string, BlockKind>();
  layout.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      const entry = legend[cell];
      if (!entry) return;
      const top = entry.height ?? 0;
      const depth = entry.depth ?? 0;
      for (let z = top; z >= -depth; z--) {
        const kind = z === top ? entry.kind : (entry.below ?? "dirt");
        blocks.set(`${x},${y},${z}`, kinds[kind]);
      }
    });
  });
  return blocks;
}

/**
 * A floating piece of land. In the map, g is grass, G and H are grass
 * one and two blocks higher, and w is water. The land is thickest in the
 * middle, `thickness` blocks under the surface at most, and thins out
 * toward the edges, to `thinnest` blocks at least. A block that would show
 * only as a sliver under the one in front of it is left out.
 */
export function floating(
  surface: string[],
  thickness: number,
  thinnest = 1,
): Map<string, BlockKind> {
  const blocks = new Map<string, BlockKind>();
  const width = Math.max(...surface.map((row) => row.length));
  const centerX = (width - 1) / 2;
  const centerY = (surface.length - 1) / 2;
  const isLand = (x: number, y: number) => (surface[y]?.[x] ?? ".") !== ".";
  const depthAt = (x: number, y: number): number => {
    const distance = Math.hypot(x - centerX, y - centerY);
    const jitter = (((x * 7 + y * 13) % 5) - 2) * 0.35;
    let depth = Math.min(
      thickness,
      Math.max(thinnest, Math.round(thickness + 0.4 - 1.1 * distance + jitter)),
    );
    // How far down the columns in front hide each of its two sides, in blocks:
    // a step forward stands three sevenths of a block lower on screen.
    const hidden = [1, 0].map((left) => {
      let down = 0;
      for (let step = 0; step < width; step++) {
        for (const [ax, ay] of [[x + step, y + step], [x + step + 1 - left, y + step + left]]) {
          if (ax + ay > x + y && isLand(ax, ay))
            down = Math.max(down, depthAt(ax, ay) + ((ax + ay - x - y) * 3) / 7);
        }
      }
      return down;
    });
    while (depth > thinnest && hidden.some((down) => depth > down && depth - down < 0.5)) depth--;
    return depth;
  };

  surface.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      if (cell === ".") return;
      const top = cell === "H" ? 2 : cell === "G" ? 1 : 0;
      const depth = depthAt(x, y);

      for (let z = top; z >= -depth; z--) {
        let kind: BlockKind;
        if (z === top) {
          if (cell === "w") kind = kinds.water;
          else kind = (x * 5 + y * 3) % 4 === 0 ? kinds.grassDark : kinds.grass;
        } else if (z >= -1) kind = kinds.dirt;
        else kind = z <= -3 ? kinds.deepStone : kinds.stone;
        blocks.set(`${x},${y},${z}`, kind);
      }
    });
  });
  return blocks;
}

/**
 * Plants a tree in a set of blocks, on top of block [x, y, z]. `trunk`
 * is its height in blocks; the leaves start level with the top of it.
 */
export function tree(
  blocks: Map<string, BlockKind>,
  [x, y, z]: Vec,
  trunk = 3,
  pointed = true,
) {
  const crown = z + trunk;
  for (let level = z + 1; level <= crown; level++)
    blocks.set(`${x},${y},${level}`, kinds.trunk);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      if (dx !== 0 || dy !== 0)
        blocks.set(`${x + dx},${y + dy},${crown}`, kinds.leaves);
      if (dx === 0 || dy === 0)
        blocks.set(`${x + dx},${y + dy},${crown + 1}`, kinds.leaves);
    }
  }
  if (pointed) blocks.set(`${x},${y},${crown + 2}`, kinds.leaves);
}

/** The height, in units, of the top of a block at block-level `z`. */
export const topOf = (z = 0) => (z + 1) * BLOCK;

/* ------------------------------------------------------------------ */
/* Placing pieces                                                      */
/* ------------------------------------------------------------------ */

/** Which way a piece faces: toward the viewer's left or right. */
export type Facing = "left" | "right";

/**
 * A pen for drawing one piece at `origin`. Everything is given in the
 * piece's own coordinates; facing right swaps x and y on the way out,
 * which mirrors the piece and keeps its parts in a paintable order.
 */
function place(scene: Scene, [ox, oy, oz]: Vec, facing: Facing = "left") {
  const flip = facing === "right";
  const spot = ([x, y, z]: Vec): Vec =>
    flip ? [ox + y, oy + x, oz + z] : [ox + x, oy + y, oz + z];

  const pen = {
    /** Drawn mirrored: what is written on it is written the other way round. */
    flipped: flip,
    /** Where a spot on the piece ends up in the scene. */
    spot,
    box(
      at: Vec,
      [w, d, h]: Vec,
      shade: Shade,
      options?: BoxOptions,
    ) {
      scene.box(spot(at), flip ? [d, w, h] : [w, d, h], shade, options);
      return pen;
    },
    /** A box nobody sees, for its shadow. */
    shade(at: Vec, [w, d, h]: Vec) {
      scene.shade(spot(at), flip ? [d, w, h] : [w, d, h]);
      return pen;
    },
    /** Parts of it that give light themselves, and keep their color at night. */
    glows(parts: () => void) {
      scene.glows(parts);
      return pen;
    },
    /** What its light reaches at night, in blocks, from a spot on it. */
    light(at: Vec, color: string, reach: number, strength?: number) {
      scene.light(spot(at), color, reach, strength);
      return pen;
    },
    /** A flat patch on the piece's side: its +x face. */
    side(
      at: Vec,
      length: number,
      height: number,
      fill: string,
      opacity?: number,
    ) {
      if (flip) scene.patchLeft(spot(at), length, height, fill, opacity);
      else scene.patchRight(spot(at), length, height, fill, opacity);
      return pen;
    },
    /** A flat patch on the piece's front: its +y face. */
    front(
      at: Vec,
      length: number,
      height: number,
      fill: string,
      opacity?: number,
    ) {
      if (flip) scene.patchRight(spot(at), length, height, fill, opacity);
      else scene.patchLeft(spot(at), length, height, fill, opacity);
      return pen;
    },
    /** A flat patch lying on top of the piece. */
    top(at: Vec, width: number, depth: number, fill: string, opacity?: number) {
      if (flip) scene.patchTop(spot(at), depth, width, fill, opacity);
      else scene.patchTop(spot(at), width, depth, fill, opacity);
      return pen;
    },
  };
  return pen;
}

/* ------------------------------------------------------------------ */
/* Colors                                                             */
/* ------------------------------------------------------------------ */

const feathers: Shade = { top: "#ffffff", left: "#e8e8e8", right: "#cfcfcf" };
const bill: Shade = { top: "#ffb85c", left: "#ff9c20", right: "#e67e00" };
const wood: Shade = { top: "#9a6b3f", left: "#7d573d", right: "#5c3d28" };
const darkWood: Shade = { top: "#7d573d", left: "#5c3d28", right: "#46301f" };
const iron: Shade = { top: "#e0e0e0", left: "#c6c6c6", right: "#a8a8a8" };
const steel: Shade = { top: "#a8a8a8", left: "#8d8d8d", right: "#6f6f6f" };
const gold: Shade = kinds.gold;
// Its darkest side is a step lighter than Layer, which most pictures stand on:
// a side in Layer's own gray is a hole in the picture.
const casing: Shade = { top: "#6f6f6f", left: "#525252", right: "#393939" };
const red: Shade = { top: "#ff8389", left: "#fa4d56", right: "#da1e28" };
// A step under the goose's white, so it stays the whitest thing there is, and
// no side in the White theme's Layer, which would be a hole on that ground.
const paper: Shade = { top: "#f2f4f8", left: "#dde1e6", right: "#c1c7cd" };
/** What a flame or a lamp gives at night. */
const lamplight = "#ffb652";
const lampOn: Shade = { top: "#fff1c2", left: "#fddc69", right: "#f1c21b" };

/* ------------------------------------------------------------------ */
/* The goose                                                           */
/* ------------------------------------------------------------------ */

export interface GooseOptions {
  facing?: Facing;
  /** A horned helmet, a headset with a microphone, a hard hat, a guard's crested steel cap, or a scarf. */
  wears?: "helmet" | "headset" | "hardHat" | "guard" | "scarf";
  /** What it carries in its bill: a key, a letter, a lantern, or a bill, paid or to pay. */
  holds?: "key" | "letter" | "lantern" | "paid" | "unpaid";
  /** Asleep, lying with its head on the ground; or flying, wings out and neck stretched. */
  pose?: "asleep" | "flying";
}

/** Dots on a piece's front, from rows of "#", the top row first. */
function dots(
  pen: ReturnType<typeof place>,
  [x, y, z]: Vec,
  rows: string[],
  dot: number,
  fill: string,
) {
  rows.forEach((row, line) => {
    // Mirrored, a row is laid out from its other end, so it still reads.
    const cells = pen.flipped ? [...row].reverse() : [...row];
    cells.forEach((cell, index) => {
      if (cell !== "#") return;
      pen.front(
        [x + index * dot, y, z + (rows.length - 1 - line) * dot],
        dot,
        dot,
        fill,
      );
    });
  });
}

const tick = ["....#", "...#.", "#.#..", ".#..."];

/**
 * The goose. It stands 4 units wide and about 11 long from tail to bill,
 * so give it a little under three blocks of ground. Asleep it is as long
 * and a third as tall; flying, its wings reach 5 units out on each side,
 * and `at` is the air under its body.
 */
export function goose(scene: Scene, at: Vec, options: GooseOptions = {}) {
  scene.bright(() => drawGoose(scene, at, options));
}

function drawGoose(scene: Scene, at: Vec, options: GooseOptions) {
  const pen = place(scene, at, options.facing);
  // The wing sits on whichever side faces the viewer, a shade darker.
  const wing = options.facing === "right" ? "#cfcfcf" : "#b3b3b3";

  if (options.pose === "asleep") {
    pen
      .box([1, 0, 2], [2, 1, 2], feathers) // tail
      .box([0, 1, 0], [4, 6, 3], feathers) // body, on the ground
      .side([4, 2, 1], 4, 2, wing) // wing
      .box([4, 3.4, 0], [1.2, 1.6, 0.6], bill) // one foot, poking out
      .box([1, 7, 0], [2, 3, 2], feathers) // head, laid down
      .box([1, 10, 0], [2, 2, 1], bill) // bill
      .side([3, 8, 1], 1.2, 0.35, "#161616"); // eye, shut
    return;
  }

  if (options.pose === "flying") {
    pen
      .box([-5, 2.5, 3.4], [5, 3.5, 0.8], feathers) // far wing
      .top([-5, 2.5, 4.2], 1.6, 3.5, "#b3b3b3") // and its tip
      .box([0.5, -1.4, 2.2], [1, 1.6, 0.6], bill) // feet, trailing
      .box([2.5, -1.4, 2.2], [1, 1.6, 0.6], bill)
      .box([1, 0, 3], [2, 1, 1.6], feathers) // tail
      .box([0, 1, 2], [4, 6, 3], feathers) // body
      .box([1, 7, 3], [2, 2, 1.6], feathers) // neck, stretched
      .box([1, 9, 3], [2, 2.6, 2], feathers) // head
      .box([1, 11.6, 3.2], [2, 2, 1], bill) // bill
      .side([3, 10, 4], 1, 1, "#161616") // eye
      .box([4, 2.5, 3.4], [5, 3.5, 0.8], feathers) // near wing
      .top([7.4, 2.5, 4.2], 1.6, 3.5, "#b3b3b3"); // and its tip
    return;
  }

  // Painted back to front.
  pen
    .shade([0, 1, 0], [4, 6, 2]) // no light under its belly
    .box([0, 4, 0], [1, 2, 1], bill) // far foot
    .box([0, 4, 1], [1, 1, 1], bill) // far leg
    .box([3, 4, 0], [1, 2, 1], bill) // near foot
    .box([3, 4, 1], [1, 1, 1], bill) // near leg
    .box([1, 0, 4], [2, 1, 2], feathers) // tail
    .box([0, 1, 2], [4, 6, 3], feathers) // body
    .side([4, 2, 3], 4, 2, wing) // wing
    .box([1, 6, 5], [2, 1, 3], feathers); // neck
  if (options.wears === "scarf") {
    pen
      .box([0.7, 5.7, 5.6], [2.6, 1.6, 1], red) // wound round the neck
      .side([4, 5.8, 3.4], 1, 1.6, red.right); // and its end, down the chest
  }
  pen
    .box([1, 6, 8], [2, 3, 2], feathers) // head
    .box([1, 9, 8], [2, 2, 1], bill) // bill
    .side([3, 7, 9], 1, 1, "#161616"); // eye

  if (options.wears === "helmet") {
    pen
      .box([0, 6, 10], [1, 1, 2], iron) // far horn
      .box([1, 6, 10], [2, 3, 1], steel) // cap
      .box([3, 6, 10], [1, 1, 2], iron); // near horn, behind the eye
  }

  if (options.wears === "headset") {
    pen
      .box([0.8, 6.1, 10], [2.4, 0.9, 0.5], casing) // band
      .box([3, 6, 8.3], [0.7, 1, 1.7], casing) // ear cup, behind the eye
      .box([3, 7, 8], [0.5, 2.4, 0.5], casing) // microphone boom
      .box([3, 9.2, 7.8], [0.8, 0.8, 0.8], casing); // microphone
  }

  if (options.wears === "hardHat") {
    pen
      .box([0.6, 5.6, 10], [2.8, 3.6, 1.6], gold) // shell
      .box([1.2, 6.2, 11.6], [1.6, 2.4, 0.6], gold) // and the top of it
      .box([0.6, 9.2, 10], [2.8, 1.4, 0.5], gold); // peak, over the bill
  }

  if (options.wears === "guard") {
    pen
      .box([0.7, 5.6, 10], [2.6, 3.7, 1.2], steel) // cap
      .box([3, 5.6, 8.1], [0.4, 1.2, 1.8], steel) // cheek plate, behind the eye
      .box([1.5, 4.9, 10.2], [1, 0.7, 2.4], red) // crest, down the back
      .box([1.5, 5.6, 11.2], [1, 3.4, 1.4], red); // and over the top
  }

  if (options.holds === "key") {
    // It hangs from the bill by its ring: teeth, shaft, then the ring's four sides.
    pen
      .box([2.3, 11, 2.6], [1, 0.5, 0.6], gold)
      .box([2.3, 11, 3.8], [0.8, 0.5, 0.6], gold)
      .box([1.7, 11, 2.6], [0.6, 0.5, 3.4], gold)
      .box([0.75, 11, 6], [2.5, 0.5, 0.6], gold)
      .box([0.75, 11, 6.6], [0.6, 0.5, 1.4], gold)
      .box([2.65, 11, 6.6], [0.6, 0.5, 1.4], gold)
      .box([0.75, 11, 8], [2.5, 0.5, 0.6], gold);
  }
  if (options.holds === "letter") {
    pen.box([-0.5, 11, 5], [5, 0.5, 3.4], paper);
    // Its flap, as two lines of dots meeting in the middle, and a seal of wax.
    for (let step = 0; step < 5; step++) {
      const drop = 8 - step * 0.42;
      pen
        .front([-0.3 + step * 0.45, 11.5, drop], 0.45, 0.4, "#a8a8a8")
        .front([3.85 - step * 0.45, 11.5, drop], 0.45, 0.4, "#a8a8a8");
    }
    pen.front([1.5, 11.5, 5.5], 1, 1, red.left);
  }
  if (options.holds === "lantern") {
    // It hangs under the bill: its foot, the flame behind glass, its cap and its ring.
    pen
      .box([0.8, 9.7, 3.4], [2.4, 2.4, 0.6], casing)
      .glows(() => pen.box([1.1, 10, 4], [1.8, 1.8, 2.2], lampOn))
      .light([2, 10.9, 5.1], lamplight, 4)
      .box([0.8, 9.7, 6.2], [2.4, 2.4, 0.6], casing)
      .box([1.6, 10.5, 6.8], [0.8, 0.8, 1.2], casing);
  }
  if (options.holds === "paid" || options.holds === "unpaid") {
    // A bill in its bill: three lines of writing, and under them what became of it.
    pen
      .box([0.2, 11, 2.6], [3.6, 0.4, 5.8], paper)
      .front([0.7, 11.4, 7], 2.6, 0.4, "#a8a8a8")
      .front([0.7, 11.4, 6.2], 1.8, 0.4, "#a8a8a8")
      .front([0.7, 11.4, 5.4], 2.2, 0.4, "#a8a8a8");
    if (options.holds === "paid") {
      dots(pen, [0.75, 11.4, 3.1], tick, 0.5, "#24a148");
    } else {
      pen
        .front([1.6, 11.4, 3.9], 0.8, 1.2, "#da1e28")
        .front([1.6, 11.4, 3], 0.8, 0.6, "#da1e28");
    }
  }
}

/* ------------------------------------------------------------------ */
/* The duck                                                            */
/* ------------------------------------------------------------------ */

/**
 * A mallard drake, afloat: gray, with its green head, white collar, brown
 * chest and yellow bill. It is 3 units wide and 9 long, smaller than the
 * goose; `at` is the water's surface under it.
 */
export function duck(scene: Scene, at: Vec, options: { facing?: Facing } = {}) {
  const pen = place(scene, at, options.facing);

  // Painted back to front.
  scene.bright(() =>
    pen
      .box([0.5, 0, 1], [2, 1, 1.5], casing) // tail
      .box([0, 1, 0], [3, 4, 2], kinds.concrete) // body
      .box([0, 5, 0], [3, 1.5, 2], wood) // chest
      .box([0.5, 5, 2], [2, 1, 0.5], paper) // collar
      .box([0.5, 5, 2.5], [2, 2.5, 2], kinds.leaves) // head
      .side([2.5, 6, 3.5], 0.75, 0.75, "#161616") // eye
      .box([0.75, 7.5, 2.75], [1.5, 1.5, 0.75], gold), // bill
  );
}

/* ------------------------------------------------------------------ */
/* Objects                                                             */
/* ------------------------------------------------------------------ */

/**
 * A torch, stuck in the ground: put out at night, and not there by day. A
 * scene that has nothing else to light it gets one, unless the dark is what
 * it says, as a stopped server's does.
 */
export function torch(scene: Scene, [x, y, z]: Vec, reach = 5) {
  scene
    .atNight(() =>
      scene
        .box([x, y, z], [1, 1, 3], wood)
        .glows(() => scene.box([x, y, z + 3], [1, 1, 1], lampOn)),
    )
    .light([x + 0.5, y + 0.5, z + 3.5], lamplight, reach);
}

/** A campfire, alight by day and by night: two logs crossed, and the fire on them. `at` is the back corner of its 4 by 4 units. */
export function campfire(scene: Scene, [x, y, z]: Vec) {
  const flame = { weightless: true };
  scene
    .box([x + 1.3, y - 0.6, z], [1.4, 1.9, 1.4], wood) // one log, behind the other
    .box([x - 0.6, y + 1.3, z], [5.2, 1.4, 1.4], wood)
    .box([x + 1.3, y + 2.7, z], [1.4, 1.9, 1.4], wood) // and in front of it
    .glows(() =>
      scene
        .box([x + 0.8, y + 0.8, z + 1.4], [2.4, 2.4, 1.8], kinds.lava, flame)
        .box([x + 1.1, y + 1.1, z + 3.2], [1.8, 1.8, 1.5], gold, flame)
        .box([x + 1.5, y + 1.5, z + 4.7], [1, 1, 1.3], lampOn, flame),
    )
    .light([x + 2, y + 2, z + 4], lamplight, 7);
}

/** A pickaxe standing in the ground. */
export function pickaxe(scene: Scene, [x, y, z]: Vec) {
  scene
    .box([x, y, z], [1, 1, 5], darkWood) // handle
    .box([x - 2, y, z + 4], [1, 1, 1], steel) // far tip
    .box([x + 2, y, z + 4], [1, 1, 1], steel) // near tip
    .box([x - 2, y, z + 5], [5, 1, 1], iron); // head
}

/** A sword planted point-down. */
export function sword(scene: Scene, [x, y, z]: Vec) {
  scene
    .box([x, y, z], [1, 1, 4], iron) // blade
    .box([x - 1, y, z + 4], [3, 1, 1], gold) // guard
    .box([x, y, z + 5], [1, 1, 2], darkWood) // grip
    .box([x, y, z + 7], [1, 1, 1], gold); // pommel
}

/** A chest: where the backups are kept. */
export function chest(scene: Scene, [x, y, z]: Vec) {
  scene
    .box([x, y, z], [6, 4, 3], darkWood) // body
    .box([x, y, z + 3], [6, 4, 2], wood) // lid
    .patchLeft([x, y + 4, z + 2.6], 6, 0.5, "#46301f") // seam
    .patchRight([x + 6, y, z + 2.6], 4, 0.5, "#3a2718")
    .patchLeft([x + 2.5, y + 4, z + 2], 1, 1.4, gold.left); // latch
}

/** A small chest of gold: what is buried underground. */
export function treasure(scene: Scene, [x, y, z]: Vec) {
  scene
    .box([x, y, z], [2.6, 2.6, 1.5], darkWood) // box
    .box([x, y, z + 1.5], [2.6, 2.6, 0.9], gold); // heaped with gold
}

/** A shield to hang on a wall, 7 units wide: its point is the middle of its foot. */
export function shield(scene: Scene, [x, y, z]: Vec) {
  const blue: Shade = { top: "#78a9ff", left: "#4589ff", right: "#0f62fe" };
  // From the point up: how far in from each side a step starts, and how tall it is.
  const steps = [
    [2.5, 0.8],
    [1.5, 0.9],
    [0.7, 1],
    [0, 3.8],
  ];
  let foot = z;
  for (const [inset, height] of steps) {
    scene
      .box([x + inset, y, foot], [7 - inset * 2, 0.8, height], blue)
      .patchLeft([x + 3.5, y + 0.8, foot], 3.5 - inset, height, "#0f62fe"); // its darker half
    foot += height;
  }
  scene.box([x + 2.5, y + 0.8, z + 3], [2, 0.4, 2], gold); // boss
}

/**
 * A rack of servers. Its lights are on, green with one busy in orange;
 * off, when it is stopped; or showing a fault, the first of each unit red.
 */
export function rack(
  scene: Scene,
  [x, y, z]: Vec,
  units = 3,
  lights: "on" | "off" | "fault" = "on",
) {
  const dark = "#393939";
  for (let unit = 0; unit < units; unit++) {
    const base = z + unit * 3;
    const first =
      lights === "on" ? "#42be65" : lights === "fault" ? "#fa4d56" : dark;
    const second =
      lights === "on" ? (unit === 1 ? "#ff9c20" : "#42be65") : dark;
    scene
      .box([x, y, base], [6, 5, 3], casing)
      .patchLeft([x + 0.6, y + 5, base + 0.5], 4.8, 2, "#161616") // face plate
      .patchLeft([x + 3.9, y + 5, base + 1.2], 1.1, 0.5, "#6f6f6f"); // vent
    const status = () =>
      scene
        .patchLeft([x + 1.2, y + 5, base + 1.1], 0.8, 0.8, first) // status light
        .patchLeft([x + 2.4, y + 5, base + 1.1], 0.8, 0.8, second);
    if (lights === "off") scene.bright(status);
    else scene.glows(status).light([x + 2, y + 5.5, base + 1.5], first, 2.5, lights === "fault" ? 0.6 : 0.3);
  }
}

/** A block of glass with something valuable inside: nothing hidden, and by night it shines. */
export function glass(scene: Scene, [x, y, z]: Vec, size = 6) {
  const pane: Shade = { top: "#bae6ff", left: "#82cfff", right: "#33b1ff" };
  const inside = size / 2;
  scene
    .light([x + size / 2, y + size / 2, z + size / 2], gold.top, 4)
    .glows(() =>
      scene.box(
        [x + (size - inside) / 2, y + (size - inside) / 2, z + 0.6],
        [inside, inside, inside],
        gold,
      ),
    ) // the thing inside
    .box([x, y, z], [size, size, size], pane, { opacity: 0.34 })
    .patchLeft([x + 0.8, y + size, z + size - 2.6], 0.7, 1.8, "#ffffff", 0.75) // glints
    .patchLeft([x + 1.9, y + size, z + size - 1.8], 0.7, 1, "#ffffff", 0.75)
    .patchTop([x + 0.8, y + 0.8, z + size], 1.6, 0.7, "#ffffff", 0.6);
}

/** A robot, a head taller than the goose: the bot. */
export function robot(scene: Scene, at: Vec, facing?: Facing) {
  const shell: Shade = { top: "#f4f4f4", left: "#dde1e6", right: "#a2a9b0" };
  const pen = place(scene, at, facing);
  pen
    .box([0.5, 1, 0], [2, 3, 1], casing) // far foot
    .box([3.5, 1, 0], [2, 3, 1], casing) // near foot
    .box([-1, 1.5, 2.5], [1, 2, 3.5], steel) // far arm
    .box([0, 0.5, 1], [6, 4, 5.5], shell) // body
    .front([1.5, 4.5, 2.4], 3, 2.6, "#ff9c20") // chest panel
    .front([2, 4.5, 3.9], 2, 0.5, "#161616") // its readout
    .front([2, 4.5, 2.9], 0.6, 0.6, "#161616") // and two buttons
    .front([3.4, 4.5, 2.9], 0.6, 0.6, "#161616")
    .box([6, 1.5, 2.5], [1, 2, 3.5], steel) // near arm
    .box([2, 1.5, 6.5], [2, 2, 0.5], casing) // neck
    .box([0.5, 0.5, 7], [5, 4, 4], shell) // head
    .front([1.1, 4.5, 8], 3.8, 2, "#161616") // visor
    .glows(() =>
      pen
        .front([1.7, 4.5, 8.6], 0.8, 0.8, "#33b1ff") // eyes
        .front([3.5, 4.5, 8.6], 0.8, 0.8, "#33b1ff"),
    )
    .light([3, 5, 9], "#33b1ff", 3, 0.6)
    .box([2.5, 2, 11], [1, 1, 1.5], steel) // antenna
    .glows(() => pen.box([2.25, 1.75, 12.5], [1.5, 1.5, 1.5], red))
    .light([3, 2.5, 13.3], red.left, 3, 0.6);
}

/**
 * A speech bubble hanging in the air, with a tail pointing down at
 * whoever is talking. It says "..." unless told to say "!" or "?". `at` is the
 * bubble's back lower corner, `size` its width and height, and `tail`
 * how far along the tail sits.
 */
export function bubble(
  scene: Scene,
  at: Vec,
  options: {
    says?: "..." | "!" | "?";
    shade?: Shade;
    size?: [width: number, height: number];
    tail?: number;
  } = {},
) {
  const shade = options.shade ?? paper;
  const [width, height] = options.size ?? [8, 5];
  const ink = "#161616";
  const pen = place(scene, at);
  scene.bright(() =>
    pen
      .box([options.tail ?? 1.4, 0, -1.4], [1.4, 1, 1.4], shade, { weightless: true }) // tail
      .box([0, 0, 0], [width, 1, height], shade, { weightless: true }),
  );

  // As large as the bubble has room for, with air all round.
  const middle = width / 2;
  if (options.says === "!") {
    const unit = height / 5;
    pen
      .front([middle - 0.55 * unit, 1, height / 2 - 0.3 * unit], 1.1 * unit, 1.9 * unit, ink)
      .front([middle - 0.55 * unit, 1, height / 2 - 1.7 * unit], 1.1 * unit, unit, ink);
    return;
  }
  if (options.says === "?") {
    const dot = height / 7;
    dots(pen, [middle - 1.5 * dot, 1, height / 2 - 2.5 * dot], ["###", "..#", ".##", "...", ".#."], dot, ink);
    return;
  }
  const unit = Math.min(width / 8, height / 5);
  for (const dot of [-1, 0, 1]) {
    pen.front(
      [middle + (dot * 2.1 - 0.55) * unit, 1, height / 2 - 0.55 * unit],
      1.1 * unit,
      1.1 * unit,
      ink,
    );
  }
}

const paints = {
  teal: { top: "#3ddbd9", left: "#08bdba", right: "#009d9a", rib: "#007d79" },
  blue: { top: "#82cfff", left: "#33b1ff", right: "#1192e8", rib: "#0072c3" },
  orange: { top: "#ffb784", left: "#ff832b", right: "#eb6200", rib: "#ba4e00" },
} satisfies Record<string, Shade & { rib: string }>;

/** A shipping container: ribs along its long side, doors at the front. */
export function container(
  scene: Scene,
  at: Vec,
  options: { paint?: keyof typeof paints; facing?: Facing } = {},
) {
  const paint = paints[options.paint ?? "teal"];
  const pen = place(scene, at, options.facing).box(
    [0, 0, 0],
    [5, 10, 5],
    paint,
  );
  for (let rib = 0; rib < 5; rib++) {
    pen.side([5, 0.6 + rib * 2, 0.5], 0.8, 4, paint.rib);
  }
  pen
    .front([0.4, 10, 0.4], 2, 4.2, paint.right) // doors
    .front([2.6, 10, 0.4], 2, 4.2, paint.right)
    .front([2.25, 10, 1.8], 0.5, 1.4, "#f4f4f4"); // lock
}

/**
 * A longship under sail. `crew` is called once the hull is drawn and
 * before the bow, with the spot on deck where a passenger should stand.
 */
export function longship(
  scene: Scene,
  at: Vec,
  options: { facing?: Facing; crew?: (deck: Vec) => void; /** Units of deck it has more. */ longer?: number } = {},
) {
  const pen = place(scene, at, options.facing);
  const more = options.longer ?? 0;
  const hull: Shade = {
    top: wood.top,
    left: darkWood.left,
    right: darkWood.right,
  };
  const colors = ["#fa4d56", "#f1c21b", "#4589ff", "#f1c21b"];
  const shields = Array.from({ length: 5 + Math.floor(more / 2.4) }, (_, index) => colors[index % 4]);

  pen
    .top([6, 2, 0], 1.2, 15 + more, "#a6c8ff", 0.55) // wash along the near side
    .box([2.5, -1, 6], [1, 1, 1], darkWood) // stern post, curling back
    .box([2.5, 0, 0], [1, 1, 7], darkWood)
    .box([1, 1, 0], [4, 2, 3], hull) // stern
    .box([0, 3, 0], [6, 13 + more, 3], hull); // hull
  shields.forEach((color, index) => {
    pen.side([6, 4.1 + index * 2.4, 0.7], 1.7, 1.7, color);
  });
  pen
    .box([2.5, 3.5, 3], [1, 1, 13], darkWood) // mast
    .box([-2, 4.5, 14.3], [10, 0.8, 0.8], darkWood) // yard
    .box([-1.5, 4.6, 7.6], [9, 0.5, 6.7], paper); // sail
  for (const stripe of [0, 2, 4]) {
    pen.front([-1.5 + stripe * 1.8, 5.1, 7.6], 1.8, 6.7, red.left);
  }

  options.crew?.(pen.spot([1, 5.6, 3]));

  pen
    .box([1, 16 + more, 0], [4, 2, 3], hull) // bow
    .top([0.6, 18 + more, 0], 4.8, 1.2, "#a6c8ff", 0.55) // bow wave
    .box([2.5, 18 + more, 0], [1, 1, 8.5], darkWood) // prow
    .box([2.5, 19 + more, 7], [1, 1.5, 1.5], darkWood) // and its dragon's head
    .side([3.5, 19.6 + more, 7.8], 0.5, 0.5, gold.top);
  torch(scene, pen.spot([2.5, 15 + more, 3]));
}

/**
 * A rowing boat, moored by its bow to a post in the water. `crew` is
 * called before its near side is drawn, with the spot where a passenger
 * stands; `at` is the water's surface at the boat's back corner.
 */
export function boat(scene: Scene, at: Vec, options: { facing?: Facing; crew?: (deck: Vec) => void } = {}) {
  const rope: Shade = { top: "#f2e3c6", left: "#e8d5b0", right: "#c9b48a" };
  const pen = place(scene, at, options.facing)
    .box([0, 0, 0], [6, 12, 0.8], darkWood) // floor
    .box([0, 0, 0.8], [6, 0.8, 2.2], wood) // stern
    .box([0, 0.8, 0.8], [0.8, 11.2, 2.2], wood); // far side
  options.crew?.(pen.spot([1, 1, 0.8]));
  pen
    .box([0.8, 11.2, 0.8], [4.4, 0.8, 2.2], wood) // where it narrows to the bow
    .box([5.2, 0.8, 0], [0.8, 11.2, 3], wood) // near side
    .side([6, 0.8, 1.8], 11.2, 0.5, "#f4f4f4") // a white line along it
    .box([1, 12, 0], [4, 1.4, 3], wood) // bow
    .box([2.1, 13.4, 0], [1.8, 1, 3.4], wood)
    .box([2.85, 14.4, 2.4], [0.3, 3, 0.3], rope) // its rope, taut
    .box([2.4, 17.4, 0], [1.2, 1.2, 5], darkWood) // the post
    .box([2.2, 17.2, 2], [1.6, 1.6, 0.9], rope); // and the rope round it
  torch(scene, pen.spot([2.5, 17.5, 5]), 4);
}

/** A flower: a single unit of color on the lawn. */
export function flower(
  scene: Scene,
  [x, y, z]: Vec,
  color: "pink" | "purple" | "yellow",
) {
  const shades: Record<typeof color, Shade> = {
    pink: { top: "#ffafd2", left: "#ee5396", right: "#d02670" },
    purple: { top: "#d4bbff", left: "#a56eff", right: "#8a3ffc" },
    yellow: gold,
  };
  scene.box([x, y, z], [1, 1, 1], shades[color], { outlined: true });
}

/**
 * A floor of thin tiles, from the same kind of map as `ground`: every
 * character other than "." is a tile.
 */
export function tiles(
  scene: Scene,
  layout: string[],
  shade: Shade,
  thickness = 2,
) {
  const cells: [number, number][] = [];
  layout.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      if (cell !== ".") cells.push([x, y]);
    });
  });
  // Far tiles first.
  cells.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
  for (const [x, y] of cells) {
    scene.box([x * BLOCK, y * BLOCK, 0], [BLOCK, BLOCK, thickness], shade, {
      outlined: true,
    });
  }
}

/** A flag on a pole: the top of the climb. */
export function flag(scene: Scene, [x, y, z]: Vec) {
  scene
    .box([x, y, z], [1, 1, 9], darkWood) // pole
    .box([x + 1, y + 0.25, z + 6.2], [4.5, 0.5, 2.8], bill); // pennant
}

/** A small house: somewhere with an address. */
export function house(scene: Scene, [x, y, z]: Vec) {
  const wall: Shade = { top: "#f2e3c6", left: "#e8d5b0", right: "#c9b48a" };
  scene
    .box([x, y, z], [8, 8, 6], wall) // walls
    .patchLeft([x + 3, y + 8, z], 2.2, 4, darkWood.left) // door
    .patchLeft([x + 4.5, y + 8, z + 1.8], 0.4, 0.4, gold.top) // and its handle
    .glows(() => scene.patchRight([x + 8, y + 2.6, z + 2.4], 2.8, 2.2, "#82cfff"), lampOn.left) // window, and by night a light in it
    .light([x + 8.5, y + 4, z + 3.5], lamplight, 5)
    .box([x - 0.75, y - 0.75, z + 6], [9.5, 9.5, 1.4], red) // roof, in three steps
    .box([x + 1, y + 1, z + 7.4], [6, 6, 1.4], red)
    .box([x + 2.75, y + 2.75, z + 8.8], [2.5, 2.5, 1.4], red);
}

/** A mailbox on a post, flag up. */
export function mailbox(scene: Scene, [x, y, z]: Vec) {
  const paint: Shade = { top: "#78a9ff", left: "#4589ff", right: "#0f62fe" };
  scene
    .box([x + 1, y + 1.5, z], [1, 1, 4], darkWood) // post
    .box([x, y, z + 4], [3, 4, 2.6], paint) // box
    .patchLeft([x + 0.5, y + 4, z + 4.5], 2, 1.6, "#0043ce") // door
    .box([x + 3, y + 1, z + 5.2], [0.5, 0.5, 2.8], red) // flag: there is post
    .box([x + 3, y + 1.5, z + 6.8], [0.5, 1.6, 1.2], red);
}

/** A rocket standing on its pad. */
export function rocket(scene: Scene, [x, y, z]: Vec) {
  scene
    .box([x - 2, y + 2, z], [2, 2, 4.5], red) // far fins
    .box([x + 2, y - 2, z], [2, 2, 4.5], red)
    .box([x + 1.5, y + 1.5, z], [3, 3, 1], casing) // engine
    .box([x, y, z + 1], [6, 6, 14], paper) // body
    .patchLeft([x, y + 6, z + 11.6], 6, 1.2, bill.left) // a band of orange
    .patchRight([x + 6, y, z + 11.6], 6, 1.2, bill.right)
    .patchLeft([x + 1.9, y + 6, z + 7.2], 2.2, 2.2, "#161616") // window
    .glows(() => scene.patchLeft([x + 2.2, y + 6, z + 7.5], 1.6, 1.6, "#33b1ff"), lampOn.left)
    .box([x + 6, y + 2, z], [2, 2, 4.5], red) // near fins
    .box([x + 2, y + 6, z], [2, 2, 4.5], red)
    .box([x + 1, y + 1, z + 15], [4, 4, 2.6], red) // nose, stepping in
    .box([x + 2, y + 2, z + 17.6], [2, 2, 2.6], red)
    .box([x + 2.5, y + 2.5, z + 20.2], [1, 1, 1.6], steel); // tip
}

// Digits for the countdown board, five rows of three dots each.
const digits: Record<string, string[]> = {
  "0": ["###", "#.#", "#.#", "#.#", "###"],
  "1": [".#.", "##.", ".#.", ".#.", "###"],
  "2": ["###", "..#", "###", "#..", "###"],
  "3": ["###", "..#", "###", "..#", "###"],
  "4": ["#.#", "#.#", "###", "..#", "..#"],
  "5": ["###", "#..", "###", "..#", "###"],
  "6": ["###", "#..", "###", "#.#", "###"],
  "7": ["###", "..#", "..#", "..#", "..#"],
  "8": ["###", "#.#", "###", "#.#", "###"],
  "9": ["###", "#.#", "###", "..#", "###"],
  ":": [".", "#", ".", "#", "."],
};

/** A countdown board on two legs, showing a time such as "2:00". */
export function countdown(scene: Scene, [x, y, z]: Vec, time: string) {
  const dot = 0.62;
  const columns = [...time].reduce(
    (total, character) => total + digits[character][0].length + 1,
    -1,
  );
  const width = columns * dot + 2;
  scene
    .box([x + 0.8, y, z], [0.8, 1, 3], steel) // legs
    .box([x + width - 1.6, y, z], [0.8, 1, 3], steel)
    .box([x, y, z + 3], [width, 1, 5 * dot + 2], casing) // board
    .patchLeft([x + 0.5, y + 1, z + 3.5], width - 1, 5 * dot + 1, "#161616");

  let column = 0;
  for (const character of time) {
    digits[character].forEach((row, line) => {
      [...row].forEach((cell, index) => {
        if (cell !== "#") return;
        scene.glows(() =>
          scene.patchLeft(
            [x + 1 + (column + index) * dot, y + 1, z + 4 + (4 - line) * dot],
            dot,
            dot,
            "#ff9c20",
          ),
        );
      });
    });
    column += digits[character][0].length + 1;
  }
  scene.light([x + width / 2, y + 1.5, z + 5], bill.left, 3);
}

/* ------------------------------------------------------------------ */
/* Moments                                                             */
/* ------------------------------------------------------------------ */

/**
 * What a sleeper gives off: a small z, and a bigger one higher up and
 * further back, each dot a tile standing in the air. `at` is the small
 * one's lower corner.
 */
export function zzz(scene: Scene, [x, y, z]: Vec) {
  const night: Shade = { top: "#d0e2ff", left: "#a6c8ff", right: "#78a9ff" };
  const glyph = ["#####", "...#.", "..#..", ".#...", "#####"];
  const letter = (ox: number, oz: number, dot: number) => {
    // The lowest row first, so each row is painted before the one on it.
    [...glyph].reverse().forEach((row, line) => {
      [...row].forEach((cell, index) => {
        if (cell !== "#") return;
        scene.bright(() =>
          scene.box(
            [x + ox + index * dot, y, z + oz + line * dot],
            [dot, 0.4, dot],
            night,
            { weightless: true },
          ),
        );
      });
    });
  };
  letter(0, 0, 0.6);
  letter(-4.4, 3.8, 0.9);
}

/**
 * A barrier across the way, two posts and a beam: red and white where
 * something is shut, yellow and black where work is going on.
 */
export function barrier(
  scene: Scene,
  at: Vec,
  options: { length?: number; stripes?: "red" | "hazard"; facing?: Facing } = {},
) {
  // A lamp on each end at night, as on a road: red where it is shut, yellow where work goes on.
  const length = options.length ?? 12;
  const hazard = options.stripes === "hazard";
  const beam = hazard ? gold : paper;
  const [front, top] = hazard ? ["#161616", "#393939"] : ["#da1e28", "#fa4d56"];
  const pen = place(scene, at, options.facing)
    .box([0.5, 0, 0], [1, 1, 3], steel)
    .box([length - 1.5, 0, 0], [1, 1, 3], steel)
    .box([0, -0.2, 3], [length, 1.4, 1.8], beam);
  for (let along = 0.75; along + 1.5 <= length; along += 3) {
    pen
      .front([along, 1.2, 3], 1.5, 1.8, front)
      .top([along, -0.2, 4.8], 1.5, 1.4, top);
  }
  for (const along of [0.5, length - 1.5]) {
    scene.atNight(() => pen.glows(() => pen.box([along, 0, 4.8], [1, 1, 1], hazard ? lampOn : red)));
    pen.light([along + 0.5, 0.5, 5.3], hazard ? gold.top : red.left, 3, 0.8);
  }
}

/** A padlock, to hang on the front of something. */
export function padlock(scene: Scene, at: Vec, facing?: Facing) {
  place(scene, at, facing)
    .box([0, 0, 0], [3, 1, 2.2], gold) // body
    .front([1.2, 1, 0.6], 0.6, 1, "#161616") // keyhole
    .box([0.5, 0.25, 2.2], [0.5, 0.5, 1.2], steel) // shackle
    .box([2, 0.25, 2.2], [0.5, 0.5, 1.2], steel)
    .box([0.5, 0.25, 3.4], [2, 0.5, 0.5], steel);
}

/** A traffic cone. */
export function cone(scene: Scene, [x, y, z]: Vec) {
  scene
    .box([x, y, z], [3, 3, 0.5], casing)
    .box([x + 0.4, y + 0.4, z + 0.5], [2.2, 2.2, 1.2], paints.orange)
    .box([x + 0.75, y + 0.75, z + 1.7], [1.5, 1.5, 1], paper)
    .box([x + 1.1, y + 1.1, z + 2.7], [0.8, 0.8, 1.2], paints.orange);
}

/**
 * A crane: a mast, and a jib reaching back over what it builds. `load` is
 * called first, with the spot its hook hangs at, `drop` units under the
 * jib's far end, to draw what it carries.
 */
export function crane(
  scene: Scene,
  [x, y, z]: Vec,
  options: {
    height?: number;
    reach?: number;
    drop?: number;
    load?: (hook: Vec) => void;
  } = {},
) {
  const height = options.height ?? 15;
  const reach = options.reach ?? 8;
  const drop = options.drop ?? 3;
  const hook: Vec = [x - reach + 1, y + 0.6, z + height - drop];
  options.load?.(hook);
  scene
    .box([hook[0] - 0.15, hook[1] - 0.15, hook[2]], [0.3, 0.3, drop], steel) // cable
    .box([x - 0.9, y - 0.9, z], [3, 3, 0.8], casing) // foot
    .box([x, y, z + 0.8], [1.2, 1.2, height - 0.8], gold); // mast
  for (let band = 3; band < height - 1; band += 2.5) {
    scene
      .patchLeft([x, y + 1.2, z + band], 1.2, 0.4, "#b28600")
      .patchRight([x + 1.2, y, z + band], 1.2, 0.4, "#8e6a00");
  }
  scene
    .box([x + 2.4, y - 0.2, z + height - 1.5], [1.8, 1.6, 1.5], casing) // counterweight
    .box([x - reach, y + 0.1, z + height], [reach + 4.2, 1, 1], gold); // jib, and its tail
}

/** A block of ice around something: draw what is inside it first. */
export function ice(scene: Scene, [x, y, z]: Vec, [w, d, h]: Vec) {
  const frost: Shade = { top: "#e5f6ff", left: "#bae6ff", right: "#82cfff" };
  scene
    .box([x, y, z], [w, d, h], frost, { opacity: 0.72 })
    .patchLeft([x + 0.8, y + d, z + h - 3.2], 0.7, 2.4, "#ffffff", 0.8) // glints
    .patchLeft([x + 2, y + d, z + h - 2.2], 0.7, 1.4, "#ffffff", 0.8)
    .patchRight([x + w, y + d - 1.6, z + 1], 0.7, 2, "#ffffff", 0.5)
    .patchTop([x + 0.8, y + 0.8, z + h], 2, 0.7, "#ffffff", 0.7);
}

/**
 * Fog, in flat sheets at a few heights, as Minecraft draws cloud: what stands
 * behind them is a shape and no more. Draw that first, then the sheets, the
 * furthest and lowest first.
 */
export function fog(scene: Scene, sheets: { at: Vec; size: Vec }[]) {
  const mist: Shade = { top: "#dde1e6", left: "#c1c7cd", right: "#a2a9b0" };
  for (const { at: [x, y, z], size: [w, d, h] } of sheets)
    scene
      .box([x - 1, y - 1, z + h / 4], [w + 2, d + 2, h / 2], mist, { opacity: 0.35 }) // thinner round its edge
      .box([x, y, z], [w, d, h], mist, { opacity: 0.8 });
}

/** Gold coins in stacks, side by side: how many each stack holds. */
export function coins(scene: Scene, [x, y, z]: Vec, stacks: number[]) {
  const dull: Shade = { top: "#f1c21b", left: "#d2a106", right: "#b28600" };
  stacks.forEach((count, stack) => {
    for (let coin = 0; coin < count; coin++) {
      scene.box(
        [x + stack * 2.4, y + (stack % 2) * 0.6, z + coin * 0.6],
        [2, 2, 0.6],
        coin % 2 ? dull : gold,
      );
    }
  });
}

/** A chest with its lid up: heaped with gold, or empty. */
export function openChest(scene: Scene, [x, y, z]: Vec, full: boolean) {
  scene
    .box([x, y - 0.6, z + 3], [6, 0.8, 3.6], wood) // lid, standing at the back
    .box([x, y, z], [6, 4, 3], darkWood) // body
    .patchTop([x + 0.5, y + 0.5, z + 3], 5, 3, full ? gold.right : "#161616") // inside
    .patchLeft([x + 2.5, y + 4, z + 1.4], 1, 1.4, gold.left); // latch
  if (full) {
    scene
      .box([x + 0.8, y + 0.8, z + 3], [4.4, 2.4, 0.8], gold)
      .box([x + 1.8, y + 1.3, z + 3.8], [2.4, 1.4, 0.6], gold);
  }
}

/** A desk with a screen on it, and a mug. */
export function desk(scene: Scene, [x, y, z]: Vec) {
  scene
    .box([x + 0.4, y + 0.4, z], [0.8, 0.8, 3.4], darkWood) // far legs
    .box([x + 10.8, y + 0.4, z], [0.8, 0.8, 3.4], darkWood)
    .box([x + 0.4, y + 3.8, z], [0.8, 0.8, 3.4], darkWood) // near legs
    .box([x + 10.8, y + 3.8, z], [0.8, 0.8, 3.4], darkWood)
    .box([x, y, z + 3.4], [12, 5, 0.8], wood) // top
    .box([x + 4.5, y + 1.6, z + 4.2], [2, 1.2, 0.8], casing) // the screen's foot
    .box([x + 2, y + 1.8, z + 5], [7, 0.8, 4.4], casing) // screen
    .patchLeft([x + 2.5, y + 2.6, z + 5.5], 6, 3.4, "#161616")
    .glows(() =>
      scene
        .patchLeft([x + 3, y + 2.6, z + 7.9], 3, 0.4, "#33b1ff") // what is on it
        .patchLeft([x + 3, y + 2.6, z + 7.1], 4.4, 0.4, "#42be65")
        .patchLeft([x + 3, y + 2.6, z + 6.3], 2.2, 0.4, "#ff9c20"),
    )
    .light([x + 5.5, y + 3, z + 7], "#82cfff", 4, 0.8)
    .box([x + 10, y + 3, z + 4.2], [1.2, 1.2, 1.4], paper); // mug
}

/** A lighthouse: lit, or dark. */
export function lighthouse(scene: Scene, [x, y, z]: Vec, lit = true) {
  const lamp = lit ? lampOn : casing;
  const shining = (parts: () => void) => (lit ? scene.glows(parts) : scene.bright(parts));
  scene
    .box([x, y, z], [5, 5, 5.5], paper) // tower, lower half
    .patchLeft([x, y + 5, z + 3], 5, 1.6, red.left) // a band of red
    .patchRight([x + 5, y, z + 3], 5, 1.6, red.right)
    .patchLeft([x + 1.9, y + 5, z], 1.2, 2.2, darkWood.left) // door
    .box([x + 0.5, y + 0.5, z + 5.5], [4, 4, 5.5], paper) // upper half
    .patchLeft([x + 0.5, y + 4.5, z + 8], 4, 1.6, red.left)
    .patchRight([x + 4.5, y + 0.5, z + 8], 4, 1.6, red.right)
    .box([x - 0.25, y - 0.25, z + 11], [5.5, 5.5, 0.6], casing); // gallery
  shining(() => scene.box([x + 1.25, y + 1.25, z + 11.6], [2.5, 2.5, 2.2], lamp)); // lamp room
  if (lit) {
    scene.light([x + 2.5, y + 2.5, z + 12.7], lamplight, 7);
    // Its light, out both ways, breaking up as it goes.
    for (const [out, length] of [
      [0.6, 3],
      [4.4, 1.2],
    ]) {
      scene.glows(() =>
        scene
          .box([x + 3.75 + out, y + 2.1, z + 12.3], [length, 0.8, 0.8], lamp, { weightless: true })
          .box([x + 2.1, y + 3.75 + out, z + 12.3], [0.8, length, 0.8], lamp, { weightless: true }),
      );
    }
  }
  scene
    .box([x + 0.75, y + 0.75, z + 13.8], [3.5, 3.5, 0.7], red) // roof
    .box([x + 1.75, y + 1.75, z + 14.5], [1.5, 1.5, 0.9], red);
}

/** A storm cloud with a bolt of lightning under it. `at` is the cloud's back lower corner. */
export function storm(scene: Scene, [x, y, z]: Vec) {
  const cloud: Shade = { top: "#8d8d8d", left: "#6f6f6f", right: "#525252" };
  const bolt = { weightless: true };
  scene
    .light([x + 3, y + 2.5, z - 4], gold.top, 4)
    .glows(() =>
      scene
        .box([x + 2, y + 1.5, z - 7.6], [0.7, 0.5, 1.6], gold, bolt) // the bolt, from its point up
        .box([x + 2, y + 1.5, z - 6], [1.5, 0.5, 1.5], gold, bolt)
        .box([x + 2, y + 1.5, z - 4.5], [3.6, 0.5, 1.2], gold, bolt)
        .box([x + 3.4, y + 1.5, z - 3.3], [1.7, 0.5, 1.6], gold, bolt)
        .box([x + 4.1, y + 1.5, z - 1.7], [1.7, 0.5, 1.7], gold, bolt),
    )
    .box([x, y + 0.5, z], [8, 3.5, 2.2], cloud) // the cloud
    .box([x + 1.5, y, z + 2.2], [4.5, 3, 1.5], cloud);
}

/** A toolbox, shut. */
export function toolbox(scene: Scene, [x, y, z]: Vec) {
  scene
    .box([x, y, z], [5, 2.6, 2.2], red)
    .patchLeft([x, y + 2.6, z + 1.3], 5, 0.3, "#a2191f") // where it opens
    .patchLeft([x + 2.1, y + 2.6, z + 0.9], 0.8, 0.8, iron.left) // latch
    .box([x + 1.2, y + 1, z + 2.2], [0.5, 0.5, 0.9], casing) // handle
    .box([x + 3.3, y + 1, z + 2.2], [0.5, 0.5, 0.9], casing)
    .box([x + 1.2, y + 1, z + 3.1], [2.6, 0.5, 0.5], casing);
}

/**
 * A door, drawn on the front of a wall: `at` is its lower corner there. It
 * is shut, with a lock that takes a key; or shut for good, two boards
 * nailed across it; or open, swung out on its hinges, with the light from
 * inside falling on the ground before it.
 */
export function door(scene: Scene, [x, y, z]: Vec, how: boolean | "open" = false) {
  scene.patchLeft([x - 0.7, y, z], 8.4, 9.7, "#393939"); // the stone it is set in
  if (how === "open") {
    scene
      .light([x + 3.5, y + 0.5, z + 4], lamplight, 5)
      .glows(() =>
        scene
          .patchLeft([x, y, z], 7, 9, "#f1c21b") // the light inside
          .patchLeft([x + 1.2, y, z], 4.6, 7.6, "#fddc69"),
      )
      .patchTop([x, y, z], 7, 5, "#f1c21b", 0.35) // and on the ground before it
      .box([x - 0.6, y, z], [0.6, 6.4, 9], darkWood); // the door, swung out
    for (const plank of [1.6, 3.2, 4.8]) {
      scene.patchRight([x, y + plank - 0.1, z], 0.2, 9, darkWood.top);
    }
    scene
      .patchRight([x, y, z + 1.6], 6.4, 0.7, steel.right) // iron bands
      .patchRight([x, y, z + 6.6], 6.4, 0.7, steel.right);
    return;
  }
  const boarded = how === true;
  scene.patchLeft([x, y, z], 7, 9, darkWood.left);
  for (const plank of [1.75, 3.5, 5.25]) {
    scene.patchLeft([x + plank - 0.1, y, z], 0.2, 9, darkWood.right);
  }
  scene
    .patchLeft([x, y, z + 1.6], 7, 0.7, steel.left) // iron bands
    .patchLeft([x, y, z + 6.6], 7, 0.7, steel.left)
    .patchLeft([x + 5.1, y, z + 3.5], 1.2, 1.8, gold.left) // the lock
    .patchLeft([x + 5.5, y, z + 3.9], 0.4, 0.8, "#161616");
  if (boarded) {
    for (const height of [2.4, 5]) {
      scene
        .box([x - 1.2, y, z + height], [9.4, 0.5, 1.3], wood)
        .patchLeft([x - 0.7, y + 0.5, z + height + 0.45], 0.4, 0.4, "#161616") // nails
        .patchLeft([x + 7.3, y + 0.5, z + height + 0.45], 0.4, 0.4, "#161616");
    }
  }
}

/**
 * A game, as a cartridge: what a server's rack plays. Five wide and five
 * tall, its label toward the viewer's left; in a rack or a chest, as much of
 * it stands out as `shows` says.
 */
export function cartridge(scene: Scene, [x, y, z]: Vec, paint: "blue" | "orange", shows = 5.4) {
  const shade: Shade = paints[paint];
  const foot = 5.4 - shows;
  if (!foot) scene.box([x + 0.7, y + 0.3, z], [3.6, 0.8, 0.7], gold); // its contacts
  const from = Math.max(foot, 0.7);
  scene
    .box([x, y, z + from - foot], [5, 1.5, 4.7 - from], shade)
    .box([x + 0.5, y, z + 4.7 - foot], [4, 1.5, 0.7], shade); // its shoulders, a step in
  const label = Math.max(from + 0.3, 1.4);
  scene
    .patchLeft([x + 0.8, y + 1.5, z + label - foot], 3.4, 4.2 - label, paper.top) // its label
    .patchLeft([x + 0.8, y + 1.5, z + 3.5 - foot], 3.4, 0.7, paints[paint].rib);
}

/** A cottage on 8 by 8 units of ground of its own, smaller than `house`: what one friend built. */
export function cottage(scene: Scene, [x, y, z]: Vec) {
  const wall: Shade = { top: "#f2e3c6", left: "#e8d5b0", right: "#c9b48a" };
  scene
    .box([x + 1.2, y + 1.2, z], [5.6, 5.6, 4], wall)
    .patchLeft([x + 3.2, y + 6.8, z], 1.6, 2.8, darkWood.left) // door
    .glows(() => scene.patchRight([x + 6.8, y + 3, z + 1.3], 2, 1.6, "#82cfff"), lampOn.left) // window
    .light([x + 7.4, y + 4, z + 2.2], lamplight, 4)
    .box([x + 0.5, y + 0.5, z + 4], [7, 7, 1.2], red) // roof, in three steps
    .box([x + 1.8, y + 1.8, z + 5.2], [4.4, 4.4, 1.2], red)
    .box([x + 3, y + 3, z + 6.4], [2, 2, 1.2], red);
}

/** Blocks of lawn cut out of the ground, `wide` by `deep`, anywhere in the air: `ground` lays them only on the grid. */
export function turf(scene: Scene, [x, y, z]: Vec, wide: number, deep: number) {
  for (let row = 0; row < deep; row++)
    for (let column = 0; column < wide; column++) {
      const at: Vec = [x + column * BLOCK, y + row * BLOCK, z];
      const kind = (column + row) % 2 ? kinds.grassDark : kinds.grass;
      scene
        .box(at, [BLOCK, BLOCK, BLOCK], kind, { outlined: true })
        .box([at[0], at[1], z + BLOCK - 1], [BLOCK, BLOCK, 1], { ...kind.lip, top: kind.top }, { outlined: true });
    }
}
