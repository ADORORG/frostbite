import { acidPits } from "../../rules/acid.ts";
import { candidates, type Reachable } from "../../rules/act.ts";
import { about } from "../../rules/guards.ts";
import { braziers, pits, traps, vines } from "../../rules/level.ts";
import {
  allCores,
  cores,
  coreSize,
  lamps,
  pumps,
  pumpSize,
  rocket,
  rocketSize,
} from "../../rules/places.ts";
import { mustFly, pitOpen } from "../../rules/pits.ts";
import { lampsLit } from "../../rules/riddles.ts";
import { crackedWalls } from "../../rules/secrets.ts";
import { gateShut, gateSpot, snared } from "../../rules/snare.ts";
import { hoseAhead } from "../../rules/hoses.ts";
import { has } from "../../rules/state.ts";
import type { Lair, PlayState } from "../../rules/types.ts";
import type { NearKey } from "../../script/nearby.ts";
import { type Edges, nearby, point } from "./near.ts";

// What the dragon is near that it could use now: what to reach for with the act key, what to breathe on, what to blast and what to jump.
// Each has a name of its own (`id`), so the dragon knows whether it has spoken of this one before, and `gap`, how far off it still is.
export interface Thing {
  readonly kind: NearKey;
  readonly id: string;
}
interface Found extends Thing {
  readonly gap: number;
}

const gapTo = (state: PlayState, box: Edges): number =>
  Math.hypot(
    Math.max(box.x0 - state.x, 0, state.x - box.x1),
    Math.max(box.z0 - state.z, 0, state.z - box.z1),
  );

// What the act key reaches for is spoken of a step before it is in reach, so that by the time the words are out the key works.
const step = 900;
function reachedFor(thing: Reachable, state: PlayState): Thing {
  const within = state.lair?.stage ?? 0;
  switch (thing.kind) {
    case "egg":
    case "rune":
      return { id: `${thing.kind}${String(thing.index)}`, kind: thing.kind };
    case "answer":
      // The same stone, for another riddle, is another answer.
      return {
        id: `answer${String(thing.index)}.${String(state.lair?.answered ?? 0)}`,
        kind: "answer",
      };
    case "door":
      return within === 0
        ? { id: "door", kind: "door" }
        : { id: `lift${String(within)}`, kind: "lift" };
    case "riddle":
      return {
        id: `riddle${String(within)}.${String(state.lair?.answered ?? 0)}`,
        kind: "riddle",
      };
    case "vines":
      return state.aloft
        ? { id: "down", kind: "down" }
        : { id: "climb", kind: "climb" };
    case "incubator":
    case "nest":
      return { id: thing.kind, kind: thing.kind };
  }
}

function inTheDepths(state: PlayState): readonly Found[] {
  const found: Found[] = [];
  const add = (
    kind: NearKey,
    list: readonly Edges[],
    done: (index: number) => boolean,
    reach = nearby,
  ): void => {
    list.forEach((box, index) => {
      const gap = gapTo(state, box);
      if (gap < reach && !done(index))
        found.push({ gap, id: `${kind}${String(index)}`, kind });
    });
  };
  // Shut in behind the sanctum's gate, that comes before everything; running out from under it there is no time for talk.
  if (gateShut(state)) {
    add("gate", [point(gateSpot)], () => false, 5_000);
    if (found.length > 0) return found;
  } else if (snared(state)) return found;
  add("brazier", braziers.map(point), (k) => has(state.lit, k));
  add("vine", vines, (k) => has(state.burnt, k));
  add("crack", crackedWalls, (k) => has(state.broken, k));
  add(
    "laser",
    traps.map((x) => ({ x0: x, x1: x, z0: -22_000, z1: -18_000 })),
    (k) => has(state.dark, k),
  );
  const open = (fly: boolean) => (k: number) =>
    !pitOpen(state, k) || mustFly(k) !== fly || state.airborne > 0;
  add("gap", pits, open(false), 2_400);
  add("drop", pits, open(true), 2_800);
  return found;
}

function inTheLair(state: PlayState, lair: Lair): readonly Found[] {
  const found: Found[] = [];
  const add = (kind: NearKey, id: string, box: Edges, reach: number): void => {
    const gap = gapTo(state, box);
    if (gap < reach) found.push({ gap, id, kind });
  };
  lair.guards.forEach((guard, index) => {
    if (about(guard) && guard.kind !== "banana")
      add("guard", `guard${String(index)}`, point(guard), 4_800);
  });
  if (lair.stage === 0 && state.airborne === 0)
    acidPits.forEach(({ at, wide }, k) => {
      const gap = Math.hypot(at.x - state.x, at.z - state.z) - wide;
      if (gap < 1_500)
        found.push({
          gap: Math.max(0, gap),
          id: `acid${String(k)}`,
          kind: "acid",
        });
    });
  if (lair.stage === 0 && (lair.lamps & lampsLit) !== lampsLit)
    lamps.forEach((at, k) => {
      if (!has(lair.lamps, k))
        add("lamp", `lamp${String(k)}`, point(at), 3_300);
    });
  if (state.airborne === 0 && hoseAhead(state, 1_600))
    found.push({ gap: 0, id: "hose", kind: "hose" });
  if (lair.stage === 2)
    pumps.forEach((at, k) => {
      if (!has(lair.pumps, k))
        add("pump", `pump${String(k)}`, point(at), nearby + pumpSize);
    });
  if (lair.stage !== 3) return found;
  if (lair.cores === allCores)
    add("rocket", "rocket", point(rocket), nearby + rocketSize);
  cores.forEach((at, k) => {
    if (!has(lair.cores, k))
      add("core", `core${String(k)}`, point(at), nearby + coreSize);
  });
  return found;
}

// The nearest thing it could use now, if any is near.
export function thingNear(state: PlayState): Thing | null {
  if (state.ended || state.falling > 0) return null;
  const others =
    state.phase === "explore" && !state.aloft
      ? inTheDepths(state)
      : state.phase === "lair" && state.lair !== null
        ? inTheLair(state, state.lair)
        : [];
  let best: Thing | null = null;
  let nearest = Number.POSITIVE_INFINITY;
  for (const { gap, id, kind } of others) {
    if (gap >= nearest) continue;
    nearest = gap;
    best = { id, kind };
  }
  // Something to reach for comes before anything a little nearer that is burnt or blasted: it is what the dragon has walked up to.
  let near = Number.POSITIVE_INFINITY;
  for (const { reach, thing, where } of candidates(state)) {
    const gap = gapTo(state, point(where));
    if (gap >= reach + step || gap >= near) continue;
    near = gap;
    best = reachedFor(thing, state);
  }
  return best;
}
