import { hatchNeed } from "../../rules/constants.ts";
import { mayRise } from "../../rules/lair.ts";
import { coreHeat, countOf } from "../../rules/state.ts";
import type { Lair } from "../../rules/types.ts";
import type { LairDraw } from "./lair.ts";
import { launchSmoke } from "./launch-smoke.ts";
import { ridden, storey } from "./lift.ts";
import type { Rocket } from "./rocket.ts";
import { middleOf, type Silo } from "./silo.ts";
import type { TopFloor } from "./top-floor.ts";

// The tower and the rocket in it, whichever floor the dragon is on: how full the rocket is, what is left of its shield, whether the roof has
// begun to open, and how high it has gone.
const ease = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
// How near the rocket is to going, on the top floor (0 to 1).
export const fullOf = (lair: Lair, world: number): number =>
  Math.max(
    0,
    Math.min(1, (world - lair.at) / Math.max(1, lair.launchAt - lair.at)),
  );

export function tower(
  now: {
    readonly rocket: Rocket;
    readonly silo: Silo;
    readonly top: TopFloor;
  },
  draw: LairDraw,
  lair: Lair,
  stage: 1 | 2 | 3,
  going: { readonly thrust: number; readonly high: number },
  // Seconds since the rocket was cracked open, or less than nothing.
  spilt: number,
  from: number,
): number {
  const { alpha, dt, dust, fire, glows, lamps, state, time } = draw;
  const full = stage === 3 ? fullOf(lair, state.world) : 0;
  // With a quarter of the time left the roof begins to open; at the end it is wide open, one way or the other.
  const roof =
    going.thrust > 0 || spilt >= 0
      ? Math.max(ease((full - 0.75) / 0.2), going.thrust, ease((spilt - 4) / 4))
      : ease((full - 0.75) / 0.2);
  let glow = now.silo.update(
    {
      power: [stage > 1 || mayRise(lair), stage === 2 && mayRise(lair)],
      ride: ridden(state, alpha),
      roof,
      stage,
      thrust: going.thrust,
    },
    time,
    glows,
    from,
    lamps,
  );
  const broken = stage === 3 ? countOf(lair.cores) : 0;
  // Nearly full, it shudders.
  const shudder =
    full > 0.8 && going.high === 0 ? (full - 0.8) * 0.2 : going.thrust * 0.05;
  now.rocket.group.position.set(
    Math.sin(time * 61) * shudder,
    0.05 + going.high - (stage - 1) * storey,
    middleOf(stage),
  );
  launchSmoke(
    {
      foot: now.rocket.group.position,
      near: full,
      stage,
      thrust: going.thrust,
    },
    time,
    dt,
    dust,
    fire,
  );
  glow = now.rocket.update(
    time,
    {
      cracked: lair.spilled,
      full:
        going.thrust > 0
          ? 1
          : stage === 3
            ? 0.62 + 0.38 * full
            : stage === 2
              ? 0.44 + 0.04 * Math.sin(time * 0.3)
              : 0.34,
      hot: broken === 3 ? (state.heat[coreHeat + 3] ?? 0) / hatchNeed : 0,
      shield: broken === 3 ? 0 : 1 - broken * 0.24,
      thrust: going.thrust,
    },
    glows,
    glow,
    fire,
  );
  if (stage === 3)
    glow = now.top.update(
      state,
      lair,
      time,
      roof,
      // Once the ancient one is made its light is gone, and it goes down: the rest is by the moon.
      ease((spilt - 10) / 6),
      glows,
      glow,
      lamps,
      fire,
    );
  return glow;
}
