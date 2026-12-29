import { Vector3 } from "three";

import { lifts, rocket } from "../../rules/places.ts";
import { metres } from "./build.ts";
import { balconyAt, giantAt, giantBeats } from "./giant-beats.ts";
import { storey } from "./lift.ts";
import { createHung, hangs } from "./chariot.ts";
import { screenHigh, screenPlaces } from "./screens.ts";
import { middleOf } from "./silo.ts";

// The films inside the Lair, as places for the camera: riding the lift up past the rocket; Defu at the top; the rocket going up through the
// roof; and how it ends. (`cinema.ts` says when each plays.)
export const eye = new Vector3();
export const look = new Vector3();
const hung = createHung();
const ease = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
const [rx, rz] = [metres(rocket.x), metres(rocket.z)];
// Riding up, `low` metres below the floor to come: from beside the disc, the rocket going by behind the dragon.
export function liftShot(s: number, low: number, hero: Vector3): void {
  const back = hero.z < metres(lifts[1]?.z ?? 0) ? -1 : 1;
  const round = 0.4 * s;
  eye.set(
    hero.x + 3.9 * Math.cos(round),
    1.7 - low + 0.05 * low,
    hero.z + back * (1.9 + 1.4 * Math.sin(round)),
  );
  look.set(hero.x - 0.8, 0.95 - low + 0.09 * low, hero.z - back * 0.9);
}

// Come on to one of her floors: past the dragon at the great screens at its far end; and then close under one of them, and her.
export function screenShot(s: number, stage: 1 | 2, hero: Vector3): void {
  const ahead = stage === 1 ? -1 : 1;
  const [x, along] = screenPlaces[stage === 1 ? 1 : 2];
  const z = middleOf(stage) + along;
  if (s < 3.2) {
    const t = ease(s / 3.2);
    eye.set(
      hero.x - 1.7 + 0.4 * t,
      0.7 + 0.15 * t,
      hero.z - ahead * (1.25 - 0.3 * t),
    );
    look.set(hero.x + 2.4, 1.7 + 0.8 * t, hero.z + ahead * 12);
  } else {
    const t = Math.min(1, (s - 3.2) / 3);
    const far = 8.4 - 1.5 * ease(t);
    eye.set(x * 0.42 + 0.7 * t, 2.1 + 0.6 * t, z - ahead * far);
    look.set(x, screenHigh - 0.25, z);
  }
}

export function bossShot(s: number, low: number, hero: Vector3): void {
  if (s < 2.4) {
    // Up out of the lift, looking up the rocket to its nose.
    const t = ease(s / 2.4);
    eye.set(hero.x + 2.9 - 0.8 * t, 2.3 - low, hero.z + 2.9);
    look.set(hero.x - 0.5, 1.5 + 1.7 * t - low * 0.94, hero.z - 2.2);
  } else if (s < 4.6) {
    const t = ease((s - 2.4) / 2.2);
    eye.set(rx + 9.5 - 2 * t, 2.4 + 1.6 * t, rz + 10.5 - t);
    look.set(rx, 5 + 0.8 * t, rz);
  } else if (s < 7.9) {
    const t = ease((s - 4.6) / 3.2);
    eye.set(balconyAt.x + 2.5 - 0.9 * t, 2.75, balconyAt.z + 4.4 - 1.1 * t);
    look.set(balconyAt.x + 0.1, 3, balconyAt.z);
  } else {
    const t = ease((s - 7.9) / 1.5);
    eye.set(hero.x + 3 * (1 - t), 4 - 2.4 * t, hero.z + 4.6 - 2 * t);
    look.set(hero.x * (1 - t), 2.6 - 1.6 * t, hero.z - 9);
  }
}

// How hard its engine burns and where the rocket is, `s` seconds into its launch; the camera with it.
export const launchBeats = { flash: 8.3, lift: 2.3, space: 5.2 } as const;
export const rocketGoes = (
  s: number,
): { readonly thrust: number; readonly high: number } => ({
  high: s < launchBeats.lift ? 0 : 5.4 * (s - launchBeats.lift) ** 2,
  thrust: ease(s / 1.4),
});
export function launchShot(s: number): void {
  const { high } = rocketGoes(s);
  if (s < 1.9) {
    // Two floors down, the engine lights.
    const t = ease(s / 1.9);
    eye.set(rx + 10.5 - t, 1.5 - 2 * storey, rz + 9);
    look.set(rx, 2.4 + t - 2 * storey, rz);
  } else if (s < launchBeats.space) {
    // At the top, it goes by and out through the roof.
    const t = ease((s - 1.9) / 1.6);
    eye.set(rx - 9.6 - t, 1.3, rz + 11);
    look.set(rx, 5 + Math.min(high * 0.9, 30), rz);
  } else {
    // Away up behind it, the sun filling the sky ahead.
    const t = (s - launchBeats.space) / 4;
    eye.set(rx - 14 + 8 * t, 34 + 14 * t, rz + 26 - 6 * t);
    look.set(rx + 22, 74 + 18 * t, rz - 40);
  }
}

export function spillShot(s: number, time = s): void {
  const [gx, gz] = [giantAt.x, giantAt.z];
  const [bx, bz] = [balconyAt.x, balconyAt.z];
  const beats = giantBeats;
  if (s < 2) {
    eye.set(rx - 6.5 + 0.5 * s, 1.5, rz + 9.5);
    look.set(rx, 4.2 - 0.7 * s, rz + 2);
  } else if (s < 5.8) {
    const t = ease((s - 2) / 3.8);
    eye.set(rx - 4 + 1.4 * t, 0.75 + 0.5 * t, rz + 13);
    look.set(rx - 0.8, 0.5 + 0.9 * t, rz + 6.4);
  } else if (s < beats.roar + 0.4) {
    // Low on the floor before it as it is made, and it goes up, and up.
    const t = ease((s - beats.gather) / (beats.roar - beats.gather));
    eye.set(gx + 0.6 + 0.8 * t, 0.9 + 0.2 * t, gz - 10.6 + 0.8 * t);
    look.set(gx + 0.2, 2.6 + 1.5 * t, gz);
  } else if (s < beats.roar + 2) {
    // Under its jaw as it lets go.
    const t = (s - beats.roar - 0.4) / 1.6;
    eye.set(gx + 3.3 - 0.4 * t, 3.6, gz - 6.6 - 0.3 * t);
    look.set(gx - 0.2, 6.1 - 0.4 * t, gz - 2);
  } else if (s < beats.scared) {
    // Over its shoulder, down at her, with all of it going by.
    const t = (s - beats.roar - 2) / 1.2;
    eye.set(gx + 3.6, 7.4 - 0.3 * t, gz + 2.6 - 0.5 * t);
    look.set(bx + 1.2, 3, bz);
  } else if (s < beats.calls) {
    // Close on her face.
    const t = ease((s - beats.scared) / 2.2);
    eye.set(bx - 0.08 - 0.12 * t, 3.4, bz + 0.62 - 0.14 * t);
    look.set(bx - 0.33, 3.33, bz - 0.25);
  } else if (s < beats.boards - 0.15) {
    // From below, the sky over her, and what is let down out of it.
    const t = ease((s - beats.calls) / (beats.boards - beats.calls));
    hangs(s, time, hung);
    eye.set(bx + 1.5 + 0.7 * t, 1.7 + 0.5 * t, bz + 6.6 - 0.8 * t);
    look.set(
      bx + 0.2 + 1.35 * t,
      3.9 + 0.35 * Math.min(3.4, hung.at.y - 1.46) - 0.7 * t,
      bz - 0.2,
    );
  } else if (s < beats.taken + 0.25) {
    // Over the rail and in, in one bound.
    const t = ease((s - beats.boards) / 1.5);
    eye.set(bx + 4.9 - 0.5 * t, 2.55 + 0.2 * t, bz + 4.4 - 0.3 * t);
    look.set(bx + 1.2 + 1.3 * t, 2.75 - 0.05 * t, bz + 0.1);
  } else if (s < beats.floor) {
    hangs(s, time, hung);
    eye.set(bx + 5.2, 1.3, bz + 7.4);
    look.copy(hung.at);
    look.y = 2.7 + (hung.at.y - 1.46) * 0.92;
  } else if (s < beats.turns) {
    // Down on the floor among what she had.
    const t = ease((s - beats.floor) / (beats.turns - beats.floor));
    eye.set(bx + 2.2 + 0.5 * t, 0.5, bz + 7.2 - 0.3 * t);
    look.set(bx + 6.4, 0.55, bz + 1.6);
  } else {
    // And round to it, as it looks down, and bows its head to you.
    const t = ease((s - beats.turns) / 2.4);
    eye.set(gx + 5.4 - 0.3 * t, 1.4 - 0.1 * t, gz + 7.4 - 0.4 * t);
    look.set(gx + 2 * t + 0.4, 5.4 - 3.1 * t, gz + 2.6 * t);
  }
}
