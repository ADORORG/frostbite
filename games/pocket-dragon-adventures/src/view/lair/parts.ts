import type { Group } from "three";

import { createDefu } from "./defu.ts";
import { createFlight } from "../flight/film.ts";
import { createFight } from "./fight.ts";
import { createGiant } from "./giant.ts";
import { buildGrounds } from "./grounds.ts";
import { createGuards } from "./guards.ts";
import { buildHall } from "./hall.ts";
import { buildKeys } from "./keys.ts";
import { buildLoaders } from "./loaders.ts";
import { createLost } from "../lost/film.ts";
import { createRescue } from "./rescue.ts";
import { buildRocket } from "./rocket.ts";
import { createScreens } from "./screens.ts";
import { buildSilo } from "./silo.ts";
import { createStones } from "./stones.ts";
import { createSurprises } from "./surprises.ts";
import { buildTopFloor } from "./top-floor.ts";
import { buildTower } from "./tower.ts";

// Everything Defu's Lair is made of, built once, when it is first wanted, and stood in `group`.
export function buildParts(group: Group, detail: number) {
  const defu = createDefu(detail);
  const made = {
    defu,
    fight: createFight(),
    flight: createFlight(detail),
    giant: createGiant(),
    grounds: buildGrounds(detail),
    guards: createGuards(detail),
    hall: buildHall(),
    keys: buildKeys(),
    loaders: buildLoaders(),
    lost: createLost(detail),
    rescue: createRescue(detail),
    rocket: buildRocket(),
    screens: createScreens(),
    silo: buildSilo(),
    stones: createStones(),
    surprises: createSurprises(),
    top: buildTopFloor(),
    tower: buildTower(),
  };
  group.add(
    defu.group,
    made.fight.group,
    made.flight.group,
    made.giant.group,
    made.grounds.group,
    made.guards.group,
    made.hall.group,
    ...made.keys,
    made.loaders.group,
    made.lost.group,
    made.rescue.group,
    made.rocket.group,
    made.screens.group,
    made.silo.group,
    made.stones.group,
    made.surprises.group,
    made.top.group,
    made.tower.group,
  );
  return made;
}
export type LairParts = ReturnType<typeof buildParts>;
