// Copied from design (src/art/voxel.ts) by design.mjs. Change it there, then run `node design.mjs`.
/**
 * A tiny voxel renderer. It turns blocks and boxes into flat SVG paths in
 * a 2:1 isometric projection, the look of the home page illustration.
 * Everything here runs at build time; the site ships plain SVG images.
 *
 * Coordinates: x runs down-right on screen, y runs down-left, z is up.
 * A block is 4 units on each side, so smaller details (a beak, a sign)
 * can be drawn in quarter-block steps.
 */

/** Units per block. */
export const BLOCK = 4;

/** Screen pixels per unit along each axis. */
const UX = 6;
const UY = 3;
const UZ = 7;

/** The three visible faces of a box, each with its own colour. */
export interface Shade {
  top: string;
  left: string;
  right: string;
}

export type Vec = [x: number, y: number, z: number];

interface Face {
  d: string;
  fill: string;
  outlined: boolean;
  opacity?: number;
}

export interface Frame {
  width: number;
  height: number;
}

export interface Art extends Frame {
  svg: string;
}

/** A block kind: its colours, and optionally a grass-like lip on its sides. */
export interface BlockKind extends Shade {
  lip?: Shade;
}

export class Scene {
  #faces: Face[] = [];
  #bounds = {
    minX: Infinity,
    minY: Infinity,
    maxX: -Infinity,
    maxY: -Infinity,
  };

  #quad(points: Vec[], fill: string, outlined: boolean, opacity?: number) {
    const d = points
      .map(([x, y, z], index) => {
        const sx = (x - y) * UX;
        const sy = (x + y) * UY - z * UZ;
        this.#bounds.minX = Math.min(this.#bounds.minX, sx);
        this.#bounds.maxX = Math.max(this.#bounds.maxX, sx);
        this.#bounds.minY = Math.min(this.#bounds.minY, sy);
        this.#bounds.maxY = Math.max(this.#bounds.maxY, sy);
        return `${index === 0 ? "M" : "L"}${sx} ${sy}`;
      })
      .join("");
    this.#faces.push({ d: `${d}Z`, fill, outlined, opacity });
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
   * hidden by a neighbour are skipped, and far blocks are painted first.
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
    options: { outlined?: boolean; opacity?: number } = {},
  ): this {
    this.#box(
      origin,
      size,
      shade,
      options.outlined ?? false,
      undefined,
      options.opacity,
    );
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
    );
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
   * the drawing is stood on its bottom edge and either centred or pushed
   * to the right, so that drawings sharing a frame come out at one scale
   * and on one line.
   */
  render(
    padding = 4,
    frame?: Frame,
    align: "centre" | "left" | "right" = "centre",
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
        return `<path d="${face.d}" fill="${face.fill}" stroke="${stroke}" stroke-width="${strokeWidth}"${opacity}/>`;
      })
      .join("");

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${width} ${height}" width="${width}" height="${height}" stroke-linejoin="round">${paths}</svg>`;
    return { svg, width, height };
  }
}
