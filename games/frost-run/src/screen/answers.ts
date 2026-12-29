import type { Vector3 } from "three";

import type { Effects } from "./fx.ts";
import type { Answer } from "./happen.ts";
import type { Rubble } from "./things/rubble.ts";
import type { World } from "./world.ts";

// How the place answers to what happens in it: ice breaks into pieces that stay, the penguins cheer or wince, the water rings, and the light
// of a treasure flies home to its lantern.
export const answersOf = (
  world: World,
  rubble: Rubble,
  hero: Vector3,
): Answer => ({
  broke: (what, at) =>
    rubble.shatter(
      at.x,
      at.z,
      what === "crate" ? 0.45 : 1.3,
      what === "crate" ? 12 : 20,
      hero,
    ),
  cheer: (at, hard) => world.cheer(at.x, at.z, hard),
  ring: (at, hard) => world.splash(at.x, at.z, hard),
  took: (kind, at) => world.send(kind, at),
  wince: () => world.wince(),
});

export const throwSpark = (fx: Effects, at: Vector3): void =>
  fx.burst({
    at,
    colour: "#9fe8ff",
    count: 8,
    glow: true,
    lift: 0.8,
    size: 0.05,
    speed: 1.6,
  });
