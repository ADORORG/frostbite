import {
  type BufferGeometry,
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { shapesOf } from "../world/modelled.ts";
import { backCell, giltAt, onSheet } from "./sheets.ts";

// The deck's own pieces, as they were modelled in Blender (art/things/cards.py): a card, those that stand in the box, the pile to draw from,
// and the box with its lid. All of the cards share one sheet, so a card is one thing to draw whatever is printed on it.
export type Pieces = "deckcard" | "deckpack" | "deckpile";

// A piece made of cards, with `cell` of the sheet on whatever of it faces up.
export function cardsOf(piece: Pieces, cell = 0): BufferGeometry {
  const parts = [...shapesOf(piece)].map(([name, shape]) => {
    const own = shape.clone();
    const uv = own.getAttribute("uv");
    const laid = Array.from({ length: uv.count }, (_, k) =>
      name === "gilt"
        ? giltAt
        : onSheet(name === "back" ? backCell : cell, uv.getX(k), uv.getY(k)),
    );
    return own.setAttribute("uv", new Float32BufferAttribute(laid.flat(), 2));
  });
  const [first] = parts;
  if (first === undefined) throw new Error(`there is no ${piece}`);
  return mergeGeometries(parts) ?? first;
}

export interface BoxStuffs {
  readonly cards: Material;
  readonly gilt: Material;
  readonly print: Material;
  readonly velvet: Material;
}

export interface DeckBox {
  readonly group: Group;
  // How far its lid is open (0 to 1); the cards in it come up a little as it opens.
  open(much: number): void;
}

// Where the lid's hinge is, and how far the lid goes back.
const hinge = { back: -0.038, up: 0.15 } as const;
const falls = 1.95;

export function buildBox(stuffs: BoxStuffs): DeckBox {
  const group = new Group();
  group.name = "deckbox";
  const lid = new Group();
  lid.position.set(0, hinge.up, hinge.back);
  const of: Readonly<Record<string, Material | undefined>> = {
    print: stuffs.print,
    velvet: stuffs.velvet,
  };
  const add = (to: Group, name: "deckbox" | "decklid"): void => {
    for (const [stuff, shape] of shapesOf(name)) {
      const mesh = new Mesh(shape, of[stuff] ?? stuffs.gilt);
      mesh.name = stuff;
      mesh.castShadow = stuff === "print";
      mesh.receiveShadow = true;
      to.add(mesh);
    }
  };
  add(group, "deckbox");
  add(lid, "decklid");
  const pack = new Mesh(cardsOf("deckpack", 4), stuffs.cards);
  pack.name = "pack";
  group.add(lid, pack);
  const open = (much: number): void => {
    lid.rotation.x = -falls * much;
    pack.position.y = 0.005 + 0.024 * much;
  };
  open(0);
  return { group, open };
}
