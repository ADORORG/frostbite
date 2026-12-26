import {
  Group,
  type Material,
  Matrix4,
  type Mesh,
  type Object3D,
  Quaternion,
  Vector3,
} from "three";

import type { Tone } from "../palette.ts";
import { painted } from "../palette.ts";
import { type Drink, type Holding, type Snack, ways } from "./eating.ts";
import { stuffsFor } from "../world/larder.ts";
import { modelled } from "../world/modelled.ts";

// What a hand holds to eat or drink, in the hand itself: a thing for each bite gone out of it, or a glass with what is left in it. Made the
// first time that hand holds one, of what the fridge is full of.
export interface Handful {
  readonly group: Group;
  show(holding: Holding | null): void;
}

const colours: Readonly<Record<Drink, string>> = {
  berry: "#b01c48",
  orange: "#f29a20",
  water: "#cfeaf5",
};
// How a thing lies in the right hand: standing toward the thumb, or, between finger and thumb, on out along the fingers and flat to the thumb.
const gripped = new Quaternion().setFromAxisAngle(
  new Vector3(0, 0, 1),
  Math.PI / 2,
);
const pinched = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(
    new Vector3(0, 0, -1),
    new Vector3(0, -1, 0),
    new Vector3(-1, 0, 0),
  ),
);
const shared: Tone = { value: 1 };
let made: {
  drinks: Record<Drink, Material>;
  plain: Material;
  stuffs: ReturnType<typeof stuffsFor>;
} | null = null;
function stuffs() {
  if (made !== null) return made;
  const drink = (color: string): Material =>
    painted(shared, { clear: 1, color, roughness: 0.12 });
  made = {
    drinks: {
      berry: drink(colours.berry),
      orange: drink(colours.orange),
      water: drink(colours.water),
    },
    plain: painted(shared, { color: "#ffffff" }),
    stuffs: stuffsFor(shared, { value: 0.12 }),
  };
  return made;
}

export function handful(): Handful {
  const group = new Group();
  group.name = "handful";
  const kept = new Map<string, Object3D>();
  const have = (name: string): Object3D => {
    const known = kept.get(name);
    if (known !== undefined) return known;
    const { plain, stuffs: all } = stuffs();
    const one = modelled(name, all, plain);
    kept.set(name, one);
    group.add(one);
    return one;
  };
  const eaten = (what: Snack, left: number): string =>
    `${what}-${String(Math.min(3, Math.round((1 - left) * 4)))}`;
  return {
    group,
    show(holding) {
      group.visible = holding !== null;
      for (const one of kept.values()) one.visible = false;
      if (holding === null) return;
      const { drink, left, size, what } = holding;
      group.quaternion.copy(ways[what].hold === "pinch" ? pinched : gripped);
      group.scale.setScalar(Math.max(0.001, size));
      if (what !== "drink") {
        have(eaten(what, left)).visible = true;
        return;
      }
      have("cup").visible = true;
      const inside = have("drink");
      inside.visible = left > 0.02;
      inside.position.y = 0.01;
      inside.scale.y = Math.max(0.01, left);
      const paint = stuffs().drinks[drink ?? "water"];
      inside.traverse((part) => {
        const mesh = part as Partial<Mesh>;
        if (mesh.isMesh === true) mesh.material = paint;
      });
    },
  };
}
