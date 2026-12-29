import {
  crossingBraziers,
  eggs,
  incubator,
  portcullis,
  potions,
  rooms as plan,
  shards,
  shrineGate,
} from "../../rules/level.ts";
import { groundAt } from "../../ground.ts";
import { relicSpots } from "../../rules/relics.ts";
import { satchelSpot } from "../../rules/satchel.ts";
import { crackedWalls, scrolls } from "../../rules/secrets.ts";
import { countOf, has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import {
  cryptLit,
  roomAt,
  shrineOpen,
  shrineReady,
} from "../../rules/world.ts";
import type { Line } from "../../script/speech.ts";
import {
  type NudgeKey,
  nudges,
  rooms,
  type SightKey,
  sights,
} from "../../script/talk.ts";
import { close, point } from "./near.ts";

// What the dragon sees for the first time, where it has just come in, and what is still to do when it stands about.
const seen = 5_000;
const lying = (
  state: PlayState,
  spots: readonly { readonly x: number; readonly z: number }[],
  gone: number,
  reach = seen,
): boolean =>
  spots.some((at, k) => !has(gone, k) && close(state, point(at), reach));

const meets: Readonly<Record<SightKey, (state: PlayState) => boolean>> = {
  bars: (state) => !cryptLit(state) && close(state, portcullis, 4_600),
  core: (state) =>
    !shrineOpen(state) &&
    state.phase === "explore" &&
    close(state, shrineGate, seen),
  hoard: (state) => !state.satchel && close(state, point(satchelSpot), 7_000),
  incubator: (state) =>
    state.phase === "out" && close(state, point(incubator), 7_000),
  nest: (state) =>
    shrineOpen(state) && close(state, point(eggs[2] ?? { x: 0, z: 0 }), 4_200),
  potion: (state) => lying(state, potions, state.found, 4_200),
  puddle: (state) =>
    state.airborne === 0 && groundAt(state.x, state.z) === "water",
  relic: (state) => lying(state, relicSpots, state.relics),
  scroll: (state) => lying(state, scrolls, state.scrolls),
  shard: (state) => lying(state, shards, state.shards, 4_200),
};
const order: readonly SightKey[] = [
  "incubator",
  "hoard",
  "nest",
  "core",
  "bars",
  "scroll",
  "relic",
  "shard",
  "potion",
  "puddle",
];

export function sightOf(
  state: PlayState,
  said: ReadonlySet<string>,
): { readonly key: string; readonly line: Line } | null {
  if (state.phase === "explore") {
    const room = roomAt(state);
    const line = room === null ? undefined : rooms[room];
    if (line !== undefined && !said.has(`room:${String(room)}`))
      return { key: `room:${String(room)}`, line };
  }
  for (const key of order)
    if (!said.has(key) && meets[key](state)) return { key, line: sights[key] };
  return null;
}

// What is still to do, for when it has stood about long enough: the nearest thing to finishing first.
export function nudgeOf(
  state: PlayState,
): { key: NudgeKey; line: Line } | null {
  if (state.phase !== "explore") return null;
  const key = ((): NudgeKey => {
    if (shrineOpen(state))
      return state.bananas.some((banana) => banana.gone < 0)
        ? "bananas"
        : "heart";
    if (shrineReady(state)) return "gate";
    if ((state.lit & crossingBraziers) !== crossingBraziers) return "fires";
    if (!has(state.eggs, 0)) return "west";
    if (!has(state.eggs, 1)) return "crypt";
    if (countOf(state.read) < 3) return "stones";
    return "gate";
  })();
  return { key, line: nudges[key] };
}

// Whether something hidden is near enough for dragon vision to be worth it: a cracked wall still standing, or the room behind it.
export const secretNear = (state: PlayState): boolean =>
  state.phase === "explore" &&
  crackedWalls.some(
    (wall, k) =>
      !has(state.broken, k) &&
      close(state, wall, 7_500) &&
      !close(state, wall, 3_300),
  );
export const inGallery = (state: PlayState): boolean =>
  state.x > plan.gallery.x0 &&
  state.x < plan.gallery.x1 &&
  state.z > plan.gallery.z0 &&
  state.z < plan.gallery.z1;
