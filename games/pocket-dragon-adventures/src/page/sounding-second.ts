import type { EffectName } from "../audio.ts";
import { shipAfter, ticksPerSecond } from "../rules/constants.ts";
import { type Moment, momentOf } from "../rules/moments.ts";
import { zoneAt } from "../rules/road.ts";
import { lostSounds, roaring } from "./sounding-lost.ts";
import type { PlayState } from "../rules/types.ts";
import { lineAt, mantraOf } from "../script/mantra.ts";

// The sounds that go on in the second quest: the kart's engine, a third of a second at a time (idling, driven, flat out, or coughing on an
// empty tank), and the weather it goes through; Defu's ship going over; her mantra from the great screens; a stone ground along the floor; and the rocket's engines as it goes. The scenes' own sounds are
// in `secondScenes`, each so many thousandths of a second in.
export const secondScenes: Readonly<
  Partial<Record<Moment, readonly (readonly [number, EffectName])[]>>
> = {
  arrive: [
    [500, "skid"],
    [1_300, "skid"],
    [3_300, "shipBy"],
  ],
  babies: [
    [250, "knocks"],
    [1_500, "knocks"],
    [2_100, "cracked"],
    [2_350, "peepA"],
    [2_850, "cracked"],
    [3_100, "peepB"],
    [3_600, "cracked"],
    [3_850, "peepC"],
    [4_800, "hatch"],
    [5_300, "peepB"],
    [5_800, "peepA"],
    [6_300, "peepC"],
  ],
  boss: [
    [100, "lift"],
    [2_600, "heart"],
  ],
  door: [[100, "lift"]],
  drink: [
    [180, "clink"],
    [1_030, "pop"],
    [1_680, "glugA"],
    [2_040, "glugB"],
    [2_400, "glugC"],
    [2_760, "glugD"],
    [3_600, "warmth"],
    [4_360, "burp"],
  ],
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
    [17_100, "chains"],
    [18_600, "wingbeats"],
    [19_300, "chariot"],
    [20_600, "chariot"],
    [21_300, "wingbeats"],
    [21_500, "chains"],
    [22_400, "coinRainA"],
    [24_100, "coinRainC"],
    [26_900, "elder"],
  ],
  stones: [
    [400, "heave"],
    [780, "heave"],
    [1_160, "heave"],
    [3_000, "signA"],
    [3_450, "signB"],
    [3_900, "signC"],
  ],
  omen: [
    [120, "relic"],
    [500, "homeSong"],
    [3_090, "heart"],
    [4_250, "heart"],
    [5_410, "heart"],
    [5_700, "charged"],
  ],
  vault: [
    [1_050, "breathIn"],
    [1_550, "fluteSong"],
    [6_000, "quake"],
    [8_500, "crumble"],
    [10_700, "relic"],
  ],
};

// Which line of her mantra Defu is on, on the great screens of the two lower floors (-1 before the first, and where there are none).
const mantras = [
  "mantraA",
  "mantraB",
  "mantraC",
  "mantraD",
  "mantraE",
] as const satisfies readonly EffectName[];
const recited = (state: PlayState): number =>
  state.phase === "lair" && (state.lair?.stage === 1 || state.lair?.stage === 2)
    ? lineAt(mantraOf(state))
    : -1;

export function createSecondSounding(
  sfx: (effect: EffectName) => void,
): (before: PlayState, state: PlayState, time: number) => void {
  let nextStroke = 0;
  let nextSky = 0;
  let nextRoar = 0;
  let nextGrind = 0;
  let turn = 0;
  return (before, state, time) => {
    // One and then the other, so no two strokes together are the same.
    const either = (a: EffectName, b: EffectName): EffectName => {
      turn += 1;
      return turn % 2 === 1 ? a : b;
    };
    const { chase } = state;
    const moment = momentOf(state);
    const line = recited(state);
    if (line >= 0 && line !== recited(before)) {
      const said = mantras[line];
      if (said !== undefined) sfx(said);
    }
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
    const [rocks, were] = [state.lair?.stones?.at, before.lair?.stones?.at];
    if (
      rocks !== undefined &&
      were !== undefined &&
      rocks !== were &&
      time >= nextGrind
    ) {
      sfx(either("grindA", "grindB"));
      nextGrind = time + 250;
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
