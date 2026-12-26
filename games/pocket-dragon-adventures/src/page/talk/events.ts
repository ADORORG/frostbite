import { depthsHeld } from "../../hunting.ts";
import { bananaCount, bananasBlasted } from "../../rules/bananas.ts";
import { full, novaCost } from "../../rules/constants.ts";
import { crossingBraziers } from "../../rules/level.ts";
import {
  inscriptionMoment,
  type Moment,
  momentOf,
  readMoment,
  scrollMoment,
} from "../../rules/moments.ts";
import { pitAt } from "../../rules/pits.ts";
import { mustFly } from "../../rules/pits.ts";
import { plasmaLeft } from "../../rules/plasma.ts";
import { relicNames } from "../../rules/relics.ts";
import { gateShut, snared } from "../../rules/snare.ts";
import { portcullis } from "../../rules/level.ts";
import { countOf, has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Line } from "../../script/speech.ts";
import {
  events,
  fires,
  lowLife,
  meanings,
  ouches,
  relics,
} from "../../script/talk.ts";

// What the dragon has to say about what has just happened, from the run's state a moment ago and now. What comes to pass inside one of the
// Depths' moments is spoken of as the moment ends.
export interface Happening {
  readonly key: string;
  readonly line: Line;
  // Whether it may break in on whatever is being said.
  readonly breaksIn?: boolean;
  // Whether it is only small talk, which may itself be broken in on by what to press.
  readonly light?: boolean;
}

const rose = (before: number, after: number): boolean =>
  countOf(after) > countOf(before);

function afterMoment(ended: Moment, state: PlayState): Happening | null {
  const at = state.moment;
  switch (ended) {
    case "fires":
      return { key: "firesLit", line: events.firesLit };
    case "gate":
      return { key: "barsUp", line: events.barsUp };
    case "ring":
      return snared(state) || state.snareAt >= state.world
        ? { breaksIn: true, key: "snare", line: events.snare }
        : { key: "coreFirst", line: events.coreFirst };
    case "seal":
      return { breaksIn: true, key: "coreWoke", line: events.coreWoke };
    case "power":
      return {
        key: `grown${String(state.grew)}`,
        light: true,
        line:
          [events.grownWings, events.grownSpeed, events.grownSight][
            state.grew
          ] ?? events.grownWings,
      };
    case "call":
      return { key: `helper${String(state.calls)}`, line: events.helper };
    case "inscription":
      return { key: "fluteWhole", line: events.fluteWhole };
    case "read":
    case "scroll": {
      const index =
        at >= scrollMoment ? at - scrollMoment + 3 : at - readMoment;
      const line = at === inscriptionMoment ? undefined : meanings[index];
      return line === undefined ? null : { key: `read${String(index)}`, line };
    }
    default:
      return null;
  }
}

// How low its life must be before it says so, and before it cries out.
const sore = Math.trunc(full * 0.55);
const hurting = Math.trunc(full * 0.32);

export function happened(
  before: PlayState,
  after: PlayState,
): Happening | null {
  if (after.phase === "hatching" || after.ended) return null;
  const now = momentOf(after);
  if (now !== "none") return null;
  const ended = momentOf(before);
  if (ended !== "none") {
    const said = afterMoment(ended, before);
    if (said !== null) return said;
  }
  const fell = (level: number): boolean =>
    before.health >= level && after.health < level;
  if (fell(hurting))
    return {
      breaksIn: true,
      key: `low${String(after.lastHurt)}`,
      line: after.potions > 0 ? lowLife.drink : lowLife.none,
    };
  if (after.falls > before.falls && after.falls <= 3)
    return {
      breaksIn: true,
      key: `fell${String(after.falls)}`,
      line: mustFly(pitAt(after, after.x, after.z))
        ? events.fellFly
        : events.fellHop,
    };
  if (after.phase !== "explore") return null;
  if (gateShut(after) && !gateShut(before) && after.x > portcullis.x1)
    return { breaksIn: true, key: "shutIn", line: events.shutIn };
  if (after.gateBlown && !before.gateBlown)
    return { key: "smashed", line: events.smashed };
  if (after.unsnared && !before.unsnared)
    return { key: "snareOut", line: events.snareOut };
  if (fell(sore) && after.potions > 0)
    return { key: "sore", line: lowLife.soon };
  if (after.satchel && !before.satchel)
    return { breaksIn: true, key: "hoard", line: events.hoard };
  for (const [index, name] of relicNames.entries())
    if (has(after.relics, index) && !has(before.relics, index))
      return { key: `relic${String(index)}`, line: relics[name] };
  if (rose(before.broken, after.broken))
    return { key: `wall${String(after.broken)}`, line: events.brokeWall };
  const lit = after.lit & crossingBraziers;
  if (rose(before.lit & crossingBraziers, lit)) {
    const line = fires[countOf(lit) - 1];
    if (line !== undefined) return { key: `lit${String(lit)}`, line };
  }
  if (rose(before.burnt, after.burnt))
    return { key: "vines", line: events.vines };
  if (rose(before.dark, after.dark))
    return { key: "trapDark", line: events.trapDark };
  if (
    bananasBlasted(after) === bananaCount &&
    bananasBlasted(before) < bananaCount
  )
    return { key: "bananas", line: events.bananas };
  if (rose(before.shards, after.shards)) {
    const have = countOf(after.shards);
    if (have === 12) return { key: "shardsHalf", line: events.shardsHalf };
    if (have === 24) return { key: "shardsAll", line: events.shardsAll };
    if (after.phase === "explore") {
      const held = depthsHeld(after);
      if (held === 18) return { key: "shardsFew", line: events.shardsFew };
      if (held === 22) return { key: "shardsHere", line: events.shardsHere };
    }
  }
  if (after.drunk > before.drunk)
    return { key: `drink${String(after.drunk)}`, line: events.drink };
  if (rose(before.found, after.found))
    return { key: `potion${String(after.found)}`, line: events.potion };
  if (after.novas > before.novas && after.novas === 1)
    return { key: "nova", line: events.nova };
  if (plasmaLeft(after) >= novaCost && plasmaLeft(before) < novaCost)
    return { key: "novaReady", line: events.novaReady };
  if (after.visions > before.visions)
    return { key: "vision", line: events.vision };
  if (after.combos > before.combos) return { key: "combo", line: events.combo };
  if (after.lastHurt !== before.lastHurt && after.lastHurt >= 0) {
    // One cry every so often, and not the same one twice running.
    const spell = Math.trunc(after.lastHurt / 240);
    const line = ouches[spell % ouches.length];
    if (line !== undefined) return { key: `ouch${String(spell)}`, line };
  }
  return null;
}
