import { Vector3 } from "three";

import { type HeroId, ticksPerSecond } from "../rules/constants.ts";
import { things } from "../rules/things.ts";
import type { PlayState } from "../rules/types.ts";
import { type Acting, moving } from "./acting.ts";
import type { MoveName } from "./body/moves.ts";
import { smooth } from "./body/profile.ts";

// Dressing up, seen only. Whoever leads opens the wardrobe, goes along the rail with a hand, and in a shimmer of gold everyone there is in
// other colours, and pleased with it. Each time it is opened it is the next of what they have; what they came in comes round again.
const wardrobe = things.findIndex(({ id }) => id === "wardrobe");
// How long a hand goes along the rail before anyone is changed, and how long they are pleased with it after.
export const changesAt = 2.6;
const pleased = 3.4;
export const outfits = 3;

const rail = new Vector3(11.3, 1.6, 8.4);
const glad: Readonly<Record<HeroId, MoveName>> = {
  ali: "groove",
  heerah: "swing",
  kai: "danceKai",
  zora: "hop",
};

export interface Dressing {
  // What one of them is doing about it, if anything.
  of(hero: HeroId, leads: boolean): Acting | null;
  // Whether they have turned round to be looked at.
  turned(): boolean;
  // Which of their outfits they are in, once they have been changed.
  readonly worn: number;
  update(state: PlayState, dt: number, may: boolean): boolean;
}

export function createDressing(): Dressing {
  let since = Number.POSITIVE_INFINITY;
  let seen = -1;
  let worn = 0;
  const on = (): boolean => since < changesAt + pleased;
  return {
    of(hero, leads) {
      if (!on()) return null;
      if (since >= changesAt) return moving(glad[hero]);
      return leads ? browsing(since) : null;
    },
    turned: () => on() && since > changesAt - 0.2,
    update(state, dt, may) {
      const { news } = state;
      if (news !== null && news.tick !== seen) {
        seen = news.tick;
        if (
          news.kind === "thing" &&
          Number(news.detail) === wardrobe &&
          state.thingsOn[wardrobe] === true &&
          state.tick - news.tick < ticksPerSecond
        )
          since = 0;
      }
      if (!on()) return false;
      const before = since;
      since = may ? since + dt : Number.POSITIVE_INFINITY;
      if (may && before < changesAt && since >= changesAt)
        worn = (worn + 1) % outfits;
      return on();
    },
    get worn() {
      return worn;
    },
  };
}

// A hand going along what hangs there, one after another.
function browsing(since: number): Acting {
  const much = smooth(0.35, 0.8, since) * (1 - smooth(2.2, 2.6, since));
  const along = Math.sin((since - 0.5) * 2.6) * 0.42;
  return {
    after(one) {
      if (much <= 0) return;
      const to = rail.clone().add(new Vector3(-0.12, 0, along));
      to.y = Math.min(rail.y - 0.12, one.joint("neck").y + 0.12);
      one.reach("R", one.hand("R").lerp(to, much), new Vector3(0, -1, 0.3));
    },
    arms: true,
    expression: "smile",
    pose: {
      "arm.frontR": 1.1,
      elbowR: 0.6,
      indexR: 0.2,
      middleR: 0.3,
      pinkyR: 0.4,
      ringR: 0.35,
      thumbR: 0.2,
      "head.tilt": 0.14 * Math.sin(since * 1.7),
      "head.turn": -0.25 * Math.sin((since - 0.5) * 2.6),
      "spine.bend": 0.06,
    },
  };
}
