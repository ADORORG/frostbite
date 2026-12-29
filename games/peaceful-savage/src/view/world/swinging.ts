import { Vector3 } from "three";

import { ticksPerSecond } from "../../rules/constants.ts";
import { things } from "../../rules/things.ts";
import type { PlayState } from "../../rules/types.ts";

// Doors that stand out into a room once they are open (the fridge's two, the wardrobe's), and people: nobody has a place where one stands, and
// one that comes up against somebody stops there.
const indexOf = (id: string): number =>
  things.findIndex((thing) => thing.id === id);
const standing = [
  {
    at: [new Vector3(-10.95, 0, 2.12), new Vector3(-10.95, 0, 3.08)],
    index: indexOf("fridge"),
  },
  {
    at: [new Vector3(11.0, 0, 7.55), new Vector3(11.0, 0, 9.25)],
    index: indexOf("wardrobe"),
  },
];
// For a moment after one is opened, where to stand to see what is in it, over the shoulder of whoever opened it: from where, and at what.
const looks: Readonly<Record<string, Peering | undefined>> = {
  fridge: {
    look: new Vector3(-11.45, 1.12, 2.6),
    stand: new Vector3(-9.25, 1.62, 1.75),
  },
  wardrobe: {
    look: new Vector3(11.5, 1.08, 8.4),
    stand: new Vector3(8.85, 1.6, 7.6),
  },
};
export interface Peering {
  readonly look: Vector3;
  readonly stand: Vector3;
}
const looked = 3;
export function peeringOf(state: PlayState): Peering | null {
  const { news, tick } = state;
  if (news?.kind !== "thing" || state.moving >= 0) return null;
  const index = Number(news.detail);
  const since = (tick - news.tick) / ticksPerSecond;
  return state.thingsOn[index] === true && since < looked
    ? (looks[things[index]?.id ?? ""] ?? null)
    : null;
}

export const doorsOf = (state: PlayState): readonly Vector3[] =>
  standing.flatMap(({ at, index }) =>
    state.thingsOn[index] === true ? at : [],
  );

// How far a door `long` metres wide may turn from shut before it meets one of `people`, each given from its hinge: along it as it is shut, and
// out from it. `from` is how far it is turned now: one it has already gone by is no longer in its way.
const girth = 0.2;
export function room(
  long: number,
  people: readonly { readonly along: number; readonly out: number }[],
  from: number,
): number {
  let most = Math.PI;
  for (const { along, out } of people) {
    const far = Math.hypot(along, out);
    if (far > long + girth || out < -0.05) continue;
    const at = Math.atan2(out, along);
    const wide = Math.asin(Math.min(1, girth / Math.max(girth, far)));
    if (from < at) most = Math.min(most, Math.max(0, at - wide));
  }
  return most;
}
