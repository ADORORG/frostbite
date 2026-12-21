import {
  type BufferGeometry,
  Group,
  LatheGeometry,
  Mesh,
  type MeshPhysicalMaterial,
  Vector2,
  Vector3,
} from "three";

import { eggColours } from "./bubble.ts";
import { acted, sitStance } from "./beast/acts.ts";
import { applyStance, blinkAt } from "./beast/pose.ts";
import { type BeastRig, buildBeast } from "./beast/rig.ts";
import type { DragonId } from "./dragons/catalog.ts";
import { type DragonModel, loadDragon } from "./dragons/load.ts";
import { eggMaterial } from "./world/eggs.ts";

// The hatching, on the incubator's pad: the three eggs settle there, rock harder and harder while the glass dome lifts, their cracks glow,
// and then each breaks, its top flying off, and a hatchling (Pocket Dragons' tiger dragon as a baby) pops up out of its shell, blinks,
// looks at the grown dragon and flaps its little wings. The hatchlings are made while the dragon runs for the way out, one a frame, so the
// moment itself never stalls.
export interface Hatch {
  readonly group: Group;
  // Makes the next hatchling not yet made; true while there is more to make.
  prepare(): boolean;
  // Seconds since the eggs went into the incubator (negative before), and where the grown dragon stands.
  update(since: number, hero: Vector3): void;
}

// Half an egg's shell, height 1 at full size, cut round its middle with a zigzag edge: the bottom (`top` false) or the cap.
export function shellHalf(top: boolean, segments = 24): BufferGeometry {
  const profile: Vector2[] = [];
  const rows = 12;
  for (let i = 0; i <= rows; i += 1) {
    const t = top ? 0.55 + (0.45 * i) / rows : (0.55 * i) / rows;
    const radius =
      0.37 * Math.pow(Math.sin(Math.PI * t), 0.82) * (1.08 - 0.22 * t);
    profile.push(new Vector2(Math.max(0.0005, radius), t));
  }
  const geometry = new LatheGeometry(profile, segments);
  const position = geometry.getAttribute("position");
  // The cut: every other vertex on the edge row raised or lowered a little, for a broken edge.
  const edgeRow = top ? 0 : rows;
  for (let i = 0; i < position.count; i += 1) {
    if (i % (rows + 1) !== edgeRow) continue;
    const around = Math.floor(i / (rows + 1));
    position.setY(i, position.getY(i) + (around % 2 === 0 ? 0.05 : -0.04));
  }
  geometry.computeVertexNormals();
  return geometry;
}

interface Egg {
  readonly group: Group;
  readonly base: Mesh;
  readonly cap: Mesh;
  readonly material: MeshPhysicalMaterial;
  readonly spot: Vector3;
  baby: BeastRig | null;
}

// When the hatching's steps happen, in seconds from the eggs going in: the eggs appear, rock, crack, and the hatchlings are out.
export const hatchTimes = {
  appear: 1,
  crack: 3.6,
  out: 4.1,
  rock: 1.6,
} as const;

const ease = (t: number): number => {
  const s = Math.max(0, Math.min(1, t));
  // Up past full and settling back, for a pop.
  return 1 + 2.2 * Math.pow(s - 1, 3) + 1.2 * Math.pow(s - 1, 2);
};

export function createHatch(
  pad: Vector3,
  dome: Mesh,
  eggSize: number,
  detail: number,
): Hatch {
  const group = new Group();
  group.name = "hatch";
  // What hatches from each egg: the violet egg a Space dragon, the cyan egg a Water dragon, the Heart Egg Pinky.
  const babies: readonly DragonId[] = ["space", "water", "pinky"];
  const models = new Map<DragonId, DragonModel>();
  const bottom = shellHalf(false);
  const cap = shellHalf(true);
  const domeRest = dome.position.y;
  const eggs: Egg[] = eggColours.map((colour, index) => {
    const material = eggMaterial(colour ?? [1, 1, 1], index + 41, eggSize);
    const holder = new Group();
    const base = new Mesh(bottom, material);
    const top = new Mesh(cap, material);
    holder.add(base, top);
    holder.scale.setScalar(0.34);
    const turn = (index / 3) * Math.PI * 2 + 0.4;
    const spot = new Vector3(
      pad.x + Math.cos(turn) * 0.27,
      pad.y,
      pad.z + Math.sin(turn) * 0.27,
    );
    holder.position.copy(spot);
    group.add(holder);
    return { base, baby: null, cap: top, group: holder, material, spot };
  });
  const looking = new Vector3();
  for (const id of babies)
    void loadDragon(id).then((model) => models.set(id, model));
  return {
    group,
    prepare() {
      const next = eggs.find((egg) => egg.baby === null);
      if (next === undefined) return false;
      const id = babies[eggs.indexOf(next)] ?? "pinky";
      const model = models.get(id);
      if (model === undefined) return true;
      const baby = buildBeast(model, id, "hatchling", detail);
      baby.root.visible = false;
      group.add(baby.root);
      next.baby = baby;
      return eggs.some((egg) => egg.baby === null);
    },
    update(since, hero) {
      group.visible = since >= hatchTimes.appear;
      dome.position.y =
        domeRest + Math.max(0, Math.min(1, (since - 2.4) / 1.2)) * 0.9;
      if (!group.visible) return;
      eggs.forEach((egg, index) => {
        const own = since - index * 0.18;
        const rocking =
          Math.max(0, Math.min(1, (own - hatchTimes.rock) / 2)) *
          (own < hatchTimes.crack ? 1 : 0);
        egg.group.rotation.set(
          Math.sin(own * 17) * 0.22 * rocking,
          0,
          Math.cos(own * 13) * 0.18 * rocking,
        );
        egg.material.emissiveIntensity = 2.4 + rocking * 3;
        // The cap flies off and falls away, spinning.
        const flown = Math.max(0, own - hatchTimes.crack);
        egg.cap.position.set(
          flown * 0.8 * (index - 1),
          flown * 2.6 - flown * flown * 4.9,
          flown * 0.5,
        );
        egg.cap.rotation.set(flown * 7, 0, flown * 5 * (index - 1));
        egg.cap.visible = egg.cap.position.y > -3;
        const baby = egg.baby;
        if (baby === null) return;
        const out = own - hatchTimes.crack;
        baby.root.visible = out > 0;
        if (!baby.root.visible) return;
        const size = 0.7 + index * 0.05;
        baby.root.scale.setScalar(size * Math.max(0.01, ease(out / 0.5)));
        baby.root.position.copy(egg.spot).setY(egg.spot.y + 0.06);
        looking.copy(hero).sub(egg.spot);
        baby.root.rotation.y =
          Math.atan2(looking.x, looking.z) + Math.sin(own * 0.7 + index) * 0.2;
        const cheering = (own + index * 1.3) % 4.5;
        const time = own + index * 2.1;
        const stance =
          out > 1 && cheering < 1.4
            ? acted("cheer", cheering / 1.4, time).stance
            : sitStance();
        stance.head += 0.25;
        stance.lids = Math.max(-0.6, blinkAt(time));
        applyStance(baby, stance, time);
        baby.bones.head.scale.setScalar(1.22);
      });
    },
  };
}
