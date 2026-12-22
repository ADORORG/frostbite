import { walkStep } from "../../src/rules/constants.ts";
import { type Box, headingTo, type Point } from "../../src/rules/geometry.ts";
import { acidPits } from "../../src/rules/acid.ts";
import { slide } from "../../src/rules/move.ts";
import { solids } from "../../src/rules/world.ts";
import type { PlayState } from "../../src/rules/types.ts";
import type { BotHands } from "./bot.ts";

// The bot's way round whatever stands between it and where it is going: when the straight way is barred, it goes along the side of the
// thing for a while, always the same way round, and then tries again.
const corners = new WeakMap<
  BotHands,
  { readonly corner: Point; readonly goal: Point; readonly until: number }
>();
const round = new WeakMap<BotHands, { until: number; way: number }>();

// Whether the straight way from one point to another goes through a box, with `room` left round it.
function through(from: Point, to: Point, box: Box, room: number): boolean {
  let enter = 0;
  let leave = 1;
  for (const [start, end, low, high] of [
    [from.x, to.x, box.x0 - room, box.x1 + room],
    [from.z, to.z, box.z0 - room, box.z1 + room],
  ] as const) {
    const span = end - start;
    if (span === 0) {
      if (start <= low || start >= high) return false;
      continue;
    }
    const [a, b] = [(low - start) / span, (high - start) / span];
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
  }
  return enter < leave;
}
const far = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

// The acid pits, which it goes round as if they were solid.
const pits: readonly Box[] = acidPits.map(({ at, wide }) => ({
  x0: at.x - wide,
  x1: at.x + wide,
  z0: at.z - wide,
  z1: at.z + wide,
}));

// Round the first thing in the way, by whichever of its corners makes the shorter walk.
function around(state: PlayState, to: Point): Point {
  const [box] = [...solids(state), ...(state.lair?.stage === 0 ? pits : [])]
    .filter(
      (solid) =>
        through(state, to, solid, 380) &&
        !(
          to.x > solid.x0 - 700 &&
          to.x < solid.x1 + 700 &&
          to.z > solid.z0 - 700 &&
          to.z < solid.z1 + 700
        ),
    )
    .sort(
      (a, b) =>
        far(state, { x: (a.x0 + a.x1) / 2, z: (a.z0 + a.z1) / 2 }) -
        far(state, { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 }),
    );
  if (box === undefined) return to;
  const room = 760;
  const [corner] = [
    { x: box.x0 - room, z: box.z0 - room },
    { x: box.x1 + room, z: box.z0 - room },
    { x: box.x0 - room, z: box.z1 + room },
    { x: box.x1 + room, z: box.z1 + room },
  ]
    .filter(
      (point) => !through(state, point, box, 380) && far(state, point) > 300,
    )
    .sort((a, b) => far(state, a) + far(a, to) - far(state, b) - far(b, to));
  return corner ?? to;
}

export function walkTo(hands: BotHands, goal: Point): void {
  const state = hands.state();
  // A corner once chosen is kept to until it is reached.
  const kept = corners.get(hands);
  const heading =
    kept !== undefined &&
    state.tick < kept.until &&
    far(kept.goal, goal) < 600 &&
    far(state, kept.corner) > 260
      ? kept.corner
      : state.phase === "lair"
        ? around(state, goal)
        : goal;
  if (heading !== kept?.corner)
    corners.set(hands, {
      corner: heading,
      goal,
      until: heading === goal ? 0 : state.tick + 150,
    });
  const to = heading;
  const now = round.get(hands);
  if (now !== undefined && state.tick < now.until) {
    hands.way(now.way);
    return;
  }
  const straight = headingTo(state, to);
  const blocking = solids(state);
  const moves = (way: number): number => {
    const next = slide(state, way, walkStep, blocking);
    return Math.hypot(next.x - state.x, next.z - state.z);
  };
  if (moves(straight) > walkStep / 3) {
    hands.way(straight);
    return;
  }
  const way =
    [4, 5, 6, -4, -5, -6]
      .map((turn) => (straight + turn + 16) % 16)
      .find((side) => moves(side) > walkStep * 0.8) ?? (straight + 8) % 16;
  round.set(hands, { until: state.tick + 16, way });
  hands.way(way);
}
