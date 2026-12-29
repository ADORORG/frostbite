import { defu } from "../rules/woods/base-map.ts";
import { sceneTicks } from "../rules/woods/scenes.ts";
import type { Base, WoodsState } from "../rules/woods/types.ts";
import { packedShare } from "../screen/rocket.ts";
import { flightOf, rocketFoot, sunAt, type Point } from "./launch.ts";
import { ease } from "./parts.ts";
import { getawayAt } from "../screen/finale-end.ts";
import {
  between,
  defuSpot,
  giantSpot,
  rocketSpot,
  smooth,
} from "../screen/finale.ts";

// Where the camera of the three-dimensional woods is, and what it looks at. While Glitchy walks it follows from above and behind (farther
// back in the hall of the lair, to see DeFu's weapons coming). In the scenes it moves on a path of its own: up from Glitchy's eyes over
// the trees as Glitchy leaves the maze, across the hall to DeFu and back, through the finale, and after the rocket as it leaves.
export interface Shot {
  readonly from: Point;
  readonly look: Point;
  // A scene's camera goes exactly where it is told; while playing, it glides.
  readonly glide: boolean;
}

const mix = (one: Point, other: Point, share: number): Point => [
  one[0] + (other[0] - one[0]) * share,
  one[1] + (other[1] - one[1]) * share,
  one[2] + (other[2] - one[2]) * share,
];
const plus = (point: Point, x: number, y: number, z: number): Point => [
  point[0] + x,
  point[1] + y,
  point[2] + z,
];

const defuHead: Point = [defu.x + 0.5, 1.6, defu.y + 0.5];

// Looking down steeply, so a tree in front hides little; the point looked at stays far enough inside the map that little past its edge
// shows.
const inside = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));

// Soaring, the camera pulls up and back to show the woods around.
const pull = [1, 1.12, 1.45] as const;

function following(base: Base, glitchy: Point): Shot {
  const inLair = base.lairStart >= 0;
  const away = pull[base.altitude];
  const look: Point = [
    inside(glitchy[0], 5.5, 22.5),
    glitchy[1] + 0.4,
    inside(glitchy[2] - (inLair ? 1 : 0.6), 4.5, 24.5),
  ];
  return {
    from: plus(
      look,
      0,
      (inLair ? 12.5 : 10.5) * away,
      (inLair ? 7.2 : 6) * away,
    ),
    glide: true,
    look,
  };
}

// The finale, from one shot to the next: close on the rocket as its glass cracks and its eggs pour out, up over the hall as they hatch
// and run, round to the giant dragon growing, wide on its fire, up to DeFu on her platform, after her into the sky, and back down to
// the giant at the end. Each shot is what the camera looks at and where it is from there.
function finaleShot(share: number): Shot {
  const rocketMiddle: Point = [rocketSpot.x, 1.4, rocketSpot.y];
  const hall: Point = [rocketSpot.x + 1, 0.4, rocketSpot.y + 0.8];
  const giantHead: Point = [giantSpot.x, 2.6, giantSpot.y];
  const fight: Point = [
    (giantSpot.x + rocketSpot.x) / 2,
    1.6,
    (giantSpot.y + rocketSpot.y) / 2,
  ];
  const platform: Point = [defuSpot.x + 0.6, 1.6, defuSpot.y];
  const { tiger } = getawayAt(share);
  const flying: Point =
    tiger === null
      ? [defuSpot.x - 3, 11, defuSpot.y - 12]
      : [tiger.x, Math.min(5, tiger.lift + 1.4), tiger.y];
  const shots: readonly (readonly [number, Point, Point])[] = [
    [0, rocketMiddle, [3.2, 2.2, 4.6]],
    [0.1, rocketMiddle, [3.5, 3.5, 6]],
    [0.22, hall, [0.5, 9.5, 9.5]],
    [0.47, hall, [-0.5, 8.5, 9]],
    [0.56, giantHead, [1, 2.5, 8]],
    [0.64, giantHead, [1.5, 4, 11]],
    [0.68, fight, [0.5, 5, 10.5]],
    [0.76, fight, [0, 6, 11]],
    [0.81, platform, [1.5, 3, 7]],
    [0.88, platform, [1, 3, 7]],
    [0.92, flying, [2, 0.5, 9]],
    [0.98, giantHead, [1.5, 4, 11]],
    [1, giantHead, [1.5, 4, 11]],
  ];
  const next = shots.findIndex(([at]) => at > share);
  const to = next < 0 ? shots.length - 1 : next;
  const [fromAt, fromLook, fromAway] = shots[Math.max(0, to - 1)] ?? [
    0,
    hall,
    [0, 9, 9],
  ];
  const [toAt, toLook, toAway] = shots[to] ?? [1, fromLook, fromAway];
  const way = smooth(between(share, fromAt, Math.max(toAt, fromAt + 0.001)));
  const look = mix(fromLook, toLook, way);
  return {
    from: plus(look, ...mix(fromAway, toAway, way)),
    glide: false,
    look,
  };
}

export function shotOf(state: WoodsState, base: Base, glitchy: Point): Shot {
  const play = following(base, glitchy);
  const { scene } = state;
  if (scene === null) return play;
  const share = Math.min(1, (state.tick - scene.start) / sceneTicks[scene.id]);
  if (scene.id === "rise") {
    const rising = ease(share / 0.8);
    return {
      from: mix(plus(glitchy, 0, 0.55, 0.35), play.from, rising),
      glide: false,
      look: mix(plus(glitchy, 0, 0.5, -6), play.look, rising),
    };
  }
  if (scene.id === "lair") {
    const there = ease(share / 0.45);
    const back = ease((share - 0.7) / 0.3);
    const look = mix(mix(play.look, defuHead, there), play.look, back);
    return {
      from: mix(plus(look, 0, 3.2, 5.2), play.from, back),
      glide: false,
      look,
    };
  }
  if (scene.id === "peace") return finaleShot(share);
  // Leaving: close by in the hall the camera watches the rocket shudder as its last eggs are packed in, then pulls back and up as it
  // lifts off, following it toward the sun, and stays on the sun once it has burnt up there.
  const flight = flightOf(share);
  const back = ease((share - packedShare) / 0.45);
  return {
    from: mix(
      plus(rocketFoot, 3.2, 2, 3.4),
      plus(rocketFoot, 2, 5.5, 9.5),
      back,
    ),
    glide: false,
    look: mix(
      plus(flight.at, 0, 1.45, 0),
      sunAt,
      ease((flight.way - 0.6) / 0.4),
    ),
  };
}
