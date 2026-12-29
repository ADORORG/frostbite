import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  Group,
  type Material,
  Mesh,
  Skeleton,
  SkinnedMesh,
  Vector3,
} from "three";

import { roster } from "../../roster/index.ts";
import { emblemMaterial } from "../body/emblem.ts";
import { dressOf } from "../body/palette.ts";
import { restyled, styleFor, styles } from "../body/styles.ts";
import { eyesOf } from "../people/eyes.ts";
import { heart } from "../people/hair/heart.ts";
import { skinsOf } from "../people/skins.ts";
import { packed } from "./athlete.ts";
import { fleshOf } from "./flesh.ts";
import { type Garb, garbOf, trimOf } from "./garb.ts";
import { hideOf, hideStuff } from "./hide.ts";
import { outfitFor } from "./outfits.ts";
import { piecesOf } from "./pieces.ts";
import { tressStuff } from "./tresses.ts";

// The fitting room: a scrap of everything anybody on the roster is made of (skin and hides, hair, each stuff in each pattern it is worn in),
// hung on one bone where nobody sees it. It is made ready with the places (`warm.ts`), so that nobody's coming in ever stops the picture.
const sewn = new Set(["bottom", "jacket", "top"]);

export function scrap(morphs: number): BufferGeometry {
  const shape = new BufferGeometry();
  const of = (each: number, value: number): BufferAttribute =>
    new BufferAttribute(new Float32Array(each * 3).fill(value), each);
  shape.setAttribute(
    "position",
    new BufferAttribute(
      new Float32Array([0, 0, 0, 0.001, 0, 0, 0, 0.001, 0]),
      3,
    ),
  );
  for (const [name, each, value] of [
    ["normal", 3, 0.577],
    ["uv", 2, 0],
    ["marks", 4, 0.5],
    ["marks2", 4, 0],
    ["seam", 3, 0],
    ["hand", 1, 0],
    ["color", 3, 0.5],
    ["metal", 1, 0],
    ["shine", 1, 0],
    ["skinIndex", 4, 0],
    ["skinWeight", 4, 0.25],
  ] as const)
    shape.setAttribute(name, of(each, value));
  if (morphs > 0) {
    shape.morphTargetsRelative = true;
    shape.morphAttributes.position = Array.from({ length: morphs }, () =>
      of(3, 0),
    );
  }
  return shape;
}

export function createFittingRoom(): Group {
  const room = new Group();
  room.visible = false;
  const bone = new Bone();
  room.add(bone);
  const skeleton = new Skeleton([bone]);
  const plain = scrap(0);
  const moved = scrap(packed.looks.length);
  const hang = (stuff: Material, shape = plain): void => {
    const mesh = new SkinnedMesh(shape, stuff);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    room.add(mesh);
    mesh.bind(skeleton);
  };
  // Every stuff there is a cut or a trim of, once in each pattern, printed and plain.
  const emblem = new DataTexture(new Uint8Array(4), 1, 1);
  const seen = new Set<string>();
  const wear = (
    garb: Omit<Garb, "chest" | "emblem">,
    print: boolean,
    cut: boolean,
  ) => {
    const key = [garb.stuff, garb.pattern ?? "", print, cut].join();
    if (seen.has(key)) return;
    seen.add(key);
    const whole = { ...garb, chest: 1.3, emblem: print ? emblem : null };
    hang(cut ? garbOf(whole) : trimOf(whole));
  };
  const tint = { accent: "#888888", main: "#888888", second: "#888888" };
  for (const stuff of ["satin", "stretch"] as const)
    wear({ dye: tint, stuff }, false, true);
  roster.forEach(({ fighter, look }, n) => {
    const own = styleFor(look, fighter.index);
    const style = n < styles.length ? "official" : own;
    const outfit = outfitFor(restyled(look, style), dressOf(look), style);
    for (const { garb, printed = false, sheet } of outfit.layers)
      wear(garb, printed, sewn.has(sheet));
    for (const { garb } of outfit.skirts) wear(garb, false, true);
  });
  const skin = fleshOf({
    beard: 0,
    brows: "#2a1a12",
    cover: 0,
    coverColours: ["#888888", "#888888"],
    eye: new Vector3(),
    female: false,
    gloves: null,
    scalp: 0,
    skin: "#8d5a3b",
    unit: 0.03,
  });
  hang(skin.body);
  hang(skin.face, moved);
  const { lash, mouth } = skinsOf(null, {});
  hang(lash, moved);
  hang(mouth, moved);
  for (const hide of new Set(Object.values(hideOf))) hang(hideStuff(hide));
  hang(tressStuff("#2a1a12", "#2a1a12"));
  hang(piecesOf());
  // What rides on them unbent: eyes, the dark within a head of coils, and the emblem on a medallion.
  eyesOf(room, [[0, 0, 0, 0.001]], {}, {}, 0);
  room.add(heart(new Vector3(1, 1, 1), () => true, "#2a1a12", {}));
  const medal = roster[0] === undefined ? null : emblemMaterial(roster[0].look);
  if (medal !== null) room.add(new Mesh(plain, medal));
  return room;
}
