// Copied from design (src/art/scenes.ts) by design.mjs. Change it there, then run `node design.mjs`.
/**
 * Every illustration on the site, by name. Each one is a small scene put
 * together from the kit, and is served as an image at /art/<name>.svg.
 */
import {
  barrier,
  bubble,
  campfire,
  cartridge,
  chest,
  coins,
  cone,
  container,
  cottage,
  countdown,
  crane,
  desk,
  door,
  duck,
  flag,
  floating,
  flower,
  fog,
  glass,
  goose,
  ground,
  house,
  ice,
  kinds,
  lighthouse,
  longship,
  mailbox,
  openChest,
  padlock,
  pickaxe,
  rack,
  robot,
  rocket,
  shield,
  storm,
  sword,
  tiles,
  toolbox,
  topOf,
  torch,
  treasure,
  tree,
  turf,
  zzz,
  type Facing,
} from "./kit";
import {
  BLOCK,
  onScreen,
  Scene,
  type Art,
  type BlockKind,
  type Frame,
  type Vec,
} from "./voxel";

const lawn = (layout: string[]) =>
  ground(layout, { g: { kind: "grass" }, d: { kind: "grassDark" } });

/** A set of blocks, moved across by whole blocks. */
const moved = (blocks: Map<string, BlockKind>, dx: number, dy: number) =>
  new Map(
    [...blocks].map(([key, kind]) => {
      const [x, y, z] = key.split(",").map(Number);
      return [`${x + dx},${y + dy},${z}`, kind] as const;
    }),
  );

/* ------------------------------------------------------------------ */
/* The island (home page)                                              */
/* ------------------------------------------------------------------ */

function island(): Art {
  // Seen from above: rows run front-left, columns front-right.
  const blocks = floating(
    [
      "..GGg...",
      ".GHHgg..",
      "gGggggg.",
      "gggggggg",
      "gggggggg",
      ".gwwggg.",
      ".gwwgg..",
      "..ggg...",
    ],
    4,
  );
  // A tree at the back.
  tree(blocks, [5, 1, 0]);

  const scene = new Scene().blocks(blocks);
  const lawnTop = topOf(0);
  flower(scene, [22, 13, lawnTop], "pink");
  flower(scene, [26, 18, lawnTop], "purple");
  flower(scene, [25, 22, lawnTop], "yellow");
  flower(scene, [18, 26, lawnTop], "pink");
  flower(scene, [1, 14, lawnTop], "yellow");
  flower(scene, [6, 18, lawnTop], "purple");
  torch(scene, [20.5, 17.5, lawnTop], 6);
  // The goose, in front of the hill, looking into the pond.
  goose(scene, [10, 9, lawnTop]);
  return scene.render();
}

/* ------------------------------------------------------------------ */
/* Why QuackHost                                                       */
/* ------------------------------------------------------------------ */

/** The machine room: three racks, lights on, and the goose in its hard hat who mends them. */
function hardware(): Scene {
  const scene = new Scene();
  const floor = 2;
  tiles(scene, ["fffff", "fffff", "fffff", "fffff"], kinds.concrete, floor);
  rack(scene, [0.5, 0.5, floor], 5);
  rack(scene, [7, 0.5, floor], 4);
  rack(scene, [13.5, 0.5, floor], 5);
  goose(scene, [8, 5.2, floor], { wears: "hardHat" });
  return scene;
}

/** A wall with battlements, a shield hung on it and a guard on top. */
function protection(): Scene {
  const blocks = ground(["ssssss", "gggggg"], {
    s: { kind: "stone", height: 2, below: "stone" },
    g: { kind: "grass" },
  });
  // Battlements at both ends.
  blocks.set("0,0,3", kinds.stone);
  blocks.set("5,0,3", kinds.stone);

  const scene = new Scene().blocks(blocks);
  shield(scene, [8.5, 4, 4.9]);
  torch(scene, [1.5, 1.5, topOf(3)]);
  goose(scene, [7, 0, topOf(2)], { facing: "right", wears: "guard" });
  torch(scene, [21.5, 1.5, topOf(3)]);
  return scene;
}

/** Stairs to climb as a community grows, with a flag at the top. */
function scaling(): Scene {
  const blocks = ground(["aabbccdd", "aabbccdd"], {
    a: { kind: "grass" },
    b: { kind: "grass", height: 1 },
    c: { kind: "grass", height: 2 },
    d: { kind: "grass", height: 3 },
  });
  const scene = new Scene().blocks(blocks);
  flag(scene, [28.5, 1.5, topOf(3)]);
  goose(scene, [8.6, 2, topOf(1)], { facing: "right" });
  // The way up is lit, but for the step the goose is on.
  for (const step of [0, 2, 3]) torch(scene, [step * 8 + 7, 6.5, topOf(step)], 4);
  return scene;
}

/** What you pay for, in a glass case: nothing hidden. */
function clarity(): Scene {
  const scene = new Scene();
  const floor = 2;
  tiles(
    scene,
    ["ccc", "ccc", "ccc", "ccc", "ccc", "ccc"],
    kinds.concrete,
    floor,
  );
  goose(scene, [4, 0.5, floor]);
  // The case stands on a plinth, in front of the goose.
  scene.box([2, 14, floor], [8, 8, 3], kinds.stone, { outlined: true });
  glass(scene, [2.5, 14.5, floor + 3], 7);
  return scene;
}

/** The chest has an island of its own, well away from the servers. */
function backups(): Scene {
  const servers = moved(floating(["gg", "gg"], 1, 0), 0, 3);
  const elsewhere = moved(floating(["gg", "gg", "gg"], 1, 0), 3, 0);
  const scene = new Scene().blocks(elsewhere);
  goose(scene, [12.5, 0.3, topOf()]);
  torch(scene, [18.5, 1.5, topOf()]);
  chest(scene, [14, 7.8, topOf()]);
  scene.blocks(servers);
  rack(scene, [1, 13.5, topOf()], 3);
  return scene;
}

/** A house with a mailbox: an address of your own. */
function address(): Scene {
  const scene = new Scene().blocks(lawn(["gdggd", "ggdgg", "dgggd", "ggdgg"]));
  const top = topOf();
  house(scene, [1, 1, top]);
  flower(scene, [1.5, 12.5, top], "yellow");
  flower(scene, [17.5, 2, top], "pink");
  mailbox(scene, [4.5, 11.5, top]);
  goose(scene, [14.5, 4.5, top]);
  return scene;
}

/* ------------------------------------------------------------------ */
/* The closing call: launch in two minutes                             */
/* ------------------------------------------------------------------ */

/*
 * On no page while ordering is not open: its 2:00 board promises a speed,
 * so quack.host's closing panel shows `email`, for the waitlist's one
 * email, until the Client Portal takes orders (land d947885).
 */

function launch(): Art {
  const scene = new Scene();
  const floor = 2;
  tiles(
    scene,
    ["ppppp", "ppppp", "ppppp", "ppppp", "ppppp"],
    kinds.concrete,
    floor,
  );
  // Hazard stripes along the two near edges of the pad.
  for (let stripe = 0; stripe < 10; stripe += 2) {
    scene.patchTop([stripe * 2 + 0.5, 19, floor], 1.5, 0.7, "#f1c21b");
    scene.patchTop([19, stripe * 2 + 0.5, floor], 0.7, 1.5, "#f1c21b");
  }
  rocket(scene, [2.5, 3, floor]);
  countdown(scene, [10.5, 2.5, floor], "2:00");
  goose(scene, [13, 6.5, floor], { wears: "headset" });
  return scene.render();
}

/* ------------------------------------------------------------------ */
/* What you can host                                                   */
/* ------------------------------------------------------------------ */

/** A piece of overworld: a tree, a lawn, and something to dig with. */
function java(): Scene {
  const blocks = floating([".ggg.", "ggggg", "ggggg", ".gggg", "..gg."], 2, 0);
  tree(blocks, [1, 0, 0], 2, false);

  const scene = new Scene().blocks(blocks);
  const top = topOf();
  flower(scene, [17.5, 7, top], "purple");
  pickaxe(scene, [6, 14.5, top]);
  goose(scene, [11, 4.5, top]);
  flower(scene, [17, 13, top], "pink");
  flower(scene, [9.5, 17.5, top], "yellow");
  torch(scene, [13.5, 17, top]);
  return scene;
}

/**
 * Bedrock is the floor of the world, and the edition that friends on
 * different devices share: two geese meet on it, bill to bill.
 */
function bedrock(): Scene {
  const blocks = ground(["...bb", "...bb", "...bb", "bbbbb", "bbbbb"], {
    b: { kind: "bedrock" },
  });
  // Rock at the far end of the right arm. The left arm mirrors it: x and
  // y change places.
  for (const [x, y, height] of [
    [3, 0, 3],
    [4, 0, 2],
  ]) {
    for (let z = 1; z <= height; z++) {
      blocks.set(`${x},${y},${z}`, kinds.deepStone);
      blocks.set(`${y},${x},${z}`, kinds.deepStone);
    }
  }
  const scene = new Scene().blocks(blocks);

  // Diamonds in the rock: which face of which block, and where on it.
  type Face = "top" | "left" | "right";
  const diamond = (face: Face, [x, y, z]: number[], [a, b]: number[]) => {
    const [ux, uy, uz] = [x * BLOCK, y * BLOCK, z * BLOCK];
    if (face === "top")
      scene.patchTop([ux + a, uy + b, uz + BLOCK], 1, 1, "#bae6ff");
    if (face === "left")
      scene.patchLeft([ux + a, uy + BLOCK, uz + b], 1, 1, "#82cfff");
    if (face === "right")
      scene.patchRight([ux + BLOCK, uy + a, uz + b], 1, 1, "#33b1ff");
  };
  const diamonds: [Face, number[], number[]][] = [
    ["top", [3, 0, 3], [1.2, 1.4]],
    ["left", [3, 0, 3], [0.8, 1.8]],
    ["left", [3, 0, 2], [2.2, 0.9]],
    ["left", [3, 0, 1], [0.7, 2.3]],
    ["right", [3, 0, 3], [1.6, 1.2]],
    ["top", [4, 0, 2], [1.8, 1.6]],
    ["left", [4, 0, 2], [1.4, 1.3]],
    ["left", [4, 0, 1], [2.3, 2.1]],
    ["right", [4, 0, 2], [0.8, 2]],
    ["right", [4, 0, 1], [2.2, 0.9]],
  ];
  for (const [face, [x, y, z], [a, b]] of diamonds) {
    diamond(face, [x, y, z], [a, b]);
    if (face === "top") diamond("top", [y, x, z], [b, a]);
    else diamond(face === "left" ? "right" : "left", [y, x, z], [a, b]);
  }

  // Flecks in the floor and down its sides.
  const top = topOf();
  for (const [x, y] of [
    [18.6, 6],
    [12.6, 9],
    [18, 17.6],
    [13.4, 18.4],
    [9, 12.6],
    [6, 18.6],
  ]) {
    scene.patchTop([x, y, top], 1, 1, "#8d8d8d");
  }
  for (const [along, z] of [
    [1.5, 1],
    [6, 2.4],
    [10.5, 0.8],
    [14, 2.2],
    [17.5, 1.2],
  ]) {
    scene.patchLeft([along, 20, z], 1, 0.8, "#6f6f6f");
    scene.patchRight([20, along, z + 0.4], 1, 0.8, "#525252");
  }

  torch(scene, [12.5, 12.5, top]);
  goose(scene, [14, 4, top], { wears: "headset" });
  goose(scene, [4, 14, top], { facing: "right" });
  return scene;
}

/**
 * Terraria is played side-on, so its world is a block cut open: grass on
 * top, ore and a buried chest below, lava at the bottom.
 */
function terraria(): Scene {
  // One string per layer, top first, running along x. The block is two
  // deep; "o" is a cave, hollowed out of the front half only.
  const layers = ["ggg...", "dddggg", "soyddp", "DDcDLL"];
  const legend: Record<string, BlockKind> = {
    g: kinds.grass,
    d: kinds.dirt,
    s: kinds.stone,
    D: kinds.deepStone,
    o: kinds.bedrock,
    y: kinds.gold,
    p: kinds.amethyst,
    c: kinds.crystal,
    L: kinds.lava,
  };
  const cave = { x: 1, z: 1 };

  // Whatever lies behind or under the cave is drawn first, then what is
  // inside it, then everything else.
  const before = new Map<string, BlockKind>();
  const after = new Map<string, BlockKind>();
  layers.forEach((layer, index) => {
    const z = layers.length - 1 - index;
    [...layer].forEach((cell, x) => {
      if (cell === ".") return;
      const group = x <= cave.x && z <= cave.z ? before : after;
      group.set(`${x},0,${z}`, legend[cell]);
      if (cell !== "o") group.set(`${x},1,${z}`, legend[cell]);
    });
  });

  const scene = new Scene().blocks(before);
  const [cx, cz] = [cave.x * BLOCK, cave.z * BLOCK];
  scene
    .patchLeft([cx, BLOCK, cz], BLOCK, BLOCK, "#000000", 0.45) // in shadow
    .patchRight([cx, BLOCK, cz], BLOCK, BLOCK, "#000000", 0.5)
    .patchTop([cx, BLOCK, cz], BLOCK, BLOCK, "#000000", 0.4);
  treasure(scene, [cx + 0.9, BLOCK + 1.3, cz]);
  scene.blocks(after);

  flower(scene, [1.5, 5.5, topOf(3)], "pink");
  torch(scene, [10, 1, topOf(3)]);
  sword(scene, [6, 3.5, topOf(3)]);
  goose(scene, [12.5, 2, topOf(2)], { facing: "right" });
  return scene;
}

/**
 * Hytale is the adventure: a gateway of old stone with something bright in
 * it, a sword left standing in the courtyard, and a goose in a steel cap
 * about to go through.
 */
function hytale(): Scene {
  const blocks = ground(["sssss", "sssss", "gssss", "ssssg", "sgsss"], {
    s: { kind: "stone" },
    g: { kind: "grass" },
  });
  // The gateway stands along the back edge: two pillars, a lintel across
  // them, and the way through, which glows.
  for (let z = 1; z <= 3; z++) {
    blocks.set(`1,0,${z}`, kinds.deepStone);
    blocks.set(`4,0,${z}`, kinds.deepStone);
  }
  for (const x of [2, 3]) {
    blocks.set(`${x},0,3`, kinds.deepStone);
    blocks.set(`${x},0,1`, kinds.crystal);
    blocks.set(`${x},0,2`, kinds.crystal);
  }

  const scene = new Scene().blocks(blocks);
  const top = topOf();
  // The way through is one sheet of light, brightest in the middle, and
  // it falls on the courtyard in front.
  scene
    .light([12, 4.5, top + 4], "#3ddbd9", 5)
    .glows(() =>
      scene
        .patchLeft([8, 4, top], 8, 8, "#08bdba")
        .patchLeft([9.5, 4, top + 1.5], 5, 5, "#3ddbd9")
        .patchLeft([11, 4, top + 3], 2, 2, "#d9fbfb"),
    )
    .patchTop([8, 4, top], 8, 3, "#3ddbd9", 0.3);
  treasure(scene, [16.6, 5.2, top]);
  goose(scene, [1.5, 5.5, top], { wears: "guard" });
  sword(scene, [15, 14, top]);
  return scene;
}

/** A longship at sea, with a goose in a horned helmet at the bow. */
function valheim(): Scene {
  const sea = ground(["ww.", "www", "www", "www", "www", ".ww"], {
    w: { kind: "water" },
  });
  const scene = new Scene().blocks(sea);
  // Light on the water.
  const top = topOf();
  for (const [x, y, length] of [
    [0.8, 6.5, 1.6],
    [1.4, 15, 1.2],
    [10, 3, 1.4],
    [10.4, 11.5, 1],
    [6.5, 22.6, 1.8],
  ]) {
    scene.patchTop([x, y, top], length, 0.6, "#a6c8ff", 0.7);
  }
  longship(scene, [3, 2, top], {
    crew: (deck) => goose(scene, deck, { wears: "helmet" }),
  });
  return scene;
}

/** A goose gives the order and a bot answers. */
function bots(): Scene {
  const scene = new Scene();
  const floor = 2;
  tiles(scene, ["ppppp", "ppppp", "ppppp"], kinds.amethyst, floor);
  goose(scene, [14.5, 0.5, floor], { wears: "headset" });
  bubble(scene, [13.4, 7.5, floor + 13.3], {
    says: "!",
    size: [5.6, 5],
    tail: 2.4,
    shade: { top: "#ffd6e8", left: "#ff7eb6", right: "#ee5396" },
  });
  robot(scene, [2, 7, floor]);
  bubble(scene, [0.6, 9, floor + 16.5], { tail: 3.7 });
  return scene;
}

/** A stack of containers on the quay, and the goose in charge of it. */
function containers(): Scene {
  const scene = new Scene();
  const floor = 2;
  tiles(scene, ["ccccc", "ccccc", "ccccc"], kinds.concrete, floor);
  container(scene, [2, 1, floor], { paint: "teal" });
  container(scene, [7.5, 1, floor], { paint: "blue" });
  container(scene, [4.75, 1, floor + 5], { paint: "orange" });
  container(scene, [13, 1, floor], { paint: "teal" });
  torch(scene, [7, 9, floor + 10], 4);
  goose(scene, [13.5, 0.5, floor + 5], { wears: "hardHat" });
  return scene;
}

/* ------------------------------------------------------------------ */
/* QuackPlane                                                          */
/* ------------------------------------------------------------------ */

/**
 * GooseQuack in a headset beside a rack of servers on its own island,
 * running its server. QuackPlane's login page shows it unframed (see
 * livery.ts), and QuackVault's tile for QuackPlane's guides framed.
 */
export function plane(): Scene {
  const scene = new Scene().blocks(isle());
  rack(scene, rackAt, 3);
  goose(scene, gooseAt, { facing: "right", wears: "headset" });
  torch(scene, torchAt, 8);
  return scene;
}

/** The island a server stands on, where its rack stands, and where the goose does. */
const isle = () =>
  floating(["..ggg.", ".ggggg", "gggggg", "gggggg", ".gggg.", "..gg.."], 3);
const rackAt: Vec = [9, 1.5, topOf()];
const gooseAt: Vec = [1.5, 9, topOf()];
/**
 * And where a torch does at night, while the server is up or coming up. With
 * the server stopped, suspended or in the archive the island is dark, so by
 * night its light alone says which.
 */
const torchAt: Vec = [4.3, 18.8, topOf()];

/* ------------------------------------------------------------------ */
/* Moments: a server's island, in each state it can be in              */
/* ------------------------------------------------------------------ */

/** No server yet: a pad laid where the rack will stand, and a flag planted on it. */
function plot(): Scene {
  const scene = new Scene().blocks(isle());
  const top = topOf();
  scene.box([8.5, 1, top], [7, 6, 0.5], kinds.concrete, { outlined: true });
  // Its two near edges, marked in yellow.
  for (let mark = 0; mark < 3; mark++) {
    scene
      .patchTop([9.2 + mark * 2.2, 6.2, top + 0.5], 1.2, 0.5, "#f1c21b")
      .patchTop([14.7, 1.5 + mark * 1.9, top + 0.5], 0.5, 1.2, "#f1c21b");
  }
  flag(scene, [11.5, 3.5, top + 0.5]);
  goose(scene, gooseAt, { facing: "right", wears: "headset" });
  torch(scene, torchAt, 8);
  return scene;
}

/** Being set up: two units stand, a crane lowers the third, and the goose is in its hard hat. */
function setup(): Scene {
  const scene = new Scene().blocks(isle());
  const top = topOf();
  rack(scene, rackAt, 2, "off");
  crane(scene, [17.5, 3.4, top], {
    height: 13,
    reach: 6.5,
    drop: 2.2,
    load: ([x, y, z]) => rack(scene, [x - 3, y - 2.5, z - 3], 1, "off"),
  });
  goose(scene, gooseAt, { facing: "right", wears: "hardHat" });
  torch(scene, torchAt, 8);
  cone(scene, [17, 11, top]);
  return scene;
}

/** Stopped: the lights are off, and the goose is asleep beside the rack. */
function stopped(): Scene {
  const scene = new Scene().blocks(isle());
  const top = topOf();
  rack(scene, rackAt, 3, "off");
  goose(scene, [1.5, 10.5, top], { facing: "right", pose: "asleep" });
  zzz(scene, [7.4, 12.5, top + 4.4]);
  return scene;
}

/** Crashed: red lights, a unit out of line, smoke, and the goose has seen it. */
function crashed(): Scene {
  const scene = new Scene().blocks(isle());
  const top = topOf();
  const [x, y] = rackAt;
  rack(scene, [x, y, top], 1, "fault");
  rack(scene, [x, y + 1.2, top + 3], 1, "fault");
  rack(scene, [x, y, top + 6], 1, "fault");
  // Smoke, thinning as it rises.
  const smoke = { top: "#c6c6c6", left: "#a8a8a8", right: "#8d8d8d" };
  scene
    .box([x + 1, y + 1, top + 9.3], [2, 2, 2], smoke)
    .box([x + 2.9, y + 1.5, top + 11.5], [1.5, 1.5, 1.5], smoke)
    .box([x + 4.6, y + 1.2, top + 12.8], [1, 1, 1], smoke);
  goose(scene, gooseAt, { facing: "right", wears: "headset" });
  bubble(scene, [4.4, 10.4, top + 11.6], {
    says: "!",
    size: [5, 3.3],
    tail: 3.2,
  });
  return scene;
}

/** Suspended: the rack is dark and padlocked behind a barrier, and a guard stands by. */
function suspended(): Scene {
  const scene = new Scene().blocks(isle());
  const top = topOf();
  const [x, y] = rackAt;
  rack(scene, rackAt, 3, "off");
  padlock(scene, [x + 1.5, y + 5, top + 4.6]);
  barrier(scene, [6, 8.2, top], { length: 13 });
  goose(scene, [1.5, 11, top], { facing: "right", wears: "guard" });
  return scene;
}

/** Ended: the pad its rack stood on is bare, its files are kept in a chest, and the goose has the key to it. */
function ended(): Scene {
  const scene = new Scene().blocks(isle());
  const top = topOf();
  const [x, y] = rackAt;
  scene
    .box([x - 0.5, y - 0.5, top], [7, 6, 0.5], kinds.concrete, { outlined: true })
    .patchTop([x, y, top + 0.5], 6, 5, "#a8a8a8"); // where it stood, and the four bolts that held it
  for (const [dx, dy] of [[0.5, 0.5], [4.8, 0.5], [0.5, 3.8], [4.8, 3.8]]) scene.patchTop([x + dx, y + dy, top + 0.5], 0.7, 0.7, "#525252");
  goose(scene, gooseAt, { facing: "right", holds: "key" });
  chest(scene, [13.2, 14.8, top]);
  return scene;
}

/**
 * Out of sight: fog has come in over the rack and hides its lights, so nobody
 * can say how it is, and the goose goes to look, with a lantern. No fog
 * reaches past the island's own sides, or the ground would move as it came in.
 */
function unseen(): Scene {
  const scene = new Scene().blocks(isle());
  const top = topOf();
  const [x, y] = rackAt;
  fog(scene, [{ at: [x - 4.4, y - 1, top + 5.4], size: [4.2, 5, 1] }]);
  rack(scene, rackAt, 3, "off");
  fog(scene, [
    { at: [x + 6.2, y - 0.5, top + 1], size: [3.8, 5.5, 1] },
    { at: [x + 6.2, y - 0.4, top + 5.4], size: [2.8, 5.4, 1] },
    { at: [x - 1.6, y + 5.2, top + 1], size: [13.4, 4.6, 1] },
    { at: [x + 5, y + 9.8, top + 1], size: [5.6, 2.8, 1] },
    { at: [x + 0.4, y + 5.2, top + 4.4], size: [9.4, 4.4, 1] },
    { at: [x - 3.4, y + 5.2, top + 7.4], size: [4.4, 2.2, 1] },
    { at: [x + 1, y + 5.2, top + 7.4], size: [5.6, 3.8, 1] },
  ]);
  goose(scene, [0.8, 12, top], { facing: "right", wears: "headset", holds: "lantern" });
  return scene;
}

/** No room: a rack on every plot, and a goose in the air with nowhere to land. */
function full(): Scene {
  const scene = new Scene().blocks(lawn(["gdggd", "ggdgg", "dgggd", "ggdgg"]));
  const top = topOf();
  for (const y of [1, 9]) for (const x of [0.4, 7, 13.6]) rack(scene, [x, y, top], 2);
  goose(scene, [4, 2, top + 12], { facing: "right", pose: "flying" });
  return scene;
}

/** Archived: winter on the island, the rack kept in a block of ice, the goose in a scarf. */
function archived(): Scene {
  const blocks = isle();
  for (const [key, kind] of blocks) {
    if (kind === kinds.grass) blocks.set(key, kinds.snow);
    if (kind === kinds.grassDark) blocks.set(key, kinds.snowDark);
  }
  const scene = new Scene().blocks(blocks);
  const top = topOf();
  const [x, y] = rackAt;
  rack(scene, rackAt, 3, "off");
  ice(scene, [x - 1, y - 1, top], [8, 7, 10.2]);
  scene.box([x - 1, y - 1, top + 10.2], [8, 7, 0.7], kinds.snow.lip, { outlined: true }); // snowed on
  goose(scene, gooseAt, { facing: "right", wears: "scarf" });
  return scene;
}

/**
 * Migrate, between two shores: the old host's, of stone, where its rack
 * stands dark, as it is stopped before it is copied; the sea; and ours,
 * where the server's own rack waits for what is coming.
 */
function shores(brought?: (scene: Scene) => void): Scene {
  const blocks = ground(["sswwwgd", "sswwwdg", "sswwgdg", "..wgdgd"], {
    s: { kind: "stone" },
    w: { kind: "water" },
    g: { kind: "grass" },
    d: { kind: "grassDark" },
  });
  const scene = new Scene().blocks(blocks);
  const top = topOf();
  // Light on the water.
  for (const [x, y, length] of [
    [9, 2, 1.6],
    [14.5, 5.2, 1.4],
    [10, 9.6, 1.2],
    [9, 13.8, 1.6],
  ]) {
    scene.patchTop([x, y, top], length, 0.6, "#a6c8ff", 0.7);
  }
  rack(scene, [1, 0.6, top], 2, "off");
  rack(scene, [21.2, 0.6, top], 3, "off");
  brought?.(scene);
  torch(scene, [24.5, 14.5, top], 6); // on ours, for the goose to steer by
  return scene;
}

/** How far along x the goose carries the chest, from one shore to the other. */
const crossing = 18;

/** The goose carrying a server's chest, `share` of the way over, from 0 to 1. */
function carry(scene: Scene, share: number): Scene {
  const x = 2 + crossing * share;
  const [y, top] = [6, topOf()];
  chest(scene, [x, y, top + 2.4]);
  scene
    .box([x + 0.9, y + 1.8, top + 7.4], [0.3, 0.3, 2.4], kinds.trunk)
    .box([x + 4.8, y + 1.8, top + 7.4], [0.3, 0.3, 2.4], kinds.trunk);
  goose(scene, [x - 1.5, y, top + 7.8], { facing: "right", pose: "flying" });
  return scene;
}

/** Moving in: half of the way over, for where nobody says how far it has got. */
const migrate = (): Scene => carry(shores(), 0.5);

/**
 * The goose and the chest alone, at the old shore, to lay over `shores` and
 * move as far as the copy has got (`travels`). Their shadow goes with them, as
 * much of it as stays on the ground and clear of the racks the whole way over.
 */
const carrier = (): Scene =>
  carry(new Scene().floor([2, 5.6, topOf()], 8, 8), 0).within(shores());

/** Moved in: the chest stands at our rack, and the goose that brought it looks on. */
function landed(): Scene {
  const top = topOf();
  return shores((ours) => {
    chest(ours, [21.8, 7.6, top]);
    goose(ours, [10.5, 12, top], { facing: "right" });
  });
}

/**
 * A restore, between two islands, as on quack.host's Backups card: the one
 * the backups are kept on, well away from the servers, and the server's
 * own, its rack dark while its files are put back. It is Migrate's crossing
 * the other way about, coming home. The chests that stay are the other
 * backups: restoring one takes a copy, and leaves them all where they are.
 */
function isles(lights: "on" | "off" = "off", brought?: (scene: Scene) => void): Scene {
  const top = topOf();
  const scene = new Scene().blocks(floating(["ggg", "ggg"], 1, 0));
  chest(scene, [5.6, 0.4, top]);
  chest(scene, [5.6, 0.4, top + 5]);
  scene.blocks(moved(floating(["gggg", "gggg", "gggg"], 1, 0), 0, 4));
  brought?.(scene);
  rack(scene, [0.8, 21.8, top], 3, lights);
  torch(scene, [14.6, 20.6, top], 6); // on the server's own, for the goose to steer by
  return scene;
}

/** Where the chest hangs over the backups' island, and where it is set down at the server's rack. */
const [lifted, setDown]: [Vec, Vec] = [
  [3.4, 6, topOf()],
  [8.4, 22.6, topOf()],
];

/** The goose bringing the chest, `share` of the way home, from 0 to 1. */
function bring(scene: Scene, share: number): Scene {
  const [x, y, top] = lifted.map((from, axis) => from + (setDown[axis] - from) * share);
  chest(scene, [x, y, top + 2.4]);
  scene
    .box([x + 2.8, y + 0.4, top + 7.4], [0.3, 0.3, 2.4], kinds.trunk)
    .box([x + 2.8, y + 3.3, top + 7.4], [0.3, 0.3, 2.4], kinds.trunk);
  goose(scene, [x + 1, y - 2.5, top + 7.8], { pose: "flying" });
  return scene;
}

/** Being restored: half of the way home, for where nobody says how far it has got. */
const restoring = (): Scene => bring(isles(), 0.5);

/** The goose and the chest alone, over the backups' island, to lay over `isles` and move as far as the restore has got (`travels`). */
const bringer = (): Scene => bring(new Scene(), 0).within(isles());

/** Restored: the chest stands at the server's rack, lit again, and the goose that brought it behind it. */
function restored(): Scene {
  const scene = isles("on", (home) => goose(home, [4.2, 16.2, topOf()], { facing: "right" }));
  chest(scene, setDown);
  return scene;
}

/**
 * One place being put back, on the server's own island: the square of ground
 * it stands on is missing, as Minecraft keeps its world in squares, each
 * whole in itself, and all the rest is as it was. The rack is dark meanwhile.
 * It says the same whether the place comes from a backup or an undo.
 */
function gap(): Scene {
  const blocks = isle();
  for (const x of [2, 3]) for (const y of [3, 4]) {
    blocks.delete(`${x},${y},0`);
    blocks.set(`${x},${y},-1`, kinds.dirt);
  }
  const scene = new Scene().blocks(blocks);
  const top = topOf();
  rack(scene, rackAt, 3, "off");
  flower(scene, [5.5, 5.5, top], "yellow");
  flower(scene, [21.5, 13.2, top], "pink");
  torch(scene, torchAt, 8);
  return scene;
}

/** Where the square hangs as it sets out, over the far side of the island, and right over where it goes. */
const [high, home]: [Vec, Vec] = [
  [17, 6.5, topOf() + 3.4],
  [8, 12, topOf() + 0.6],
];

/** The goose with a square of ground and the cottage on it, `share` of the way home, from 0 to 1. */
function lower(scene: Scene, share: number): Scene {
  const [x, y, z] = high.map((from, axis) => from + (home[axis] - from) * share);
  turf(scene, [x, y, z], 2, 2);
  cottage(scene, [x, y, z + BLOCK]);
  goose(scene, [x + 2, y - 1, z + BLOCK + 6], { pose: "flying" });
  return scene;
}

/** One place being put back: half of the way home, for where nobody says how far it has got. */
const placing = (): Scene => lower(gap(), 0.5);

/** The goose and the square alone, as they set out, to lay over `gap` and move as far as it has got (`travels`). */
const placer = (): Scene => lower(new Scene(), 0).within(gap());

/** Put back: the cottage stands where it stood, the rest as it was, and the rack is lit. */
function placed(): Scene {
  const scene = new Scene().blocks(isle());
  const top = topOf();
  rack(scene, rackAt, 3);
  flower(scene, [5.5, 5.5, top], "yellow");
  goose(scene, [16.8, 0, top]);
  cottage(scene, [8, 12, top]);
  flower(scene, [21.5, 13.2, top], "pink");
  torch(scene, torchAt, 8);
  return scene;
}

/** The slot in the top of a rack of three units, for its game. */
const slot: Vec = [rackAt[0] + 0.5, rackAt[1] + 1.4, rackAt[2] + 9];

/**
 * Another game: the server's rack stays as it is, and a crane lowers the new
 * game into it, a cartridge. The one it ran is kept, whole, in a chest.
 */
function changing(): Scene {
  const scene = new Scene().blocks(isle());
  const top = topOf();
  rack(scene, rackAt, 3, "off");
  scene.patchTop(slot, 5, 1.5, "#161616");
  crane(scene, [17.5, 2.4, top], {
    height: 13,
    reach: 7.2,
    drop: 0.6,
    load: ([x, y]) => cartridge(scene, [x - 2.5, y - 0.8, top + 9], "orange", 3.4),
  });
  goose(scene, gooseAt, { facing: "right", wears: "hardHat" });
  torch(scene, torchAt, 8);
  openChest(scene, [13.2, 14.8, top], false);
  cartridge(scene, [13.7, 16.1, top + 3], "blue", 3.2);
  return scene;
}

/** Changed: the new game is in the rack and the one before it in its chest. No torch, as the server is stopped until it is started. */
function changed(): Scene {
  const scene = new Scene().blocks(isle());
  const top = topOf();
  rack(scene, rackAt, 3, "off");
  cartridge(scene, slot, "orange", 2.4);
  goose(scene, gooseAt, { facing: "right", wears: "headset" });
  openChest(scene, [13.2, 14.8, top], false);
  cartridge(scene, [13.7, 16.1, top + 3], "blue", 3.2);
  return scene;
}

/* ------------------------------------------------------------------ */
/* Moments: the account                                                */
/* ------------------------------------------------------------------ */

/** The wall an account is behind, with the path up to its door. */
const wall = () =>
  ground(["WWWWW", "ssgdg", "ssggd", "gsdgg"], {
    W: { kind: "stone", height: 3, below: "stone" },
    s: { kind: "stone" },
    g: { kind: "grass" },
    d: { kind: "grassDark" },
  });

/** Log in: a door in a wall, and the goose with the key to it. */
function login(): Scene {
  const scene = new Scene().blocks(wall());
  door(scene, [1.2, 4, topOf()]);
  torch(scene, [10, 4, topOf() + 5]);
  goose(scene, [14.5, 4.4, topOf()], { holds: "key" });
  return scene;
}

/**
 * Two-factor is on: the same door, and the goose with its key, which is not
 * enough: a guard beside the door asks for a second thing. The guard stands
 * clear of the lock and the key, and the door is not boarded, so it is never
 * taken for `closed`.
 */
function guarded(): Scene {
  const scene = new Scene().blocks(wall());
  door(scene, [1.2, 4, topOf()]);
  torch(scene, [10, 4, topOf() + 5]);
  goose(scene, [15.9, 4.1, topOf()], { wears: "guard" });
  goose(scene, [0.3, 11.3, topOf()], { facing: "right", holds: "key" });
  return scene;
}

/** Not yours to open: the same door, boarded up, and a guard in front of it. */
function closed(): Scene {
  const scene = new Scene().blocks(wall());
  door(scene, [1.2, 4, topOf()], true);
  goose(scene, [14.5, 4.4, topOf()], { wears: "guard" });
  return scene;
}

/** Check your email: the mailbox, its flag up, and the goose with a letter. */
function email(): Scene {
  const scene = new Scene().blocks(lawn(["gdgg", "ggdg", "dggg", "ggdg"]));
  const top = topOf();
  flower(scene, [1.5, 3, top], "yellow");
  flower(scene, [6, 1, top], "pink");
  mailbox(scene, [1.5, 9.5, top]);
  goose(scene, [10.5, 1.5, top], { holds: "letter" });
  torch(scene, [6.5, 13, top]);
  return scene;
}

/* ------------------------------------------------------------------ */
/* Moments: money                                                      */
/* ------------------------------------------------------------------ */

/** The counting floor: where clarity's glass case stands too. */
const counting = (scene: Scene) =>
  tiles(scene, ["cccc", "cccc", "cccc", "cccc"], kinds.concrete, 2);

/** Paid: the chest is full, and the bill in the goose's bill is ticked. */
function paid(): Scene {
  const scene = new Scene();
  counting(scene);
  openChest(scene, [1, 8, 2], true);
  coins(scene, [1.6, 13.2, 2], [5, 3]);
  goose(scene, [10.5, 1, 2], { holds: "paid" });
  torch(scene, [8.5, 14, 2]);
  return scene;
}

/** Unpaid: the chest is empty, and the bill in the goose's bill is marked in red. */
function unpaid(): Scene {
  const scene = new Scene();
  counting(scene);
  openChest(scene, [1, 8, 2], false);
  goose(scene, [10.5, 1, 2], { holds: "unpaid" });
  torch(scene, [8.5, 14, 2]);
  return scene;
}

/* ------------------------------------------------------------------ */
/* Moments: help, and how things stand                                 */
/* ------------------------------------------------------------------ */

/** Support: a desk, a screen, and the goose in its headset, answering. */
function support(): Scene {
  const scene = new Scene();
  const floor = 2;
  tiles(scene, ["ppppp", "ppppp", "ppppp", "ppppp"], kinds.amethyst, floor);
  goose(scene, [15, 1, floor], { wears: "headset" });
  bubble(scene, [14, 8, floor + 13.3], { size: [5.6, 5], tail: 2.4 });
  desk(scene, [0.5, 9.5, floor]);
  return scene;
}

/** Ask the flock: round a fire one goose asks, one in from another game answers, and a duck sits listening. */
function fireside(): Scene {
  const scene = new Scene().blocks(lawn([".gdgg", "gggdg", "dgggg", "ggdgg", "ggdgg"]));
  const top = topOf();
  duck(scene, [0.6, 6, top], { facing: "right" });
  goose(scene, [15.8, 1.6, top], { wears: "helmet" });
  bubble(scene, [14.6, 8.4, top + 16.2], { size: [6.4, 4.4], tail: 2.4 });
  goose(scene, [2.2, 15.6, top], { facing: "right" });
  bubble(scene, [7, 17.2, top + 13.4], { says: "?", size: [5, 5], tail: 1.8 });
  campfire(scene, [12.6, 12.6, top]);
  return scene;
}

/** The rock the lighthouse stands on, in the sea. */
const rock = () =>
  ground(["wwwww", "wRRRw", "wRRRw", "wRRRw", "wwwww"], {
    w: { kind: "water" },
    R: { kind: "stone", height: 1, below: "stone" },
  });

/** Everything is up: the lighthouse is lit. */
function up(): Scene {
  const scene = new Scene().blocks(rock());
  lighthouse(scene, [4.2, 10.7, topOf(1)], true);
  goose(scene, [11.8, 4.2, topOf(1)]);
  return scene;
}

/** Something is down: the light is out, under a storm. */
function down(): Scene {
  const scene = new Scene().blocks(rock());
  storm(scene, [12, 1, topOf(1) + 12]);
  lighthouse(scene, [4.2, 10.7, topOf(1)], false);
  goose(scene, [11.8, 4.2, topOf(1)], { wears: "hardHat" });
  return scene;
}

/** Work going on: a barrier, cones, a toolbox, and the goose in its hard hat. */
function works(): Scene {
  const scene = new Scene();
  const floor = 2;
  tiles(scene, ["ccccc", "ccccc", "ccccc", "ccccc"], kinds.concrete, floor);
  barrier(scene, [4, 1.5, floor], { length: 14, stripes: "hazard" });
  goose(scene, [1.5, 7, floor], { facing: "right", wears: "hardHat" });
  cone(scene, [16, 6.5, floor]);
  toolbox(scene, [12.5, 11.8, floor]);
  return scene;
}

/* ------------------------------------------------------------------ */
/* Moments: joining someone's server                                   */
/* ------------------------------------------------------------------ */

/**
 * Come and play: the server's island, its rack lit, the goose in its
 * headset minding it, and a second goose come to join, at its edge.
 */
function arrive(): Scene {
  const scene = new Scene().blocks(isle());
  const top = topOf();
  rack(scene, [8, 1, top], 3);
  goose(scene, [0.5, 9.5, top], { facing: "right", wears: "headset" });
  goose(scene, [18.8, 4.2, top]);
  torch(scene, torchAt, 8);
  return scene;
}

/**
 * Who is on: the server's island, its rack lit, and a goose for each
 * player, up to the five it has room for. With nobody on it is `plane`,
 * the goose in its headset alone with the rack.
 */
const flock = (players: number) => (): Scene => {
  const scene = new Scene().blocks(isle());
  const top = topOf();
  rack(scene, [8, 1, top], 3);
  // The farthest first: what stands further down the island is in front.
  const [x, y] = torchAt;
  [...flockPlaces.slice(0, players), { at: [x, y], facing: undefined }]
    .sort((a, b) => a.at[0] + a.at[1] - b.at[0] - b.at[1])
    .forEach(({ at: [x, y], facing }) =>
      facing ? goose(scene, [x, y, top], { facing }) : torch(scene, torchAt, 8),
    );
  return scene;
};

/**
 * Where each stands, in the order they come, so whoever was there stays put.
 * The picture is there to be counted, so two thirds of every goose shows with
 * all five on, and the rack's lights do. None reaches past the island's own
 * sides: pictures are centered, so the ground would move as one came on.
 */
const flockPlaces: { at: [x: number, y: number]; facing: Facing }[] = [
  { at: [16.8, 0], facing: "left" },
  { at: [4.8, 10.4], facing: "right" },
  { at: [17.6, 12], facing: "right" },
  { at: [8.8, 18.4], facing: "right" },
  { at: [0, 5.6], facing: "left" },
];

/** Asked to join: the door in the wall, shut, and the goose at it with its letter. */
function knock(): Scene {
  const scene = new Scene().blocks(wall());
  door(scene, [1.2, 4, topOf()]);
  torch(scene, [10, 4, topOf() + 5]);
  goose(scene, [11, 4.4, topOf()], { holds: "letter" });
  return scene;
}

/** Let in: the same door, open, the light from inside on the path, and the goose in it. */
function welcome(): Scene {
  const scene = new Scene().blocks(wall());
  door(scene, [1.2, 4, topOf()], "open");
  goose(scene, [3, 4.6, topOf()]);
  return scene;
}

/**
 * Pictures that are shown side by side share one frame, so they come out
 * at the same scale and stand on the same line. The frame is the widest
 * of them by the tallest; or the one given, which none of them may
 * outgrow.
 */
function framed<Name extends string>(
  builders: Record<Name, () => Scene>,
  within?: Frame,
): { frame: Frame; pictures: Record<Name, () => Art> } {
  const names = Object.keys(builders) as Name[];
  const built = names.map((name) => builders[name]());
  const frame = within ?? {
    width: Math.max(...built.map((scene) => scene.size().width)),
    height: Math.max(...built.map((scene) => scene.size().height)),
  };
  const large = built.flatMap((scene, index) => {
    const { width, height } = scene.size();
    return width > frame.width || height > frame.height
      ? [`${names[index]} is ${width} by ${height}`]
      : [];
  });
  if (large.length)
    throw new Error(
      `Larger than the frame, ${frame.width} by ${frame.height}: ${large.join(", ")}`,
    );
  const pictures = Object.fromEntries(
    names.map((name, index) => [name, () => built[index].render(4, frame)]),
  ) as Record<Name, () => Art>;
  return { frame, pictures };
}

/* ------------------------------------------------------------------ */
/* Elsewhere                                                           */
/* ------------------------------------------------------------------ */

/** A goose on a stack of blocks: the taller the stack, the bigger the server. */
const stack = (height: number) => (): Art => {
  const blocks = ground(["g", "d", "g"], {
    g: { kind: "grass", height: height - 1 },
    d: { kind: "grassDark", height: height - 1 },
  });
  const scene = new Scene().blocks(blocks);
  goose(scene, [0, 1.5, topOf(height - 1)]);
  return scene.render();
};

/** The 404 page: one goose, one strip of grass, nothing else in sight. */
function lost(): Art {
  const scene = new Scene().blocks(lawn(["g", "d", "g"]));
  goose(scene, [0, 1.5, topOf()]);
  return scene.render();
}

// The card pictures share one frame, so the two grids of cards on the
// home page, and QuackVault's tiles, are drawn at one scale.
const cards = framed({
  plane,
  java,
  bedrock,
  hytale,
  terraria,
  valheim,
  bots,
  containers,
  hardware,
  protection,
  scaling,
  clarity,
  backups,
  address,
});

// The moments are drawn into the cards' frame, so any picture can stand in
// for any other, at one scale, without the page around it moving.
const moments = framed(
  {
    plot,
    setup,
    stopped,
    crashed,
    suspended,
    ended,
    unseen,
    full,
    archived,
    migrate,
    shores,
    carrier,
    landed,
    restoring,
    isles,
    bringer,
    restored,
    placing,
    gap,
    placer,
    placed,
    changing,
    changed,
    login,
    guarded,
    email,
    closed,
    paid,
    unpaid,
    support,
    fireside,
    up,
    down,
    works,
    arrive,
    flock1: flock(1),
    flock2: flock(2),
    flock3: flock(3),
    flock4: flock(4),
    flock5: flock(5),
    knock,
    welcome,
  },
  cards.frame,
);

export const scenes = {
  island,
  launch,
  ...cards.pictures,
  ...moments.pictures,
  stack1: stack(1),
  stack2: stack(2),
  stack3: stack(3),
  stack4: stack(4),
  lost,
} satisfies Record<string, () => Art>;

export type SceneName = keyof typeof scenes;

/**
 * The pictures that move over another by how far something has got: how far
 * each goes from none of it to all of it, as a share of the frame's width
 * and of its height. It is moved by a transform, so nothing around it is.
 */
export const travels: Partial<Record<SceneName, { x: number; y: number }>> = {
  carrier: (([x, y]) => ({
    x: x / cards.frame.width,
    y: y / cards.frame.height,
  }))(onScreen([crossing, 0, 0])),
  bringer: (([x, y]) => ({
    x: x / cards.frame.width,
    y: y / cards.frame.height,
  }))(onScreen([setDown[0] - lifted[0], setDown[1] - lifted[1], 0])),
  placer: (([x, y]) => ({
    x: x / cards.frame.width,
    y: y / cards.frame.height,
  }))(onScreen(home.map((to, axis) => to - high[axis]) as Vec)),
};

/**
 * The picture of a running server, by how many are playing: a goose for
 * each, up to the five the island has room for. Not told how many, it is
 * the one that counts nobody.
 */
export const whoIsOn = (playing?: number): SceneName => {
  if (playing === undefined) return "arrive";
  if (playing < 1) return "plane";
  return `flock${Math.min(Math.floor(playing), 5)}` as SceneName;
};
