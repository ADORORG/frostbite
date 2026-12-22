import type { EffectName } from "../audio.ts";
import { shipAfter, ticksPerSecond } from "../rules/constants.ts";
import { type Moment, momentOf } from "../rules/moments.ts";
import { zoneAt } from "../rules/road.ts";
import { lostSounds, roaring } from "./sounding-lost.ts";
import type { PlayState } from "../rules/types.ts";

// The sounds that go on in the second quest: the kart's engine, a third of a second at a time (idling, driven, flat out, or coughing on an
// empty tank), and the weather it goes through; Defu's ship going over; and the rocket's engines as it goes. The scenes' own sounds are
// in `secondScenes`, each so many thousandths of a second in.
export const secondScenes: Readonly<
  Partial<Record<Moment, readonly (readonly [number, EffectName])[]>>
> = {
  arrive: [
    [500, "skid"],
    [1_300, "skid"],
    [3_300, "shipBy"],
  ],
  boss: [
    [100, "lift"],
    [2_600, "heart"],
  ],
  door: [[100, "lift"]],
  kart: [
    [2_050, "hop"],
    [2_700, "land"],
  ],
  launch: [
    [2_000, "roof"],
    [8_200, "nova"],
  ],
  lost: lostSounds,
  spill: [
    [100, "core"],
    [2_000, "egg"],
    [4_000, "hatch"],
    [6_600, "charged"],
    [8_500, "nova"],
    [9_500, "elderRoar"],
    [15_000, "call"],
    [16_600, "wingbeats"],
    [18_600, "wingbeats"],
    [19_600, "coinRainA"],
    [21_200, "coinRainC"],
    [23_900, "elder"],
  ],
  vault: [
    [1_050, "breathIn"],
    [1_550, "fluteSong"],
    [6_000, "quake"],
    [8_500, "crumble"],
    [10_700, "relic"],
  ],
};

export function createSecondSounding(
  sfx: (effect: EffectName) => void,
): (before: PlayState, state: PlayState, time: number) => void {
  let nextStroke = 0;
  let nextSky = 0;
  let nextRoar = 0;
  let turn = 0;
  return (before, state, time) => {
    // One and then the other, so no two strokes together are the same.
    const either = (a: EffectName, b: EffectName): EffectName => {
      turn += 1;
      return turn % 2 === 1 ? a : b;
    };
    const { chase } = state;
    const moment = momentOf(state);
    const since = (state.tick - state.momentAt) / ticksPerSecond;
    if (state.phase === "chase" && chase !== null) {
      if (time >= nextStroke) {
        const waiting = moment === "kart" && since < 3;
        sfx(
          chase.fuel === 0
            ? "sputter"
            : waiting
              ? either("engineA", "engineB")
              : chase.boost > 0 || state.running
                ? either("flatOutA", "flatOutB")
                : either("driveA", "driveB"),
        );
        nextStroke = time + 330;
      }
      if (time >= nextSky) {
        const kind = chase.course.weathers[zoneAt(chase.s)];
        if (kind === "rain") sfx(either("rainA", "rainB"));
        else if (kind === "sleet") sfx(either("rainA", "hailing"));
        else if (kind === "hail") sfx("hailing");
        else if (kind === "snow") sfx("wind");
        nextSky = time + (kind === "snow" ? 1_050 : 720);
      }
    }
    if (state.bornTick >= 0 && state.phase === "out") {
      const at = state.bornTick + shipAfter + 70;
      if (state.tick >= at && before.tick < at) sfx("shipBy");
    }
    if (
      (moment === "launch"
        ? since < 7.5
        : moment === "lost" && roaring(since)) &&
      time >= nextRoar
    ) {
      sfx(either("rocketA", "rocketB"));
      nextRoar = time + 640;
    }
  };
}
