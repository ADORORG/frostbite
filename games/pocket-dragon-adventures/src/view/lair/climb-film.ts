import { Vector3 } from "three";

import { defuAt, lifts, rocket } from "../../rules/places.ts";
import { metres } from "./build.ts";
import { giantAt, giantBeats } from "./giant.ts";
import { storey } from "./lift.ts";

// The films inside the Lair, as places for the camera: riding the lift up past the rocket; Defu at the top; the rocket going up through the
// roof; and how it ends. (`cinema.ts` says when each plays.)
export const eye = new Vector3();
export const look = new Vector3();
const ease = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
const [rx, rz] = [metres(rocket.x), metres(rocket.z)];
// Her place on the balcony by the rocket.
export const balconyAt = new Vector3(
  metres(defuAt.x) - 0.1,
  1.46,
  metres(defuAt.z) - 0.4,
);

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

export function spillShot(s: number): void {
  const [gx, gz] = [giantAt.x, giantAt.z];
  if (s < 2) {
    eye.set(rx - 6.5 + 0.5 * s, 1.5, rz + 9.5);
    look.set(rx, 4.2 - 0.7 * s, rz + 2);
  } else if (s < 5.9) {
    const t = ease((s - 2) / 3.9);
    eye.set(rx - 8 + 1.4 * t, 0.75 + 0.5 * t, rz + 12.6);
    look.set(rx - 0.4, 0.5 + 0.9 * t, rz + 6.4);
  } else if (s < giantBeats.roar) {
    const t = ease((s - 5.9) / 3);
    eye.set(gx - 5.4 - 1.8 * t, 1.4 + 0.5 * t, gz + 7.6);
    look.set(gx - 0.4, 2.6 + 0.7 * t, gz);
  } else if (s < 12.3) {
    // Past its shoulder at her.
    const t = ease((s - giantBeats.roar) / 2);
    eye.set(gx + 5.6, 4.8 - 0.4 * t, gz + 5.6);
    look.set(balconyAt.x + 2, 2.9, balconyAt.z + 2);
  } else if (s < 14.6) {
    const t = ease((s - 12.3) / 2.2);
    eye.set(balconyAt.x + 2.9, 2.5, balconyAt.z + 4.8);
    look.set(balconyAt.x - 2 * t, 2.9 + 4 * t * t, balconyAt.z - 2.4 * t);
  } else {
    const round = 0.05 * (s - 14.6);
    eye.set(
      gx - 8.4 * Math.cos(round) + 1.2,
      2.4,
      gz + 7.4 + 5 * Math.sin(round),
    );
    look.set(gx - 1, 2.7, gz + 0.6);
  }
}
