import { Vector3 } from "three";

import { roster } from "../roster/index.ts";
import { footingAt, heightAt, seaLevel } from "../world/land.ts";
import { sightTo } from "../world/solids.ts";
import { statureOf } from "./body/stature.ts";
import type { Shot } from "./camera.ts";
import type { Stroll } from "./scene3.ts";

// The camera out on the island: close behind the player's shoulders at their own height, looking past them the way they look, wherever
// they have turned it. It comes nearer when a wall is behind it, so it is never in one, and never goes under the ground or the sea.

const metres = 1.75;
// How tall a wrestler stands (metres).
export function tallOf(fighter: number): number {
  const one = roster[fighter];
  if (one === undefined) return metres;
  return (
    statureOf(one.look, one.fighter.weight, one.fighter.index).scale * metres
  );
}

// What the player stands on: the ground, afloat where it is deep, or on the board, which rides over the water.
export const standsAt = (walker: Stroll, tall: number): number =>
  walker.board === true
    ? Math.max(footingAt(walker.x, walker.z, tall), seaLevel)
    : footingAt(walker.x, walker.z, tall);

export function chase(walker: Stroll, tall: number): Shot {
  const floor = standsAt(walker, tall);
  const { look } = walker;
  const tilt = walker.tilt ?? 0.2;
  const head = floor + tall * 0.86 + 0.22;
  const away = (walker.board === true ? 4.3 : 2.5) + tall * 1.15;
  const flat = Math.cos(tilt) * away;
  const rise = Math.sin(tilt) * away;
  const share = sightTo(
    walker.x,
    head,
    walker.z,
    -Math.cos(look),
    rise,
    -Math.sin(look),
    flat,
    0.35,
  );
  const back = Math.max(0.9, flat * share);
  // Pressed close, it lifts to look over their head.
  const lift = rise * share + Math.max(0, 1.9 - back) * 0.45;
  const x = walker.x - Math.cos(look) * back;
  const z = walker.z - Math.sin(look) * back;
  // Looking a little to the side of them, so they never stand in the way of what is ahead.
  const aside = 0.35;
  const under = heightAt(
    x - Math.sin(look) * aside,
    z + Math.cos(look) * aside,
  );
  const y = Math.max(head + lift, under + 0.45, seaLevel + 0.35);
  const ahead = 4;
  return {
    fov: walker.board === true ? 62 : 56,
    from: new Vector3(
      x - Math.sin(look) * aside,
      y,
      z + Math.cos(look) * aside,
    ),
    kind: "fly",
    look: new Vector3(
      walker.x + Math.cos(look) * ahead - Math.sin(look) * aside,
      head - Math.sin(tilt) * ahead + 0.1,
      walker.z + Math.sin(look) * ahead + Math.cos(look) * aside,
    ),
    rate: 9,
  };
}
