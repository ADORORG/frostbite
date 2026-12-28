import { Color, Vector3 } from "three";

// The light and the air of each round's place: a rose dusk over the Floe, a deep turquoise night on the Sound, and a violet storm of light
// round the Crown. A colour is told once here and read by the sky, the sea, the snow and the lamps alike, so a place is all of one piece.
export interface Place {
  readonly zenith: Color;
  readonly horizon: Color;
  readonly glow: Color;
  // Which way the light comes from, and its colour; and what fills the shadows.
  readonly sun: Vector3;
  readonly key: Color;
  readonly bright: number;
  readonly above: Color;
  readonly below: Color;
  readonly fill: number;
  readonly auroraLow: Color;
  readonly auroraHigh: Color;
  readonly deep: Color;
  readonly shallow: Color;
  readonly snow: Color;
  readonly ice: Color;
  readonly fog: readonly [near: number, far: number];
}

export const places: readonly Place[] = [
  {
    above: new Color("#a9c6ff"),
    auroraHigh: new Color("#7f7bff"),
    auroraLow: new Color("#38f0a8"),
    below: new Color("#5b6fb8"),
    deep: new Color("#0a2a5c"),
    glow: new Color("#ff9fb8"),
    horizon: new Color("#a48fd0"),
    ice: new Color("#2fa9d8"),
    key: new Color("#ffd9cf"),
    shallow: new Color("#2f8fc4"),
    snow: new Color("#dfe9ff"),
    zenith: new Color("#141d55"),
    bright: 2.5,
    fill: 1.15,
    fog: [22, 78],
    sun: new Vector3(-8, 9, -7),
  },
  {
    above: new Color("#8fe0ff"),
    auroraHigh: new Color("#3f8bff"),
    auroraLow: new Color("#2dffc0"),
    below: new Color("#2f6f9f"),
    deep: new Color("#04283f"),
    glow: new Color("#5fe0e6"),
    horizon: new Color("#2f86a6"),
    ice: new Color("#1fc4c9"),
    key: new Color("#d6f6ff"),
    shallow: new Color("#17a0ae"),
    snow: new Color("#d3efff"),
    zenith: new Color("#051634"),
    bright: 2.3,
    fill: 1.15,
    fog: [26, 84],
    sun: new Vector3(7, 12, -6),
  },
  {
    above: new Color("#c9b6ff"),
    auroraHigh: new Color("#e05cff"),
    auroraLow: new Color("#46ff9a"),
    below: new Color("#5a4a9f"),
    deep: new Color("#241a55"),
    glow: new Color("#b98cff"),
    horizon: new Color("#6a55b0"),
    ice: new Color("#8a6bff"),
    key: new Color("#efe2ff"),
    shallow: new Color("#7f6bd0"),
    snow: new Color("#dfe0ff"),
    zenith: new Color("#120a3a"),
    bright: 2.3,
    fill: 1.2,
    fog: [26, 88],
    sun: new Vector3(-6, 12, -8),
  },
];
export const placeAt = (round: number): Place => {
  const place = places[round] ?? places[0];
  if (place === undefined) throw new Error("There is no place to stand.");
  return place;
};
