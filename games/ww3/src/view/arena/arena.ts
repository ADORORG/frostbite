import { Group } from "three";

import { fenceLive } from "../../rules/match/fences.ts";
import type { MatchState } from "../../rules/match/types.ts";
import type { Quality } from "../quality.ts";
import type { Tape } from "../vhs.ts";
import { createCrowd, type Crowd } from "./crowd.ts";
import { createFences, type Fences } from "./fences.ts";
import { createHall, type Hall } from "./hall.ts";
import { createPit } from "./pit.ts";
import { createProps, type Props } from "./props.ts";
import { createRings } from "./rings.ts";
import { createScreens, type Screens } from "./screens.ts";
import { createPickups, type Pickups } from "../items.ts";

// The whole arena in one place: the hall and its crowd, the three rings and their walkways, the electric fences, the announcers' pit,
// the stipulation's props, the power-ups on the floor and the three big screens.

export interface Arena {
  readonly group: Group;
  readonly crowd: Crowd;
  readonly fences: Fences;
  readonly pickups: Pickups;
  readonly props: Props;
  readonly screens: Screens;
  update(
    dt: number,
    time: number,
    match: MatchState | null,
    heat: number,
  ): void;
}

export function createArena(quality: Quality, tapes: readonly Tape[]): Arena {
  const group = new Group();
  const hall: Hall = createHall();
  group.add(hall.group, createRings(), createPit());
  const fences = createFences();
  const props = createProps();
  const pickups = createPickups();
  const screens = createScreens(tapes);
  group.add(fences.group, props.group, pickups.group, screens.group);
  const crowd = createCrowd(group, quality.amount);
  return {
    crowd,
    fences,
    group,
    pickups,
    props,
    screens,
    update(dt, time, match, heat) {
      hall.update(time);
      crowd.update(time, heat);
      const live = fences.at.map((_, walk) =>
        match === null
          ? Math.floor(time / 5 + walk * 1.7) % 4 !== 0
          : fenceLive(match, walk),
      );
      fences.update(live, time);
      pickups.update(match, time);
      screens.update(dt, match);
    },
  };
}
