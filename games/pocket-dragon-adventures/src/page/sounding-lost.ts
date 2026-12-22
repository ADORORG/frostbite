import type { EffectName } from "../audio.ts";

// What is heard in the film of the last rocket, so many thousandths of a second in: the roof, and the way up; three eggs rocking, and
// hatching; Glitchy, coming together out of nothing, and going again; the sun, and the blast; hardly anything, as it drifts; and then the
// warm low chord of the man's hands, the little plates of his suit running over them, and a few notes to go to sleep to.
export const lostSounds: readonly (readonly [number, EffectName])[] = [
  [2_000, "roof"],
  [8_900, "egg"],
  [10_200, "hatch"],
  [12_100, "hatch"],
  [12_750, "hatch"],
  [13_400, "heart"],
  [14_300, "glitchIn"],
  [16_600, "wingbeats"],
  [18_100, "glitchOut"],
  [19_200, "glitch"],
  [21_800, "sunk"],
  [22_700, "wingbeats"],
  [24_500, "blastWave"],
  [25_700, "ringing"],
  [28_300, "glitch"],
  [30_700, "palms"],
  [33_800, "nestled"],
  [34_600, "platesA"],
  [36_300, "platesB"],
  [37_600, "palms"],
  [38_200, "lullaby"],
];

// When its engines are heard: going up, and once more as it goes by.
export const roaring = (since: number): boolean =>
  since < 6 || (since > 18.8 && since < 21.4);
