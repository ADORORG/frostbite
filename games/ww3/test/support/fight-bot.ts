import {
  grabReach,
  groundReach,
  ironCentre,
  noStick,
  strikeReach,
} from "../../src/rules/constants.ts";
import {
  doorAt,
  fenceCrossed,
  ladderAt,
  nearMiddle,
  posts,
} from "../../src/rules/arena.ts";
import { nearPost } from "../../src/rules/match/attack.ts";
import { moved, toward, within } from "../../src/rules/geometry.ts";
import { fenceLive } from "../../src/rules/match/fences.ts";
import { itemTarget, selfUse } from "../../src/rules/match/items.ts";
import { mode, stip, type MatchState } from "../../src/rules/match/types.ts";
import { waypoint } from "../../src/rules/route.ts";

// A simple wrestler for tests: walks at the nearest rival (round the rings, waiting out live fences), goes for a power-up lying near
// when it holds none, uses what it holds when it can, grapples and strikes by turns, pins whoever is down, fires the finisher when it is
// full, and mashes when pinned or caught. `weak` only ever walks and jabs.

export type Move =
  { readonly stick: number } | { readonly button: number } | null;

// `flyer` heads for the nearest post when a rival is down and dives off it.
export function fightMove(
  match: MatchState,
  turn: number,
  weak: boolean,
  flyer = false,
): Move {
  const you = match.wrestlers[0];
  if (you === undefined) return null;
  if (you.mode === mode.pinned || you.mode === mode.held)
    return weak ? null : turn % 2 === 0 ? { button: 0 } : null;
  if (you.mode !== mode.idle) return null;
  let best = -1;
  let bestDistance = Number.MAX_SAFE_INTEGER;
  match.wrestlers.forEach((other, at) => {
    if (other.team === you.team || other.mode === mode.out) return;
    const distance = (other.x - you.x) ** 2 + (other.z - you.z) ** 2;
    if (distance < bestDistance) {
      best = at;
      bestDistance = distance;
    }
  });
  const target = match.wrestlers[best];
  if (target === undefined)
    return you.stick === noStick ? null : { stick: noStick };
  // With every rival down in a ladder or cage match: off to the ladder or the door, and up it.
  const exit =
    match.stip === stip.ladder
      ? ladderAt
      : match.stip === stip.cage
        ? doorAt
        : null;
  const clear = match.wrestlers.every(
    (other) =>
      other.team === you.team ||
      other.mode === mode.down ||
      other.mode === mode.out,
  );
  if (!weak && exit !== null && clear) {
    if (within(you.x, you.z, exit[0], exit[1], 500))
      return you.stick === noStick ? { button: 1 } : { stick: noStick };
    const [ex, ez] = waypoint(you.x, you.z, exit[0], exit[1]);
    const way = toward(ex - you.x, ez - you.z);
    return you.stick === way ? null : { stick: way };
  }
  // A power-up within four metres, when it holds none (and is not weak): that first.
  const loot =
    weak || flyer || you.item >= 0
      ? undefined
      : match.items.find(({ x, z }) => within(you.x, you.z, x, z, 4_000));
  const post =
    flyer && target.mode === mode.down
      ? posts.reduce((best, spot) =>
          (spot[0] - you.x) ** 2 + (spot[1] - you.z) ** 2 <
          (best[0] - you.x) ** 2 + (best[1] - you.z) ** 2
            ? spot
            : best,
        )
      : undefined;
  if (post !== undefined && nearPost(you))
    return you.stick === noStick
      ? turn % 4 === 0
        ? { button: 0 }
        : null
      : { stick: noStick };
  const [gx, gz] =
    post ?? (loot === undefined ? [target.x, target.z] : [loot.x, loot.z]);
  const [wx, wz] = waypoint(you.x, you.z, gx, gz);
  const heading = toward(wx - you.x, wz - you.z);
  const [ax, az] = moved(you.x, you.z, heading, 700);
  const fence = fenceCrossed(you.x, you.z, ax, az);
  const direction = fence >= 0 && fenceLive(match, fence) ? noStick : heading;
  const down = target.mode === mode.down;
  const useful = itemTarget(match, 0, you);
  if (!weak && you.item >= 0 && (useful >= 0 || useful === selfUse))
    return turn % 4 === 0 ? { button: 2 } : null;
  if (loot !== undefined || post !== undefined)
    return you.stick === direction ? null : { stick: direction };
  const reach = down
    ? groundReach - 100
    : weak
      ? strikeReach - 100
      : grabReach - 100;
  if (!within(you.x, you.z, target.x, target.z, reach))
    return you.stick === direction ? null : { stick: direction };
  if (you.stick !== noStick) return { stick: noStick };
  if (turn % 4 !== 0) return null;
  if (weak) return { button: 0 };
  const counts =
    match.stip !== stip.iron ||
    nearMiddle(target.x, target.z, ironCentre - 150);
  if (down) return { button: counts ? 1 : 0 };
  if (you.momentum >= 1_000) return { button: 2 };
  return { button: turn % 8 === 0 ? 1 : 0 };
}
