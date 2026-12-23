import { bananaCount } from "../rules/bananas.ts";
import { about } from "../rules/guards.ts";
import { allKeys, mayRise, shipSeen } from "../rules/lair.ts";
import { depthsShards, vaultDue } from "../rules/omen.ts";
import {
  gifts,
  lairGate,
  lifts,
  loftHole,
  sockets,
  trailEnd,
  vaultSpot,
} from "../rules/places.ts";
import { riddlesAsked } from "../rules/riddles.ts";
import { flutePieces } from "../rules/relics.ts";
import { countOf, has } from "../rules/state.ts";
import { stoneCount } from "../rules/stones.ts";
import type { Lair, PlayState } from "../rules/types.ts";
import {
  type PointKey,
  secondSteps as steps,
  secondTitles as titles,
} from "../script/second.ts";
import type { Quest, Step } from "./quest.ts";

// The tracker for the secret garden and the second quest, a place at a time; what is still wanted for the secret, under the first quest,
// once the dragon is well on the way to it; and where the big arrow points in all of them.
const step = (text: string, done = false): Step => ({ done, text });
const counted = (text: string, have: number, of: number): Step => ({
  done: have >= of,
  text: `${text} (${String(Math.min(have, of))}/${String(of)})`,
});

function lairQuest(lair: Lair): Quest {
  switch (lair.stage) {
    case 0: {
      const all = lair.guards.filter((guard) => guard.kind !== "banana");
      return {
        steps: [
          counted(
            steps.guards,
            all.filter((guard) => !about(guard)).length,
            all.length,
          ),
          counted(steps.lamps, countOf(lair.lamps), 3),
          counted(steps.keys, countOf(lair.keys), 3),
          step(steps.door),
        ],
        title: titles.grounds,
      };
    }
    case 1:
      return {
        steps: [
          counted(steps.answer, lair.answered, riddlesAsked),
          step(steps.lift),
        ],
        title: titles.riddles,
      };
    case 2: {
      const all = lair.guards.filter((guard) => guard.kind !== "banana");
      return {
        steps: [
          counted(
            steps.guards,
            all.filter((guard) => !about(guard)).length,
            all.length,
          ),
          counted(steps.pumps, countOf(lair.pumps), 3),
          counted(steps.rocks, countOf(lair.stones?.set ?? 0), stoneCount),
          step(steps.lift),
        ],
        title: titles.loaders,
      };
    }
    case 3:
      return {
        steps: [
          counted(steps.cores, countOf(lair.cores), 3),
          step(steps.crack, lair.spilled),
        ],
        title: titles.top,
      };
  }
}

// The tracker for wherever the dragon is, or null when the first quest's own is the one to show.
export function secondQuest(state: PlayState): Quest | null {
  if (state.phase === "explore" && state.aloft)
    return {
      steps: [
        counted(steps.gifts, countOf(state.gifts), gifts.length),
        step(steps.down),
      ],
      title: titles.garden,
    };
  if (state.phase === "out" && state.bornTick >= 0)
    return {
      steps: shipSeen(state)
        ? [step(steps.play, true), step(steps.follow)]
        : [step(steps.play)],
      title: titles.trail,
    };
  if (state.phase === "chase")
    return {
      steps: [step(steps.drive), step(steps.tank)],
      title: titles.chase,
    };
  return state.phase === "lair" && state.lair !== null
    ? lairQuest(state.lair)
    : null;
}

// What the secret still wants, once two of its three parts are well under way.
const bananasGone = (state: PlayState): number =>
  state.bananas.filter((banana) => banana.gone >= 0).length;
export function secretSteps(state: PlayState): readonly Step[] {
  if (state.phase !== "explore" || state.climbs > 0) return [];
  if (state.vault) return [step(steps.climb)];
  if (vaultDue(state)) return [step(steps.playFlute)];
  const shards = countOf(state.shards & depthsShards);
  const pieces = countOf(state.relics & flutePieces);
  if (state.bananas.length === 0 && (shards < 14 || pieces < 2)) return [];
  return [
    counted("Crystal shards", shards, countOf(depthsShards)),
    counted("Flute pieces", pieces, 4),
    counted("Bananas toasted", bananasGone(state), bananaCount),
  ];
}

// Where the arrow points, and what it says there.
export interface Pointed {
  readonly x: number;
  readonly z: number;
  readonly word: PointKey;
  readonly now: boolean;
}
const nearTo = (
  state: PlayState,
  at: { readonly x: number; readonly z: number },
  far = 2_400,
): boolean => Math.hypot(at.x - state.x, at.z - state.z) < far;

export function pointedAt(state: PlayState): Pointed | null {
  const to = (
    at: { readonly x: number; readonly z: number },
    word: PointKey,
  ): Pointed => ({ now: nearTo(state, at), word, x: at.x, z: at.z });
  if (state.phase === "explore") {
    if (state.aloft)
      return state.gifts === (1 << gifts.length) - 1
        ? to(loftHole, "climb")
        : null;
    return state.vault && state.climbs === 0 ? to(vaultSpot, "climb") : null;
  }
  if (state.phase === "out")
    return shipSeen(state) ? to(trailEnd, "follow") : null;
  const { lair } = state;
  if (state.phase !== "lair" || lair === null) return null;
  if (lair.stage === 0) {
    const key = lair.keyAt.find(
      (where, index) => where !== null && !has(lair.keys, index),
    );
    if (key !== undefined && key !== null) return to(key, "key");
    return lair.keys === allKeys ? to(lairGate, "door") : null;
  }
  const { stones } = lair;
  if (stones !== null && stones.born < 0) {
    // The nearest stone not yet home; and once the dragon is at it, where it goes.
    const [next] = stones.at
      .map((at, k) => ({
        at,
        far: Math.hypot(at.x - state.x, at.z - state.z),
        k,
      }))
      .filter(({ k }) => !has(stones.set, k))
      .sort((a, b) => a.far - b.far);
    if (next === undefined) return null;
    const home = sockets[stones.pattern.indexOf(next.k)];
    return next.far < 1_700 && home !== undefined
      ? to(home, "home")
      : to(next.at, "rock");
  }
  const lift = lifts[lair.stage - 1];
  return lift !== undefined && mayRise(lair) ? to(lift, "lift") : null;
}
