// Copied from design (src/art/voxel.ts) by design.mjs. Change it there, then run `node design.mjs`.
/**
 * A tiny voxel renderer. It turns blocks and boxes into flat SVG paths in
 * a 2:1 isometric projection, the look of the home page illustration.
 * Everything here runs at build time; the site ships plain SVG images.
 *
 * Coordinates: x runs down-right on screen, y runs down-left, z is up.
 * A block is 4 units on each side, so smaller details (a beak, a sign)
 * can be drawn in quarter-block steps.
 *
 * One light falls on every scene, from high on the viewer's left. A top is
 * the brightest, the left side next, and the right side is turned away from
 * it; and every box throws a shadow to the right, on the ground, on a wall
 * or on whatever else is there. A piece never draws a shadow of its own. The
 * goose, and what gives light itself, throw one but are never in one.
 */

/** Units per block. */
export const BLOCK = 4;

/** Screen pixels per unit along each axis. */
const UX = 6;
const UY = 3;
const UZ = 7;

/** The three visible faces of a box, each with its own color. */
export interface Shade {
  top: string;
  left: string;
  right: string;
}

export type Vec = [x: number, y: number, z: number];

/** Where a spot comes out on screen, or how far a move goes there. */
export const onScreen = ([x, y, z]: Vec): [x: number, y: number] => [
  (x - y) * UX,
  (x + y) * UY - z * UZ,
];

/** How far a shadow falls along x and y for each unit of height above it. */
const FALL = { x: 0.45, y: -0.3 };

/** How dark a shadow is. */
const SHADE = 0.24;

type Point = [a: number, b: number];

/**
 * A surface the light reaches: a top, lying at height `at`, where a point is
 * its x and y; or a left side, standing at `at` along y, where it is its x
 * and z.
 */
interface Lit {
  on: "top" | "left";
  at: number;
  from: Point;
  to: Point;
}

interface Face {
  d: string;
  fill: string;
  outlined: boolean;
  opacity?: number;
  lit?: Lit;
}

/** How a box is drawn, where not as a plain solid one. */
export interface BoxOptions {
  outlined?: boolean;
  opacity?: number;
  /** Throws no shadow: light, smoke, and what hangs in the air only to be read. */
  weightless?: boolean;
}

const draw = (points: Vec[]) =>
  `${points
    .map((point, index) => {
      const [x, y] = onScreen(point);
      return `${index ? "L" : "M"}${+x.toFixed(2)} ${+y.toFixed(2)}`;
    })
    .join("")}Z`;

/** What is left of a shape without hollows, inside a rectangle. */
function clip(shape: Point[], from: Point, to: Point): Point[] {
  for (const axis of [0, 1] as const) {
    for (const [edge, side] of [
      [from[axis], 1],
      [to[axis], -1],
    ]) {
      const inside = (point: Point) => (point[axis] - edge) * side >= 0;
      shape = shape.flatMap((point, index) => {
        const last = shape[(index + shape.length - 1) % shape.length];
        if (inside(last) === inside(point)) return inside(point) ? [point] : [];
        const share = (edge - last[axis]) / (point[axis] - last[axis]);
        const cut = [0, 1].map(
          (along) => last[along] + (point[along] - last[along]) * share,
        ) as Point;
        return inside(point) ? [cut, point] : [cut];
      });
    }
  }
  return shape;
}

/** Twice the size of a shape, whichever way round it is drawn. */
const extent = (shape: Point[]) =>
  Math.abs(
    shape.reduce((sum, [a, b], index) => {
      const [c, d] = shape[(index + 1) % shape.length];
      return sum + a * d - b * c;
    }, 0),
  );

/** Whether all of `inner` lies in `outer`, two shapes without hollows drawn clockwise. */
const holds = (outer: Point[], inner: Point[]) =>
  inner.every(([a, b]) =>
    outer.every(([c, d], index) => {
      const [e, f] = outer[(index + 1) % outer.length];
      return (e - c) * (b - d) - (f - d) * (a - c) <= 0.001;
    }),
  );

export interface Frame {
  width: number;
  height: number;
}

export interface Art extends Frame {
  svg: string;
}

/** A block kind: its colors, and optionally a grass-like lip on its sides. */
export interface BlockKind extends Shade {
  lip?: Shade;
}

export class Scene {
  #faces: Face[] = [];
  #solids: { low: Vec; high: Vec }[] = [];
  #bright = false;
  #bounds = {
    minX: Infinity,
    minY: Infinity,
    maxX: -Infinity,
    maxY: -Infinity,
  };

  #quad(
    points: Vec[],
    fill: string,
    outlined: boolean,
    opacity?: number,
    on?: Lit["on"],
  ) {
    for (const point of points) {
      const [x, y] = onScreen(point);
      this.#bounds.minX = Math.min(this.#bounds.minX, x);
      this.#bounds.maxX = Math.max(this.#bounds.maxX, x);
      this.#bounds.minY = Math.min(this.#bounds.minY, y);
      this.#bounds.maxY = Math.max(this.#bounds.maxY, y);
    }
    // A shadow falls through what can be seen through, onto what is behind it.
    const lit =
      on && !opacity && !this.#bright
        ? {
            on,
            at: points[0][on === "top" ? 2 : 1],
            from: [
              Math.min(...points.map(([x]) => x)),
              Math.min(...points.map((point) => point[on === "top" ? 1 : 2])),
            ] as Point,
            to: [
              Math.max(...points.map(([x]) => x)),
              Math.max(...points.map((point) => point[on === "top" ? 1 : 2])),
            ] as Point,
          }
        : undefined;
    this.#faces.push({ d: draw(points), fill, outlined, opacity, lit });
  }

  /**
   * The shadows that fall on a surface, as one path, so where two meet it is
   * no darker. Each box is swept along the light from its near side to its
   * far one, and what lands on the surface is kept.
   */
  #shadow({ on, at, from, to }: Lit): string {
    const away = on === "top" ? 2 : 1;
    const across = on === "top" ? 1 : 2;
    const [a, b] =
      on === "top" ? [FALL.x, FALL.y] : [FALL.x / -FALL.y, 1 / FALL.y];

    let shapes: Point[][] = [];
    for (const { low, high } of this.#solids) {
      const far = high[away] - at;
      if (far < 0.001) continue;
      const near = Math.max(low[away] - at, 0);
      const [left, right] = [low[0], high[0]];
      const [bottom, top] = [low[across], high[across]];
      const shape = clip(
        [
          [left + near * a, top + near * b],
          [right + near * a, top + near * b],
          [right + far * a, top + far * b],
          [right + far * a, bottom + far * b],
          [left + far * a, bottom + far * b],
          [left + near * a, bottom + near * b],
        ],
        from,
        to,
      );
      if (extent(shape) < 0.02 || shapes.some((other) => holds(other, shape)))
        continue;
      shapes = [...shapes.filter((other) => !holds(shape, other)), shape];
    }
    return shapes
      .map((shape) =>
        draw(
          shape.map(([x, other]) =>
            on === "top" ? [x, other, at] : [x, at, other],
          ),
        ),
      )
      .join("");
  }

  #box(
    [x, y, z]: Vec,
    [w, d, h]: Vec,
    shade: Shade,
    outlined: boolean,
    faces = { top: true, left: true, right: true },
    opacity?: number,
  ) {
    if (faces.top) {
      this.#quad(
        [
          [x, y, z + h],
          [x + w, y, z + h],
          [x + w, y + d, z + h],
          [x, y + d, z + h],
        ],
        shade.top,
        outlined,
        opacity,
        "top",
      );
    }
    if (faces.left) {
      this.#quad(
        [
          [x, y + d, z + h],
          [x + w, y + d, z + h],
          [x + w, y + d, z],
          [x, y + d, z],
        ],
        shade.left,
        outlined,
        opacity,
        "left",
      );
    }
    if (faces.right) {
      this.#quad(
        [
          [x + w, y, z + h],
          [x + w, y + d, z + h],
          [x + w, y + d, z],
          [x + w, y, z],
        ],
        shade.right,
        outlined,
        opacity,
      );
    }
  }

  /**
   * Draws whole blocks, given as "x,y,z" keys in block coordinates. Faces
   * hidden by a neighbor are skipped, and far blocks are painted first.
   * Blocks get a dark outline so each one reads as a separate cube.
   */
  blocks(blocks: Map<string, BlockKind>): this {
    const ordered = [...blocks.entries()]
      .map(([key, kind]) => ({
        position: key.split(",").map(Number) as Vec,
        kind,
      }))
      .sort((a, b) => {
        const depthA = a.position[0] + a.position[1] + a.position[2];
        const depthB = b.position[0] + b.position[1] + b.position[2];
        return depthA - depthB || a.position[2] - b.position[2];
      });

    for (const { position, kind } of ordered) {
      const [x, y, z] = position;
      const faces = {
        top: !blocks.has(`${x},${y},${z + 1}`),
        left: !blocks.has(`${x},${y + 1},${z}`),
        right: !blocks.has(`${x + 1},${y},${z}`),
      };
      if (!faces.top && !faces.left && !faces.right) continue;

      const origin: Vec = [x * BLOCK, y * BLOCK, z * BLOCK];
      this.#box(origin, [BLOCK, BLOCK, BLOCK], kind, true, faces);
      this.shade(origin, [BLOCK, BLOCK, BLOCK]);
      if (kind.lip) {
        this.#box(
          [origin[0], origin[1], origin[2] + BLOCK - 1],
          [BLOCK, BLOCK, 1],
          kind.lip,
          true,
          { ...faces, top: false },
        );
      }
    }
    return this;
  }

  /**
   * Draws a box of any size, in units. Boxes are painted in the order
   * they are added, so add the ones furthest from the viewer first.
   */
  box(
    origin: Vec,
    size: Vec,
    shade: Shade,
    options: BoxOptions = {},
  ): this {
    this.#box(
      origin,
      size,
      shade,
      options.outlined ?? false,
      undefined,
      options.opacity,
    );
    if (!options.weightless && !options.opacity) this.shade(origin, size);
    return this;
  }

  /**
   * Draws what no shadow falls on: the goose, whose own head would cut its
   * white chest in two, and what gives light itself, such as a lamp.
   */
  bright(parts: () => void): this {
    this.#bright = true;
    parts();
    this.#bright = false;
    return this;
  }

  /** A flat patch on the side of something that faces right (the +x side). */
  patchRight(
    [x, y, z]: Vec,
    length: number,
    height: number,
    fill: string,
    opacity?: number,
  ): this {
    this.#quad(
      [
        [x, y, z + height],
        [x, y + length, z + height],
        [x, y + length, z],
        [x, y, z],
      ],
      fill,
      false,
      opacity,
    );
    return this;
  }

  /** A flat patch on the side of something that faces left (the +y side). */
  patchLeft(
    [x, y, z]: Vec,
    length: number,
    height: number,
    fill: string,
    opacity?: number,
  ): this {
    this.#quad(
      [
        [x, y, z + height],
        [x + length, y, z + height],
        [x + length, y, z],
        [x, y, z],
      ],
      fill,
      false,
      opacity,
      "left",
    );
    return this;
  }

  /** A flat patch lying on top of something. */
  patchTop(
    [x, y, z]: Vec,
    width: number,
    depth: number,
    fill: string,
    opacity?: number,
  ): this {
    this.#quad(
      [
        [x, y, z],
        [x + width, y, z],
        [x + width, y + depth, z],
        [x, y + depth, z],
      ],
      fill,
      false,
      opacity,
      "top",
    );
    return this;
  }

  /**
   * A box nobody sees, for its shadow: where the light would get under
   * something, such as a goose's belly, and draw a sliver on the ground.
   */
  shade(origin: Vec, size: Vec): this {
    this.#solids.push({
      low: origin,
      high: origin.map((edge, axis) => edge + size[axis]) as Vec,
    });
    return this;
  }

  /**
   * A floor nobody sees: all that shows of it is the shadow of what is in the
   * drawing. For what stands on nothing, or is laid over another drawing.
   */
  floor([x, y, z]: Vec, width: number, depth: number): this {
    this.#faces.push({
      d: "",
      fill: "none",
      outlined: false,
      lit: { on: "top", at: z, from: [x, y], to: [x + width, y + depth] },
    });
    return this;
  }

  /**
   * Takes another drawing's bounds for its own, so the two come out in one
   * frame with every spot in the same place: one to be laid over the other.
   */
  within(other: Scene): this {
    this.#bounds = { ...other.#bounds };
    return this;
  }

  /** How big the drawing is, with `padding` around it. */
  size(padding = 4): Frame {
    return {
      width: this.#bounds.maxX - this.#bounds.minX + padding * 2,
      height: this.#bounds.maxY - this.#bounds.minY + padding * 2,
    };
  }

  /**
   * The finished drawing as a standalone SVG document. Given a `frame`,
   * the drawing is stood on its bottom edge and centered or pushed to
   * either side, so that drawings sharing a frame come out at one scale
   * and on one line.
   */
  render(
    padding = 4,
    frame?: Frame,
    align: "center" | "left" | "right" = "center",
  ): Art {
    const own = this.size(padding);
    const width = frame?.width ?? own.width;
    const height = frame?.height ?? own.height;
    const spare = width - own.width;
    const minX =
      this.#bounds.minX -
      padding -
      (align === "right" ? spare : align === "left" ? 0 : spare / 2);
    const minY = this.#bounds.minY - padding - (height - own.height);

    const paths = this.#faces
      .map((face) => {
        const stroke = face.outlined
          ? "#161616"
          : face.opacity
            ? "none"
            : face.fill;
        const strokeWidth = face.outlined ? 1 : 0.5;
        const opacity = face.opacity ? ` opacity="${face.opacity}"` : "";
        const shadow = face.lit ? this.#shadow(face.lit) : "";
        return [
          face.d &&
            `<path d="${face.d}" fill="${face.fill}" stroke="${stroke}" stroke-width="${strokeWidth}"${opacity}/>`,
          shadow && `<path d="${shadow}" opacity="${SHADE}"/>`,
        ].join("");
      })
      .join("");

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${width} ${height}" width="${width}" height="${height}" stroke-linejoin="round">${paths}</svg>`;
    return { svg, width, height };
  }
}
