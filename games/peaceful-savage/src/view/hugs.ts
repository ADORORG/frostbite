import { Vector3 } from "three";

import type { EffectName } from "../audio.ts";
import { type HeroId, ticksPerSecond } from "../rules/constants.ts";
import { creationOf } from "../rules/create.ts";
import { blocked } from "../rules/geometry.ts";
import { walls } from "../rules/layout.ts";
import type { PlayState } from "../rules/types.ts";
import type { Acting } from "./acting.ts";
import type { Character } from "./body/character.ts";
import { closeness, hugApart, hugging, hugLasts } from "./body/hug.ts";

// Hugs, seen only: the lead and the one they have just found hold each other, and so do they when something has been made together; and the
// player can ask for one whenever somebody is there and nothing else is in reach, each of the found in turn. Walking away lets go.
export interface Hug {
  // From the lead to the one they hold.
  readonly way: Vector3;
  readonly hero: HeroId;
  readonly since: number;
}

export interface Hugs {
  // What has just been heard.
  sounds(): readonly EffectName[];
  update(frame: {
    // The seconds since the player asked for one, or null.
    readonly asked: number | null;
    readonly at: Vector3;
    readonly dt: number;
    readonly lead: HeroId;
    // Whether there is nothing else they are about.
    readonly may: boolean;
    readonly state: PlayState;
    // Where each of the family is.
    readonly where: (hero: HeroId) => Vector3;
  }): Hug | null;
}

const clear = (at: Vector3): boolean =>
  !blocked({ x: Math.round(at.x * 1000), z: Math.round(at.z * 1000) }, walls);

export function createHugs(): Hugs {
  let now: { hero: HeroId; since: number; way: Vector3 } | null = null;
  let seen = -1;
  let turn = 0;
  let last = Number.POSITIVE_INFINITY;
  let heard: EffectName[] = [];

  // Toward where they are already, if there is room there; or else round to the nearest side that has it.
  function toward(from: Vector3, to: Vector3, far: number): Vector3 {
    const first = Math.atan2(to.x - from.x, to.z - from.z);
    for (let k = 0; k < 16; k += 1) {
      const angle = first + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * 0.4;
      const way = new Vector3(Math.sin(angle), 0, Math.cos(angle));
      if (clear(from.clone().addScaledVector(way, far))) return way;
    }
    return new Vector3(Math.sin(first), 0, Math.cos(first));
  }

  return {
    sounds() {
      const out = heard;
      heard = [];
      return out;
    },
    update({ asked, at, dt, lead, may, state, where }) {
      const { news, party } = state;
      const begin = (hero: HeroId | undefined): void => {
        if (hero === undefined || hero === lead || !party.includes(hero))
          return;
        now = {
          hero,
          since: 0,
          way: toward(at, where(hero), hugApart(lead, hero)),
        };
      };
      if (news !== null && news.tick !== seen) {
        seen = news.tick;
        if (state.tick - news.tick < ticksPerSecond) {
          if (news.kind === "found") begin(party.at(-1));
          else if (news.kind === "made") begin(creationOf(news.detail)?.hero);
        }
      }
      if (asked !== null && asked < last && may && now === null) {
        begin(party[turn % Math.max(1, party.length)]);
        turn += 1;
      }
      last = asked ?? Number.POSITIVE_INFINITY;
      if (now === null) return null;
      const before = now.since;
      now.since += dt;
      if (before < 0.5 && now.since >= 0.5) heard.push("hug");
      // Off somewhere: they let go at once.
      if (state.moving >= 0 && now.since > 0.4)
        now.since = Math.max(now.since, hugLasts - 0.45);
      if (!may && state.moving < 0) now = null;
      else if (now.since >= hugLasts) now = null;
      return now;
    },
  };
}

// One of the two, in the hug.
export const inHug = (
  one: Character,
  other: Character,
  { since }: Hug,
  first: boolean,
): Acting => ({
  arms: true,
  expression: "smile",
  shut: closeness(since) > 0.85 && since > 1.2,
  ...hugging(one, other, since, first),
});
