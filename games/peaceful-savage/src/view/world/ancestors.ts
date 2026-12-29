import { type Group, Matrix4, Quaternion, Vector3 } from "three";

import { ease, farewell } from "../farewell.ts";
import { noise } from "../palette.ts";
import { type Doing, gather } from "./gathering.ts";
import type { Dance } from "./spirit-steps.ts";

// The ancestors come home. When the tree is lit, the ones the giant snake let go stand round the ancestor tree in the hall, behind the
// family: among its roots, and in the air in rings up toward the crown. Each steps out of the light with a palm raised, and then they dance:
// the ones on the ground sweep an arm up to the sky, one side answering the other, and the rings over them whirl round the tree, the way
// the old ring dances went, against the clock. They are drawn like the rest of the magic, in gold light (`gathering.ts`). They fade in as the family turns to the screen, shine through the big hug, and then rise into the tree and fade.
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
  { count: 13, height: 2.0, high: 0.25, radius: 1.8, scale: 0.86, spread: 0.2 },
  { count: 11, height: 3.2, high: 0.3, radius: 1.35, scale: 0.74, spread: 0.2 },
];
// How long each greets before the dance, how long they take to go into it, and how fast the rings go round (radians a second).
const greets = 0.9;
const into = 0.6;
const goes = [0, 0.42, 0.6];
const ringed: readonly Dance[] = ["praise", "whirl", "swing"];

const lerpAngle = (from: number, to: number, much: number): number =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * much;

// First the greeting, then the dance: those on the one side of the tree a beat after those on the other.
function doing(level: number, x: number, time: number, dancing: number): Doing {
  const answers = level === 0 && x < 0;
  const dance = answers ? "answer" : (ringed[level] ?? "praise");
  const at = Math.max(0, dancing - Math.abs(x) * 0.12);
  const much = ease(0, into, dancing);
  return much >= 1
    ? { at, dance }
    : { at: time, dance: "greet", next: { at, dance, left: 0, much } };
}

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
      // On the ground, round the back of the tree; in the air, all the way round it.
      const angle =
        level === 0
          ? -1.85 + ((at + 0.2 + random() * 0.6) / tier.count) * 3.7
          : (at / tier.count) * Math.PI * 2;
      const radius = tier.radius + random() * tier.spread;
      const x = Math.max(-2.5, Math.min(2.5, Math.sin(angle) * radius));
      const place = new Vector3(
        x,
        tier.height + random() * tier.high,
        tree.z + Math.cos(angle) * radius,
      );
      return {
        angle,
        bob: random() * Math.PI * 2,
        delay: random() * 1.1,
        level,
        place,
        radius,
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
        const dancing = Math.max(0, since - start - greets);
        const round = slot.angle + dancing * (goes[slot.level] ?? 0);
        at.copy(slot.place);
        if (slot.level > 0) {
          at.x = tree.x + Math.sin(round) * slot.radius;
          at.z = tree.z + Math.cos(round) * slot.radius;
        }
        at.x = tree.x + (at.x - tree.x) * (1 - gone * 0.6);
        at.z = tree.z + (at.z - tree.z) * (1 - gone * 0.6);
        at.y +=
          (coming - 1) * 0.3 +
          (slot.level > 0 ? Math.sin(time * 1.2 + slot.bob) * 0.05 : 0) +
          gone * (2.4 + slot.level);
        size.setScalar(slot.scale * (1 - gone * 0.4));
        // The ring faces the way it goes, half turned to whoever is watching.
        const yaw =
          slot.level === 0
            ? slot.yaw
            : lerpAngle(
                Math.PI,
                round + Math.PI / 2,
                0.35 * ease(0, 1, dancing),
              );
        turn.setFromAxisAngle(up, yaw);
        matrix.compose(at, turn, size);
        figures.put(
          index,
          matrix,
          // A ring goes out of sight as it comes by in front, and is seen again behind the tree.
          coming *
            (1 - gone) *
            (slot.level === 0 ? 1 : ease(-0.75, 0.15, Math.cos(round))),
          doing(slot.level, slot.place.x, time + slot.bob, dancing),
        );
      });
      figures.settle();
    },
  };
}
