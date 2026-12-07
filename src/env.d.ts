/// <reference types="astro/client" />

// opentype.js ships no types of its own. src/art/letters.ts, copied from
// design, sets the name on the link cards with it; these are the parts it
// uses.
declare module "opentype.js" {
  export interface Path {
    toPathData(options: { decimalPlaces?: number; flipY?: boolean }): string;
  }

  export interface Font {
    unitsPerEm: number;
    tables: { os2?: { sCapHeight?: number } };
    getAdvanceWidth(
      text: string,
      fontSize: number,
      options?: { kerning?: boolean },
    ): number;
    getPath(
      text: string,
      x: number,
      y: number,
      fontSize: number,
      options?: { kerning?: boolean },
    ): Path;
  }

  const opentype: { parse(buffer: ArrayBufferLike): Font };
  export default opentype;
}
