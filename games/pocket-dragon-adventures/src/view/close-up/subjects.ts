import {
  Box3,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Sphere,
} from "three";

import { type CardFace, idOf, isFace } from "../../card/faces.ts";
import { markOf } from "../../card/marks.ts";
import { metals } from "../../card/metals.ts";
import type { Find } from "../../script/finds.ts";
import { gemLook } from "../treasures/looks.ts";
import {
  loadTreasures,
  type TreasureName,
  wholeFlute,
} from "../treasures/load.ts";
import { eggMaterial, eggShape, neon } from "../world/eggs.ts";
import { loadFlask } from "../world/flask.ts";
import { loadLab } from "../world/lab.ts";
import { heap } from "../world/satchel.ts";
import { cardModel } from "./card-model.ts";
import { enliven, finePotion } from "./fine.ts";

// What each find looks like held up close: the same models as lie about the Depths, brought to their own middle and to one size, how each
// is best first seen, and the colour of the light it stands in.
export interface Look {
  readonly glow: string;
  // How it leans, and how far round it starts.
  readonly tilt?: number;
  readonly turn?: number;
  // How big beside the others (1).
  readonly size?: number;
}

export const closeLooks: Readonly<Record<Find, Look>> = {
  bell: { glow: "#ffcf6a", tilt: 0.35 },
  body: { glow: "#ffcf6a", tilt: 0.5 },
  chart: { glow: "#8fa8ff", tilt: 0.3 },
  egg0: { glow: "#a45cff", size: 0.92, tilt: 0.12 },
  egg1: { glow: "#4ae8ff", size: 0.92, tilt: -0.12 },
  ember: { glow: "#ff8a3a", tilt: 0.25 },
  feather: { glow: "#a8fbff", tilt: 0.3 },
  flute: { glow: "#ffcf6a", size: 1.25, tilt: 1.05 },
  heart: { glow: "#ff6a8a" },
  keyDrop: { glow: "#8dff3a", tilt: 0.2 },
  keyMoon: { glow: "#cfe4ff", tilt: 0.2 },
  keyStar: { glow: "#ffd84a", tilt: 0.2 },
  lens: { glow: "#5fe8ff" },
  life: { glow: "#ff5a8a" },
  mouthpiece: { glow: "#ffcf6a", tilt: 0.5 },
  potion: { glow: "#ff4a5a", tilt: 0.15 },
  root: { glow: "#7aff5a", tilt: 0.25 },
  satchel: { glow: "#ffcf5a", size: 1.1, turn: -0.5 },
  scale: { glow: "#5fffb0" },
  shard: { glow: "#c8b0ff", tilt: 0.15 },
  shell: { glow: "#ffb0d0", tilt: 0.3 },
  star: { glow: "#ffb04a" },
  stops: { glow: "#ffcf6a", tilt: 0.5 },
  tide: { glow: "#4ac8ff", tilt: 0.25 },
};

// How each is lit and stands; a card, with the light of its own metal, and nearly straight on.
export const lookOf = (find: CardFace | Find): Look =>
  isFace(find)
    ? { glow: metals[markOf(idOf(find))[2]].glow, size: 1.38, turn: 0.42 }
    : closeLooks[find];

const treasures: Readonly<Partial<Record<Find, TreasureName>>> = {
  bell: "Flute3",
  body: "Flute1",
  chart: "Chart",
  ember: "KeyEmber",
  feather: "Feather",
  heart: "Heart",
  lens: "Lens",
  mouthpiece: "Flute0",
  root: "KeyRoot",
  scale: "Scale",
  shell: "Shell",
  stops: "Flute2",
  tide: "KeyTide",
};
const machines: Readonly<Partial<Record<Find, string>>> = {
  keyDrop: "KeyDrop",
  keyMoon: "KeyMoon",
  keyStar: "KeyStar",
  life: "GiftHeart",
  star: "GiftFlame",
};

async function shapeOf(find: Find): Promise<Object3D | null> {
  const machine = machines[find];
  if (machine !== undefined) {
    const model = (await loadLab()).get(machine);
    return model === undefined ? null : enliven(model.clone(true));
  }
  const all = await loadTreasures();
  const treasure = treasures[find];
  if (treasure !== undefined) return all.copy(treasure);
  switch (find) {
    case "egg0":
    case "egg1": {
      const which = find === "egg0" ? 0 : 1;
      return new Mesh(
        eggShape(64),
        eggMaterial(neon[which === 0 ? 3 : 1] ?? [1, 1, 1]),
      );
    }
    case "flute":
      return wholeFlute(all);
    case "potion":
      await loadFlask();
      return finePotion();
    case "satchel": {
      const { material } = all.mesh("Coin");
      return material instanceof MeshStandardMaterial
        ? heap(all, material)
        : null;
    }
    case "shard":
      return new Mesh(all.mesh("GemB").geometry, gemLook(true));
    default:
      return null;
  }
}

const box = new Box3();
const ball = new Sphere();
// One find, its middle at the group's own and one metre from middle to edge, leaning as it is best seen.
export async function closeModel(find: CardFace | Find): Promise<Group> {
  const whole = new Group();
  const shape = isFace(find) ? cardModel(find) : await shapeOf(find);
  if (shape === null) return whole;
  const look = lookOf(find);
  shape.updateMatrixWorld(true);
  box.setFromObject(shape).getBoundingSphere(ball);
  const grow = (look.size ?? 1) / Math.max(1e-3, ball.radius);
  const middle = new Group();
  middle.scale.setScalar(grow);
  shape.position.sub(ball.center);
  middle.add(shape);
  middle.rotation.set(0, look.turn ?? 0, look.tilt ?? 0);
  whole.add(middle);
  return whole;
}
