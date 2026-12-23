import { type Group, Matrix4, Quaternion, Vector3 } from "three";

import { ease, farewell } from "../farewell.ts";
import { noise } from "../palette.ts";
import { gather } from "./spirits.ts";

// The ancestors come home. When the tree is lit, the ones the giant snake let go stand round the ancestor tree in the hall, behind the
// family: among its roots, and in the air in rings up toward the crown, facing the family, their arms a little open in greeting. They
// are drawn like the rest of the magic, in gold light (`spirits.ts`). They fade in as the family turns to the screen, shine through the big hug, and then rise into the tree and fade.
export interface Ancestors {
  readonly group: Group;
  // The seconds since the tree was lit (null before it is), and the time.
  update(since: number | null, time: number): void;
}

const tree = new Vector3(0, 0, 6);
// Where the family hugs, for the ancestors to face.
const family = new Vector3(0, 0, 4);
const tiers = [
  { count: 14, height: 0, high: 0, radius: 1.65, scale: 1, spread: 0.6 },
  { count: 14, height: 1.5, high: 0.6, radius: 1.4, scale: 0.86, spread: 0.7 },
  { count: 12, height: 2.7, high: 0.8, radius: 1.0, scale: 0.74, spread: 0.8 },
];

export function buildAncestors(fine = true): Ancestors {
  const random = noise(1_854);
  const figures = gather(
    tiers.reduce((sum, tier) => sum + tier.count, 0),
    fine,
  );
  const { group } = figures;
  group.name = "ancestors";
  // Each one's place: round the back of the tree and up its sides, never between the family and the camera.
  const slots = tiers.flatMap((tier, level) =>
    Array.from({ length: tier.count }, (_, at) => {
      const angle = -1.85 + ((at + 0.2 + random() * 0.6) / tier.count) * 3.7;
      const radius = tier.radius + random() * tier.spread;
      const x = Math.max(-2.5, Math.min(2.5, Math.sin(angle) * radius));
      const place = new Vector3(
        x,
        tier.height + random() * tier.high,
        tree.z + Math.cos(angle) * radius,
      );
      return {
        bob: random() * Math.PI * 2,
        delay: random() * 1.1,
        level,
        place,
        scale: tier.scale * (0.92 + random() * 0.16),
        yaw: Math.atan2(family.x - place.x, family.z - place.z),
      };
    }),
  );
  const matrix = new Matrix4();
  const at = new Vector3();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const size = new Vector3();
  return {
    group,
    update(since, time) {
      group.visible =
        since !== null &&
        since >= farewell.appear[0] &&
        since < farewell.fade[1];
      if (since === null || !group.visible) return;
      const gone = ease(farewell.fade[0], farewell.fade[1], since);
      slots.forEach((slot, index) => {
        const start = farewell.appear[0] + slot.delay;
        const coming = ease(start, start + 0.8, since);
        // They rise a little out of the floor as they come, bob in the air, and are drawn up into the crown as they go.
        at.copy(slot.place);
        at.x = tree.x + (at.x - tree.x) * (1 - gone * 0.6);
        at.z = tree.z + (at.z - tree.z) * (1 - gone * 0.6);
        at.y +=
          (coming - 1) * 0.3 +
          (slot.level > 0 ? Math.sin(time * 1.2 + slot.bob) * 0.05 : 0) +
          gone * (2.4 + slot.level);
        size.setScalar(slot.scale * (1 - gone * 0.4));
        turn.setFromAxisAngle(up, slot.yaw);
        matrix.compose(at, turn, size);
        figures.put(index, matrix, coming * (1 - gone));
      });
      figures.settle();
    },
  };
}
