import { Vector3 } from "three";

import type { HeroId } from "../../rules/constants.ts";
import type { Character } from "./character.ts";
import { both, hand } from "./keys.ts";
import { people } from "./people.ts";
import { smooth } from "./profile.ts";
import type { Quiet } from "./quiet.ts";

// A hug between two of the family, chest to chest: each opens their arms, steps in, and folds them round the other's back. Two of a height
// put the right arm over and the left one under, so all four arms have a way; a grown-up bends down to a child and holds them by the
// shoulders, and the child holds on round the middle. A hand pats, they rock a little, and they let go.
export const hugLasts = 3.9;

// How far the front of each stands out from their back's own line (metres).
const front: Readonly<Record<HeroId, number>> = {
  ali: 0.155,
  heerah: 0.17,
  kai: 0.12,
  zora: 0.105,
};
// How far apart two of them stand, the middle of one from the middle of the other, held close.
// A grown-up who bends to a child leans in from further off, or their knees go through the child's.
const stoop = (one: HeroId, other: HeroId): number =>
  Math.max(0, Math.abs(people[one].height - people[other].height) - 0.1);
export const hugApart = (one: HeroId, other: HeroId): number =>
  front[one] + front[other] + 0.02 + stoop(one, other) * 0.3;

// How closed the arms are (0 open, 1 round each other), `since` seconds after it began.
export const closeness = (since: number): number =>
  smooth(0.4, 1.05, since) *
  (1 - smooth(hugLasts - 0.75, hugLasts - 0.1, since));

const up = new Vector3(0, 1, 0);

export function hugging(
  one: Character,
  other: Character,
  since: number,
  first: boolean,
): Quiet {
  const close = closeness(since);
  const opens =
    smooth(0, 0.35, since) * (1 - smooth(hugLasts - 0.5, hugLasts, since));
  const taller = one.height - other.height;
  const down = Math.max(0, taller - 0.1) * close;
  const rock = Math.sin(since * 1.9) * close * (first ? 1 : -1);
  return {
    after(me) {
      if (close <= 0) return;
      const chest = other.joint("chest");
      const mine = me.joint("chest");
      // From me to them, along the ground.
      const way = chest.clone().sub(mine).setY(0).normalize();
      const left = new Vector3().crossVectors(up, way);
      const tall = other.height;
      for (const side of ["R", "L"] as const) {
        const s = side === "L" ? 1 : -1;
        // Over their shoulder, or under their arm.
        const over = Math.abs(taller) < 0.25 ? side === "R" : taller > 0;
        const pat =
          side === "R" && since > 1.3 && since < hugLasts - 1
            ? Math.max(0, Math.sin((since - 1.3) * 9.5)) ** 3 * 0.03
            : 0;
        const spot = (
          over || Math.abs(taller) < 0.25
            ? chest
            : chest.clone().lerp(other.joint("pelvis"), 0.62)
        )
          .clone()
          .addScaledVector(up, tall * (over ? 0.062 : 0.005))
          .addScaledVector(way, tall * 0.062 + 0.025 + pat)
          .addScaledVector(left, s * tall * (over ? 0.028 : 0.045));
        const from = me.hand(side);
        me.grasp(side, {
          at: from.lerp(spot, close),
          held: new Vector3(0, -me.palm * 0.5 * close, 0.012 * close),
          palm: way.clone().negate(),
          pole: left
            .clone()
            .multiplyScalar(s)
            .addScaledVector(up, over ? 0.15 : -0.75),
        });
      }
    },
    pose: {
      ...both({
        ...hand(0.28 + 0.12 * close, 0.2),
        "arm.front": 0.95 * opens,
        "arm.side": 0.75 * opens,
        "arm.twist": -0.2 * opens,
        elbow: 0.55 * opens,
        "fore.twist": -0.2,
        clavicle: 0.12 * close,
      }),
      "head.nod": taller > 0.25 ? 0.25 * close : -0.1 * close,
      "head.tilt": 0.24 * close,
      "head.turn": (taller < -0.25 ? 0.75 : 0.3) * close,
      "hips.drop": -Math.min(0.1, down * 0.2),
      "hips.sway": rock * 0.018,
      "spine.bend": Math.min(1, 0.1 * close + down * 1.6),
      "spine.side": rock * 0.05,
    },
  };
}
