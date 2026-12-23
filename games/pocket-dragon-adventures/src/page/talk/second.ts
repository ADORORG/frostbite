import { onward } from "../../onward.ts";
import { shipAfter, ticksPerSecond } from "../../rules/constants.ts";
import { beamPhase, waveReach } from "../../rules/defu.ts";
import { about } from "../../rules/guards.ts";
import { bananaCount, bananasBlasted } from "../../rules/bananas.ts";
import { allKeys, mayRise, shipSeen } from "../../rules/lair.ts";
import { vaultDue } from "../../rules/omen.ts";
import { momentOf } from "../../rules/moments.ts";
import { allPumps, gifts } from "../../rules/places.ts";
import { type Item, zoneAt } from "../../rules/road.ts";
import { fluteWhole } from "../../rules/relics.ts";
import { countOf } from "../../rules/state.ts";
import type { Chase, Lair, PlayState } from "../../rules/types.ts";
import type { Line } from "../../script/speech.ts";
import {
  omenLines,
  sceneLines,
  secondLines as lines,
} from "../../script/second.ts";
import { omenBeats } from "../../view/beast/wondering.ts";
import type { Happening } from "./events.ts";

// What is said in the secret garden and the second quest: the lines of each scene, a few seconds apart, and the dragon's answers to what
// happens on the savanna, on the road and on each floor of the Lair. Each is said once in a run.
const seconds = (state: PlayState): number =>
  (state.tick - state.momentAt) / ticksPerSecond;
const isScene = (name: string): name is keyof typeof sceneLines =>
  name in sceneLines;

// As the last shard wakes the ceiling: what is said, and when; the last of it by what the secret still wants.
const omenSays = (state: PlayState): readonly (readonly [number, Line])[] => [
  [0.75, omenLines.looks],
  [3.2, omenLines.sees],
  [
    omenBeats.back + 0.15,
    vaultDue(state)
      ? lines.secret
      : fluteWhole(state)
        ? omenLines.bananas
        : bananasBlasted(state) === bananaCount
          ? omenLines.flute
          : omenLines.both,
  ],
];

// The line a scene has come to, if it has just come to one.
export function sceneLine(
  before: PlayState,
  after: PlayState,
): (Happening & { readonly breaksIn: true }) | null {
  const moment = momentOf(after);
  if (moment !== "omen" && !isScene(moment)) return null;
  const now = seconds(after);
  const was =
    before.moment === after.moment && before.momentAt === after.momentAt
      ? seconds(before)
      : -1;
  const list: readonly (readonly [number, Line])[] =
    moment === "omen" ? omenSays(after) : sceneLines[moment];
  const due = list.find(([at]) => at > was && at <= now);
  return due === undefined
    ? null
    : {
        breaksIn: true,
        // (Said here, the secret is not told again straight after.)
        key:
          due[1] === lines.secret
            ? "secret"
            : `${moment}${String(due[0])}.${String(after.momentAt)}`,
        line: due[1],
      };
}

const heard = (key: string, line: Line, breaksIn = false): Happening => ({
  breaksIn,
  key,
  line,
});

function onRoad(before: Chase, now: Chase): Happening | null {
  const ahead = (kind: Item, far: number): boolean =>
    now.course.items.some(
      (item, k) =>
        item.kind === kind &&
        now.gone[k] === 0 &&
        item.s > now.s &&
        item.s < now.s + far,
    );
  if (now.fuel === 0 && before.fuel > 0)
    return heard("dry", lines.chaseDry, true);
  if (now.fuel < 26_000 && before.fuel >= 26_000)
    return heard("fuel", lines.chaseFuel, true);
  if (zoneAt(now.s) === 1 && zoneAt(before.s) === 0)
    return heard("weather", lines.corners);
  if (ahead("snare", 38_000)) return heard("snares", lines.chaseSnare);
  if (ahead("peeler", 38_000)) return heard("peelers", lines.chasePeeler);
  if (ahead("ice", 30_000)) return heard("ice", lines.chaseIce);
  if (ahead("box", 14_000)) return heard("box", lines.boxed);
  return null;
}

const left = (lair: Lair): number =>
  lair.guards.filter((guard) => about(guard) && guard.kind !== "banana").length;

function outside(before: Lair, now: Lair): Happening | null {
  if (left(now) < left(before) && left(now) > 0)
    return heard("guard", lines.guardFirst);
  if (left(now) === 0 && left(before) > 0)
    return heard("guards", lines.guardsDone);
  if (before.lamps !== 0 && now.lamps === 0)
    return heard("lamp", lines.lampWrong);
  if (now.keys === allKeys && before.keys !== allKeys)
    return heard("keys", lines.keysAll, true);
  if (countOf(now.keys) > countOf(before.keys))
    return heard("key", lines.keyFirst);
  return null;
}

function inside(before: Lair, now: Lair, state: PlayState): Happening | null {
  if (mayRise(now) && !mayRise(before))
    return heard(`lift${String(now.stage)}`, lines.liftReady, true);
  if (now.stage === 1) {
    if (now.answered > before.answered)
      return heard("answered", lines.answered);
    if (now.guards.length > before.guards.length)
      return heard("wrong", lines.wrong, true);
    return null;
  }
  if (now.stage === 2 && now.stones !== null) {
    const home = countOf(now.stones.set);
    if (home === countOf(before.stones?.set ?? 0)) return null;
    return home === 1
      ? heard("rock1", lines.rockFirst)
      : heard("rock2", lines.rockSecond);
  }
  if (now.stage === 2)
    return now.pumps !== before.pumps && now.pumps !== allPumps
      ? heard("pump", lines.pumpFirst)
      : null;
  const broken = countOf(now.cores);
  if (broken > countOf(before.cores))
    return broken === 3
      ? heard("core3", lines.coreThree, true)
      : heard(
          `core${String(broken)}`,
          broken === 1 ? lines.coreOne : lines.coreTwo,
        );
  const gone = (state.world - now.at) / Math.max(1, now.launchAt - now.at);
  if (gone > 0.76) return heard("roof", lines.roof, true);
  if (beamPhase(now, state.world) === "aiming")
    return heard("laser", lines.laser);
  if (waveReach(now, state.world) === 0) return heard("stamp", lines.stamp);
  return null;
}

// What there is to say about what has just happened, there and then.
export function secondly(
  before: PlayState,
  after: PlayState,
): Happening | null {
  if (after.ended || momentOf(after) !== "none") return null;
  if (after.phase === "explore") {
    if (vaultDue(after)) return heard("secret", lines.secret, true);
    if (!after.aloft)
      return onward(after) === null ? null : heard("onward", lines.onward);
    return after.gifts === (1 << gifts.length) - 1
      ? heard("gardenDone", lines.gardenDone)
      : heard("garden", lines.garden);
  }
  if (after.phase === "out" && after.bornTick >= 0) {
    const since = after.tick - after.bornTick;
    if (since > shipAfter + 40 && !shipSeen(after))
      return heard("ship", lines.ship, true);
    return shipSeen(after)
      ? heard("shipGone", lines.shipGone, true)
      : heard("born", lines.born);
  }
  if (after.phase === "chase")
    return after.chase === null || before.chase === null
      ? null
      : onRoad(before.chase, after.chase);
  if (after.phase !== "lair" || after.lair === null || before.lair === null)
    return null;
  if (after.lair.tumbles > before.lair.tumbles)
    return heard(`woken${String(after.lair.tumbles)}`, lines.woken, true);
  if (after.lair.stage !== before.lair.stage) return null;
  return after.lair.stage === 0
    ? outside(before.lair, after.lair)
    : inside(before.lair, after.lair, after);
}

// Standing about, what is still to do; and by a thing, what to press.
export function secondNudge(state: PlayState): Happening | null {
  if (state.phase === "explore") {
    if (vaultDue(state)) return heard("nudge:secret", lines.secretAgain);
    if (state.vault && !state.aloft && state.climbs === 0)
      return heard("nudge:vines", lines.vines);
    return null;
  }
  if (state.phase === "out" && shipSeen(state))
    return heard("nudge:ship", lines.shipGone);
  const { lair } = state;
  if (state.phase !== "lair" || lair === null) return null;
  if (lair.stage === 0)
    return lair.keys === allKeys
      ? heard("nudge:keys", lines.keysAll)
      : left(lair) === 0
        ? heard("nudge:stone", lines.stoneHint)
        : null;
  if (mayRise(lair)) return heard("nudge:lift", lines.liftReady);
  if (lair.stage === 1) return heard("nudge:riddle", lines.riddleHint);
  if (lair.stage === 2)
    return lair.stones === null
      ? heard("nudge:pumps", lines.pumpsHint)
      : heard("nudge:rocks", lines.rocksHint);
  return null;
}
