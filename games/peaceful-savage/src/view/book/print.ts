import { type BufferGeometry, Mesh, PlaneGeometry } from "three";

import type { Engraving } from "../../script/books.ts";
import { engrave } from "./engravings.ts";
import { drawWords, type Room } from "./lettering.ts";
import { paper } from "./paper.ts";

// A print to hang on a wall: a picture cut in line, or a few words in ink, on a sheet of old paper.
export function print(
  wide: number,
  high: number,
  on: { readonly picture?: Engraving; readonly words?: string },
  tint?: string,
): Mesh<BufferGeometry> {
  const tall = high / wide;
  const room: Room = { from: tall * 0.14, margin: 0.12, to: tall * 0.86 };
  const sheet = paper("scroll", tint);
  const made = drawWords(on.words ?? "", tall, room, (pen, w, h) => {
    if (on.picture !== undefined) engrave(pen, w, h, on.picture);
  });
  sheet.write(made?.texture ?? null);
  // All of it read already.
  sheet.read(99);
  return new Mesh(new PlaneGeometry(wide, high), sheet.material);
}
