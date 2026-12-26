import {
  CanvasTexture,
  Color,
  DataTexture,
  type Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  type Texture,
} from "three";

import { type PhotoFind, photoFinds } from "../../script/finds.ts";
import { framedWith } from "../close-up/leaves.ts";

// The photographs on the wall of the hall, in their gilt frames. The frames are hung as the house is built; the prints are put in them once
// the family has been photographed (`photographs.ts`).
const blank = (): Texture => {
  const one = new DataTexture(new Uint8Array([70, 46, 62, 255]), 1, 1);
  one.colorSpace = SRGBColorSpace;
  one.needsUpdate = true;
  return one;
};
const prints = new Map<PhotoFind, MeshStandardMaterial>();
const printOf = (find: PhotoFind): MeshStandardMaterial => {
  const known = prints.get(find);
  if (known !== undefined) return known;
  // It has a picture from the first, so the one that takes its place needs no new shader.
  const made = new MeshStandardMaterial({
    emissive: new Color("#ffffff"),
    emissiveIntensity: 0.12,
    emissiveMap: blank(),
    map: blank(),
    roughness: 0.6,
  });
  prints.set(find, made);
  return made;
};

export function hangPhoto(
  find: PhotoFind,
  picture: HTMLCanvasElement | null,
): void {
  if (picture === null) return;
  const print = new CanvasTexture(picture);
  print.colorSpace = SRGBColorSpace;
  print.anisotropy = 8;
  const stuff = printOf(find);
  stuff.map = print;
  stuff.emissiveMap = print;
}

// Where each hangs (across and up, from the middle of the foot of them all), and how large it is.
const hung: Readonly<
  Record<PhotoFind, readonly [x: number, y: number, w: number, h: number]>
> = {
  photo0: [0, 0.56, 0.6, 0.4],
  photo1: [-0.55, 0.62, 0.27, 0.34],
  photo2: [0.55, 0.62, 0.27, 0.34],
  photo3: [-0.3, 0.1, 0.27, 0.34],
  photo4: [0.3, 0.1, 0.27, 0.34],
};

export function photoWall(): Object3D[] {
  return photoFinds.map((find): Group => {
    const [x, y, w, h] = hung[find];
    const frame = framedWith(null, null, w / 0.42, h / 0.42);
    frame.scale.setScalar(0.42);
    // Its glass and its brown paper back are for the hand; on the wall, only the frame and the print.
    frame.children.slice(1).forEach((part) => {
      part.removeFromParent();
    });
    const print = new Mesh(
      new PlaneGeometry(w / 0.42, h / 0.42),
      printOf(find),
    );
    frame.add(print);
    frame.position.set(x, y, 0.014);
    return frame;
  });
}
