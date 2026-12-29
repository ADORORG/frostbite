import { Color, Vector3 } from "three";

// The hour in town, and the light that goes with it: a day goes by in twelve minutes, from the gold of a late afternoon through dusk and a
// night of neon to a pink dawn and a blue noon. Everything outdoors takes its light from here (the sky, the sea, the ground, the lamps).

export const dayLasts = 720;
// The hour a run begins at, 0 to 24: the sun low and gold, the first lamps coming on.
const beginsAt = 17.6;
export const hourAt = (time: number): number =>
  (((beginsAt + (time / dayLasts) * 24) % 24) + 24) % 24;

export interface Daylight {
  // Straight toward the sun, or toward the moon once the sun is down: whichever lights the ground.
  readonly from: Vector3;
  readonly sun: Vector3;
  readonly light: Color;
  readonly strength: number;
  // The sky's colour overhead and at the horizon, the light bounced up off the ground, and how much of it there is.
  readonly high: Color;
  readonly low: Color;
  readonly ground: Color;
  readonly fill: number;
  readonly fog: Color;
  // How far lamps and windows are lit, 0 to 1.
  readonly night: number;
}

interface Hour {
  readonly at: number;
  readonly fill: number;
  readonly ground: string;
  readonly high: string;
  readonly light: string;
  readonly low: string;
  readonly night: number;
  readonly strength: number;
}
const night = {
  fill: 0.62,
  ground: "#2a2230",
  high: "#0b1030",
  light: "#9fb4ff",
  low: "#27305c",
  night: 1,
  strength: 0.85,
};
const hours: readonly Hour[] = [
  { at: 0, ...night },
  { at: 4.6, ...night },
  {
    at: 6,
    fill: 0.8,
    ground: "#5a4450",
    high: "#3a4f8e",
    light: "#ffb48a",
    low: "#f0a58a",
    night: 0.55,
    strength: 1.3,
  },
  {
    at: 7.6,
    fill: 1,
    ground: "#7a6a58",
    high: "#3a78c8",
    light: "#ffe0b0",
    low: "#b8d2e6",
    night: 0,
    strength: 2.6,
  },
  {
    at: 12,
    fill: 1.1,
    ground: "#80745f",
    high: "#1c5cb8",
    light: "#fff4dd",
    low: "#98c4e6",
    night: 0,
    strength: 3.2,
  },
  {
    at: 16,
    fill: 1.05,
    ground: "#80705a",
    high: "#2866b8",
    light: "#ffe6b4",
    low: "#c0d0d8",
    night: 0,
    strength: 3,
  },
  {
    at: 17.8,
    fill: 0.95,
    ground: "#7a5a4a",
    high: "#4664ae",
    light: "#ffbe78",
    low: "#ffc18a",
    night: 0.25,
    strength: 2.7,
  },
  {
    at: 19,
    fill: 0.8,
    ground: "#5a3f50",
    high: "#2c3678",
    light: "#ff8f62",
    low: "#f2806e",
    night: 0.8,
    strength: 1.35,
  },
  { at: 20.2, ...night, high: "#141a48", low: "#4a3f7c" },
  { at: 24, ...night },
];

const mixed = (a: string, b: string, t: number): Color =>
  new Color(a).lerp(new Color(b), t);

export function daylightAt(hour: number): Daylight {
  const next = Math.max(
    1,
    hours.findIndex((one) => one.at >= hour),
  );
  const from = hours[next - 1] ?? { at: 0, ...night };
  const to = hours[next] ?? from;
  const t = to.at > from.at ? (hour - from.at) / (to.at - from.at) : 0;
  const between = (a: number, b: number): number => a + (b - a) * t;
  // Up in the east at six, over the south at noon, down in the west at half past seven.
  const round = ((hour - 6) / 13.5) * Math.PI;
  const sun = new Vector3(
    Math.cos(round) * 0.9,
    Math.sin(round) * 0.85,
    0.42,
  ).normalize();
  const moon = new Vector3(-0.35, 0.72, 0.5).normalize();
  const up = Math.max(0, Math.min(1, sun.y * 9));
  const low = mixed(from.low, to.low, t);
  const high = mixed(from.high, to.high, t);
  return {
    fill: between(from.fill, to.fill),
    fog: low.clone().lerp(high, 0.35),
    from:
      sun.y > 0.03 ? sun.clone().setY(Math.max(0.2, sun.y)).normalize() : moon,
    ground: mixed(from.ground, to.ground, t),
    high,
    light: mixed(from.light, to.light, t),
    low,
    night: between(from.night, to.night),
    // (Down to nothing as the one light gives way to the other, so no shadow ever jumps.)
    strength:
      between(from.strength, to.strength) *
      (sun.y > 0.03 ? up : Math.min(1, Math.max(0, 0.03 - sun.y) * 6)),
    sun,
  };
}

// What every outdoor material reads, set once a frame.
export const outside = {
  uHigh: { value: new Color("#4664ae") },
  uLight: { value: new Color("#ffbe78") },
  uLow: { value: new Color("#ffc18a") },
  uNight: { value: 0.25 },
  // Where the player is, as the camera sees them (behind is minus); nowhere when there is nobody to keep in sight.
  uPlayer: { value: new Vector3() },
  uSun: { value: new Vector3(0.6, 0.4, 0.5) },
  uTime: { value: 0 },
};
export function letIn(day: Daylight, time: number): void {
  outside.uHigh.value.copy(day.high);
  outside.uLow.value.copy(day.low);
  outside.uLight.value.copy(day.light).multiplyScalar(day.strength);
  outside.uNight.value = day.night;
  outside.uSun.value.copy(day.sun);
  outside.uTime.value = time;
}
