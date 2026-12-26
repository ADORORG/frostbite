import { Vector3 } from "three";

import { type HeroId, heroIds } from "../rules/constants.ts";
import type { Character } from "./body/character.ts";

// Where each of the family looks. Two who are together look each other in the eye; what is being made or read has everyone's; on their way
// somewhere they look ahead, as people do; and otherwise they look back at whoever is watching.
export interface Watched {
  readonly camera: Vector3;
  // What the moment is about, if there is one: a place, which may be where one of them stands.
  readonly lookAt: Vector3 | null;
}

// How near a place somebody stands who is what is looked at there (metres).
const there = 0.6;
// Faster than this they are on their way (metres a second).
const onTheWay = 0.4;

const flat = (one: Vector3, other: Vector3): number =>
  Math.hypot(one.x - other.x, one.z - other.z);

export const eyesOf = (one: Pick<Character, "height" | "joint">): Vector3 =>
  one.joint("head").add(new Vector3(0, one.height * 0.05, 0));

export function gazeOf(
  hero: HeroId,
  { camera, lookAt }: Watched,
  lead: HeroId | null,
  characters: Readonly<Record<HeroId, Pick<Character, "height" | "joint">>>,
  speed: number,
): Vector3 | null {
  if (speed > onTheWay) return null;
  if (lookAt === null) return camera;
  const near = heroIds.find(
    (one) => flat(characters[one].joint("pelvis"), lookAt) < there,
  );
  if (near === undefined) return lookAt;
  // Whoever it is about looks back at the one who came.
  const whom = near === hero ? lead : near;
  return whom === null || whom === hero ? camera : eyesOf(characters[whom]);
}
