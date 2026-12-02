// Copied from design (src/art/kit.ts) by design.mjs. Change it there, then run `node design.mjs`.
/**
 * The building set for QuackHost's illustrations: block kinds, the goose,
 * and the objects it shares its scenes with. Each piece draws itself into
 * a Scene at a given spot. Positions are in units (a quarter of a block)
 * and name the piece's back corner at ground level.
 *
 * A piece is described once, facing the viewer's left: x runs across it,
 * y runs towards its front and z is up. Asked to face right, it is drawn
 * mirrored.
 */
import {
  BLOCK,
  type BlockKind,
  type Scene,
  type Shade,
  type Vec,
} from "./voxel";

/* ------------------------------------------------------------------ */
/* Blocks                                                              */
/* ------------------------------------------------------------------ */

const dirt = { left: "#6b4a34", right: "#4e3524" };
const grassLip: Shade = { top: "#42be65", left: "#24a148", right: "#198038" };

export const kinds = {
  grass: { top: "#42be65", ...dirt, lip: grassLip },
  // A second, slightly darker green, so a lawn is not one flat colour.
  grassDark: { top: "#3bb45d", ...dirt, lip: grassLip },
  dirt: { top: "#7d573d", ...dirt },
  stone: { top: "#8d8d8d", left: "#6f6f6f", right: "#525252" },
  deepStone: { top: "#6f6f6f", left: "#5a5a5a", right: "#424242" },
  bedrock: { top: "#525252", left: "#393939", right: "#262626" },
  concrete: { top: "#c6c6c6", left: "#a8a8a8", right: "#8d8d8d" },
  water: { top: "#4589ff", left: "#0f62fe", right: "#0043ce" },
  trunk: { top: "#7d573d", left: "#5c3d28", right: "#46301f" },
  leaves: { top: "#24a148", left: "#198038", right: "#0e6027" },
  // What turns up underground.
  gold: { top: "#fddc69", left: "#f1c21b", right: "#d2a106" },
  amethyst: { top: "#be95ff", left: "#a56eff", right: "#8a3ffc" },
  crystal: { top: "#3ddbd9", left: "#08bdba", right: "#009d9a" },
  lava: { top: "#ffb784", left: "#ff832b", right: "#eb6200" },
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
 * towards the edges, to `thinnest` blocks at least.
 */
export function floating(
  surface: string[],
  thickness: number,
  thinnest = 1,
): Map<string, BlockKind> {
  const blocks = new Map<string, BlockKind>();
  const centreX = (Math.max(...surface.map((row) => row.length)) - 1) / 2;
  const centreY = (surface.length - 1) / 2;

  surface.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      if (cell === ".") return;
      const top = cell === "H" ? 2 : cell === "G" ? 1 : 0;
      const distance = Math.hypot(x - centreX, y - centreY);
      const jitter = (((x * 7 + y * 13) % 5) - 2) * 0.35;
      const depth = Math.min(
        thickness,
        Math.max(
          thinnest,
          Math.round(thickness + 0.4 - 1.1 * distance + jitter),
        ),
      );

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

/** Which way a piece faces: towards the viewer's left or right. */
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
    /** Where a spot on the piece ends up in the scene. */
    spot,
    box(
      at: Vec,
      [w, d, h]: Vec,
      shade: Shade,
      options?: { outlined?: boolean; opacity?: number },
    ) {
      scene.box(spot(at), flip ? [d, w, h] : [w, d, h], shade, options);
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
/* Colours                                                             */
/* ------------------------------------------------------------------ */

const feathers: Shade = { top: "#ffffff", left: "#e8e8e8", right: "#cfcfcf" };
const bill: Shade = { top: "#ffb85c", left: "#ff9c20", right: "#e67e00" };
const wood: Shade = { top: "#9a6b3f", left: "#7d573d", right: "#5c3d28" };
const darkWood: Shade = { top: "#7d573d", left: "#5c3d28", right: "#46301f" };
const iron: Shade = { top: "#e0e0e0", left: "#c6c6c6", right: "#a8a8a8" };
const steel: Shade = { top: "#a8a8a8", left: "#8d8d8d", right: "#6f6f6f" };
const gold: Shade = kinds.gold;
const casing: Shade = { top: "#525252", left: "#393939", right: "#262626" };
const red: Shade = { top: "#ff8389", left: "#fa4d56", right: "#da1e28" };
const paper: Shade = { top: "#ffffff", left: "#f4f4f4", right: "#c6c6c6" };

/* ------------------------------------------------------------------ */
/* The goose                                                           */
/* ------------------------------------------------------------------ */

export interface GooseOptions {
  facing?: Facing;
  /** A horned helmet, a headset with a microphone, a hard hat, or a guard's steel cap. */
  wears?: "helmet" | "headset" | "hardHat" | "guard";
}

/**
 * The goose. It stands 4 units wide and about 11 long from tail to bill,
 * so give it a little under three blocks of ground.
 */
export function goose(scene: Scene, at: Vec, options: GooseOptions = {}) {
  const pen = place(scene, at, options.facing);
  // The wing sits on whichever side faces the viewer, a shade darker.
  const wing = options.facing === "right" ? "#cfcfcf" : "#b3b3b3";

  // Shadow on the ground.
  pen.top([0, 1, 0], 4, 7, "#000000", 0.2);

  // Painted back to front.
  pen
    .box([0, 4, 0], [1, 2, 1], bill) // far foot
    .box([0, 4, 1], [1, 1, 1], bill) // far leg
    .box([3, 4, 0], [1, 2, 1], bill) // near foot
    .box([3, 4, 1], [1, 1, 1], bill) // near leg
    .box([1, 0, 4], [2, 1, 2], feathers) // tail
    .box([0, 1, 2], [4, 6, 3], feathers) // body
    .side([4, 2, 3], 4, 2, wing) // wing
    .box([1, 6, 5], [2, 1, 3], feathers) // neck
    .box([1, 6, 8], [2, 3, 2], feathers) // head
    .box([1, 9, 8], [2, 2, 1], bill) // bill
    .side([3, 7, 9], 1, 1, "#161616"); // eye

  if (options.wears === "helmet") {
    pen
      .box([0, 5, 10], [1, 1, 2], iron) // far horn
      .box([1, 6, 10], [2, 3, 1], steel) // cap
      .box([3, 7, 10], [1, 1, 2], iron); // near horn
  }

  if (options.wears === "headset") {
    pen
      .box([0.8, 6.1, 10], [2.4, 0.9, 0.5], casing) // band
      .box([3, 6, 8.3], [0.7, 1, 1.7], casing) // ear cup, behind the eye
      .box([3, 7, 8], [0.5, 2.4, 0.5], casing) // microphone boom
      .box([3, 9.2, 7.8], [0.8, 0.8, 0.8], casing); // microphone
  }

  if (options.wears === "hardHat" || options.wears === "guard") {
    const metal = options.wears === "guard" ? steel : gold;
    pen
      .box([0.5, 5.5, 10], [3, 4.5, 0.6], metal) // brim
      .box([1, 6, 10.6], [2, 3, 1.2], metal); // crown
  }
}

/* ------------------------------------------------------------------ */
/* The duck                                                            */
/* ------------------------------------------------------------------ */

/**
 * A mallard drake, afloat: grey, with its green head, white collar, brown
 * chest and yellow bill. It is 3 units wide and 9 long, smaller than the
 * goose; `at` is the water's surface under it.
 */
export function duck(scene: Scene, at: Vec, options: { facing?: Facing } = {}) {
  const pen = place(scene, at, options.facing);

  // Its shadow on the water.
  pen.top([0, 0.5, 0], 3, 7, "#000000", 0.2);

  // Painted back to front.
  pen
    .box([0.5, 0, 1], [2, 1, 1.5], casing) // tail
    .box([0, 1, 0], [3, 4, 2], kinds.concrete) // body
    .box([0, 5, 0], [3, 1.5, 2], wood) // chest
    .box([0.5, 5, 2], [2, 1, 0.5], paper) // collar
    .box([0.5, 5, 2.5], [2, 2.5, 2], kinds.leaves) // head
    .side([2.5, 6, 3.5], 0.75, 0.75, "#161616") // eye
    .box([0.75, 7.5, 2.75], [1.5, 1.5, 0.75], gold); // bill
}

/* ------------------------------------------------------------------ */
/* Objects                                                             */
/* ------------------------------------------------------------------ */

/** A pickaxe standing in the ground. */
export function pickaxe(scene: Scene, [x, y, z]: Vec) {
  scene
    .box([x, y, z], [1, 1, 5], darkWood) // handle
    .box([x - 2, y, z + 4], [1, 1, 1], steel) // far tip
    .box([x - 2, y, z + 5], [5, 1, 1], iron) // head
    .box([x + 2, y, z + 4], [1, 1, 1], steel); // near tip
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

/** A signpost: an address of your own. */
export function signpost(scene: Scene, [x, y, z]: Vec) {
  scene
    .box([x, y, z], [1, 1, 4], darkWood) // post
    .box([x - 3, y, z + 4], [7, 1, 4], wood) // board
    .patchLeft([x - 2, y + 1, z + 6.3], 5, 0.7, "#46301f") // lettering
    .patchLeft([x - 2, y + 1, z + 5], 3.5, 0.7, "#46301f");
}

/** A shield, standing guard. */
export function shield(scene: Scene, [x, y, z]: Vec) {
  const blue: Shade = { top: "#78a9ff", left: "#4589ff", right: "#0f62fe" };
  scene
    .box([x + 2, y, z], [1, 1, 1], blue) // point
    .box([x + 1, y, z + 1], [3, 1, 1], blue)
    .box([x, y, z + 2], [5, 1, 4], blue) // face
    .patchLeft([x + 2.5, y + 1, z + 0.4], 2.5, 5.6, "#0f62fe") // darker half
    .patchLeft([x + 1.7, y + 1, z + 3.2], 1.6, 1.6, "#ffffff"); // boss
}

/** A rack of servers, lights on. */
export function rack(scene: Scene, [x, y, z]: Vec, units = 3) {
  for (let unit = 0; unit < units; unit++) {
    const base = z + unit * 3;
    scene
      .box([x, y, base], [6, 5, 3], casing)
      .patchLeft([x + 0.6, y + 5, base + 0.5], 4.8, 2, "#161616") // face plate
      .patchLeft([x + 1.2, y + 5, base + 1.1], 0.8, 0.8, "#42be65") // status light
      .patchLeft(
        [x + 2.4, y + 5, base + 1.1],
        0.8,
        0.8,
        unit === 1 ? "#ff9c20" : "#42be65",
      )
      .patchLeft([x + 3.9, y + 5, base + 1.2], 1.1, 0.5, "#6f6f6f"); // vent
  }
}

/** A block of glass with something valuable inside: nothing hidden. */
export function glass(scene: Scene, [x, y, z]: Vec, size = 6) {
  const pane: Shade = { top: "#bae6ff", left: "#82cfff", right: "#33b1ff" };
  const inside = size / 2;
  scene
    .box(
      [x + (size - inside) / 2, y + (size - inside) / 2, z + 0.6],
      [inside, inside, inside],
      gold,
    ) // the thing inside
    .box([x, y, z], [size, size, size], pane, { opacity: 0.34 })
    .patchLeft([x + 0.8, y + size, z + size - 2.6], 0.7, 1.8, "#ffffff", 0.75) // glints
    .patchLeft([x + 1.9, y + size, z + size - 1.8], 0.7, 1, "#ffffff", 0.75)
    .patchTop([x + 0.8, y + 0.8, z + size], 1.6, 0.7, "#ffffff", 0.6);
}

/** A robot, a head taller than the goose: the bot. */
export function robot(scene: Scene, at: Vec, facing?: Facing) {
  const shell: Shade = { top: "#f4f4f4", left: "#dde1e6", right: "#a2a9b0" };
  place(scene, at, facing)
    .top([-1, 0.5, 0], 8, 4.5, "#000000", 0.2) // shadow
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
    .front([1.7, 4.5, 8.6], 0.8, 0.8, "#33b1ff") // eyes
    .front([3.5, 4.5, 8.6], 0.8, 0.8, "#33b1ff")
    .box([2.5, 2, 11], [1, 1, 1.5], steel) // antenna
    .box([2.25, 1.75, 12.5], [1.5, 1.5, 1.5], red);
}

/**
 * A speech bubble hanging in the air, with a tail pointing down at
 * whoever is talking. It says "..." unless told to say "!". `at` is the
 * bubble's back lower corner, `size` its width and height, and `tail`
 * how far along the tail sits.
 */
export function bubble(
  scene: Scene,
  at: Vec,
  options: {
    says?: "..." | "!";
    shade?: Shade;
    size?: [width: number, height: number];
    tail?: number;
  } = {},
) {
  const shade = options.shade ?? paper;
  const [width, height] = options.size ?? [8, 5];
  const ink = "#161616";
  const pen = place(scene, at)
    .box([options.tail ?? 1.4, 0, -1.4], [1.4, 1, 1.4], shade) // tail
    .box([0, 0, 0], [width, 1, height], shade);

  const middle = width / 2;
  if (options.says === "!") {
    pen
      .front([middle - 0.55, 1, height / 2 - 0.3], 1.1, 1.9, ink)
      .front([middle - 0.55, 1, height / 2 - 1.7], 1.1, 1, ink);
    return;
  }
  for (const dot of [-1, 0, 1]) {
    pen.front([middle - 0.55 + dot * 2.1, 1, height / 2 - 0.55], 1.1, 1.1, ink);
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
  options: { facing?: Facing; crew?: (deck: Vec) => void } = {},
) {
  const pen = place(scene, at, options.facing);
  const hull: Shade = {
    top: wood.top,
    left: darkWood.left,
    right: darkWood.right,
  };
  const shields = ["#fa4d56", "#f1c21b", "#4589ff", "#f1c21b", "#fa4d56"];

  pen
    .top([6, 2, 0], 1.2, 15, "#a6c8ff", 0.55) // wash along the near side
    .box([2.5, -1, 6], [1, 1, 1], darkWood) // stern post, curling back
    .box([2.5, 0, 0], [1, 1, 7], darkWood)
    .box([1, 1, 0], [4, 2, 3], hull) // stern
    .box([0, 3, 0], [6, 13, 3], hull); // hull
  shields.forEach((colour, index) => {
    pen.side([6, 4.1 + index * 2.4, 0.7], 1.7, 1.7, colour);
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
    .box([1, 16, 0], [4, 2, 3], hull) // bow
    .top([0.6, 18, 0], 4.8, 1.2, "#a6c8ff", 0.55) // bow wave
    .box([2.5, 18, 0], [1, 1, 8.5], darkWood) // prow
    .box([2.5, 19, 7], [1, 1.5, 1.5], darkWood) // and its dragon's head
    .side([3.5, 19.6, 7.8], 0.5, 0.5, gold.top);
}

/** A flower: a single unit of colour on the lawn. */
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
    .patchRight([x + 8, y + 2.6, z + 2.4], 2.8, 2.2, "#82cfff") // window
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
    .patchLeft([x + 2.2, y + 6, z + 7.5], 1.6, 1.6, "#33b1ff")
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
        scene.patchLeft(
          [x + 1 + (column + index) * dot, y + 1, z + 4 + (4 - line) * dot],
          dot,
          dot,
          "#ff9c20",
        );
      });
    });
    column += digits[character][0].length + 1;
  }
}
