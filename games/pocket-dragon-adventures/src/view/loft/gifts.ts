import {
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
  Vector3,
} from "three";

import { gifts } from "../../rules/places.ts";
import { has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { rockShape } from "../fx/rocks.ts";
import { loadHoard } from "../treasures/hoard.ts";
import { metres, setDown } from "../lair/build.ts";
import type { Kit } from "../world/kit.ts";
import { createFlask } from "../world/flask.ts";
import { createWell, type Well } from "../world/well.ts";

// The sky garden's seven gifts, each over its own mossy stone in a ring of light; picked up, one spins away upward in sparks.
export interface Gifts {
  readonly group: Group;
  update(
    state: PlayState,
    time: number,
    glows: Glows,
    from: number,
    fire: Particles,
  ): number;
}

const models = {
  life: "GiftHeart",
  star: "GiftFlame",
} as const;
export const giftColours = {
  chest: new Color("#ffd24a"),
  life: new Color("#ff5a8a"),
  plasma: new Color("#5ae8ff"),
  potion: new Color("#ff4a5a"),
  star: new Color("#ffb04a"),
} as const;
const spot = new Vector3();
const push = new Vector3();

type Kind = (typeof gifts)[number]["kind"];
function modelOf(kind: Exclude<Kind, "plasma">): Group {
  if (kind === "potion") return createFlask().group;
  if (kind !== "chest") return setDown(models[kind], null);
  const chest = new Group();
  void loadHoard().then((hoard) => {
    chest.add(hoard.chest());
  });
  return chest;
}

export function buildGifts(kit: Kit): Gifts {
  const group = new Group();
  const given = gifts.map(({ kind, where }, k) => {
    const stand = new Mesh(rockShape(0.5, k + 20, 0.5, 2), kit.stone);
    stand.scale.y = 0.42;
    stand.position.set(metres(where.x), 0.02, metres(where.z));
    stand.castShadow = true;
    stand.receiveShadow = true;
    const ring = new Mesh(
      new TorusGeometry(0.62, 0.014, 6, 48).rotateX(Math.PI / 2),
      new MeshStandardMaterial({
        color: "#000000",
        emissive: giftColours[kind],
        emissiveIntensity: 1.6,
      }),
    );
    ring.position.set(metres(where.x), 0.06, metres(where.z));
    // (The well stands on the ground by itself, in a wider ring.)
    const well: Well | null = kind === "plasma" ? createWell() : null;
    stand.visible = kind !== "plasma";
    if (kind === "plasma") ring.scale.setScalar(1.15);
    const model =
      kind === "plasma" ? (well?.group ?? new Group()) : modelOf(kind);
    model.position.set(
      metres(where.x),
      well === null ? 0.55 : 0,
      metres(where.z),
    );
    model.scale.setScalar(kind === "potion" ? 1.5 : 1);
    group.add(stand, ring, model);
    return { kind, model, ring, takenAt: Number.NaN, well };
  });
  return {
    group,
    update(state, time, glows, from, fire) {
      let glow = from;
      given.forEach((gift, k) => {
        const taken = has(state.gifts, k);
        if (taken && Number.isNaN(gift.takenAt)) {
          gift.takenAt = time;
          for (let j = 0; j < 18; j += 1)
            fire.emit(
              gift.model.position,
              push.set(Math.cos(j) * 2, 2.6, Math.sin(j) * 2),
              j % 2 === 0 ? sprays.pixel : sprays.spark,
              0.2,
            );
        }
        if (!taken) gift.takenAt = Number.NaN;
        const t = taken ? Math.min(1, (time - gift.takenAt) / 0.6) : 0;
        gift.ring.visible = !taken;
        if (gift.well !== null) {
          gift.well.update(time, taken);
          if (taken) return;
          glows.set(
            glow,
            spot.copy(gift.model.position).setY(0.72),
            1.7,
            giftColours.plasma,
            0.1 + 0.03 * Math.sin(time * 2.2),
            0,
          );
          glow += 1;
          return;
        }
        gift.model.visible = t < 1;
        if (!gift.model.visible) return;
        gift.model.position.y =
          0.55 + 0.08 * Math.sin(time * 1.8 + k) + t * 1.6;
        gift.model.rotation.y = time * 0.8 + t * 9;
        gift.model.scale.setScalar(
          (gift.kind === "potion" ? 1.5 : 1) * (1 - t * t),
        );
        glows.set(
          glow,
          spot.copy(gift.model.position).setY(gift.model.position.y + 0.25),
          1.6,
          giftColours[gift.kind],
          0.24 + 0.05 * Math.sin(time * 2.2 + k),
          0,
        );
        glow += 1;
      });
      return glow;
    },
  };
}
