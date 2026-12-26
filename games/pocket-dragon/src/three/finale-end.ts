import { Matrix4, Quaternion, Vector3 } from "three";

import {
  burnAt,
  fireBlob,
  getawayAt,
  giantAt,
  type Giant,
} from "../screen/finale-end.ts";
import { crackShare, giantSpot, type Place } from "../screen/finale.ts";
import { animateDragon } from "./dragon.ts";
import type { Party } from "./effects.ts";
import type { Finale } from "./finale.ts";
import { rocketFoot } from "./launch.ts";
import type { Defu } from "./people.ts";
import type { Rocket } from "./rocket.ts";

// The finale's second half in three dimensions (`finale.ts` makes its pieces): the giant dragon and its fire, the rocket burning and
// toppling, and DeFu carried off by her tiger dragon.
export const giantSize = 4;
export const tigerSize = 1.9;
export const platformTop = 0.4;
export const fireCount = 40;
export const flameCount = 14;

const place = new Vector3();
const matrix = new Matrix4();
const turning = new Quaternion();
const sized = new Vector3();

// Where the giant's mouth is, as a place in the hall.
export const mouthOf = (giant: Giant): Place => {
  const size = giantSize * giant.grown;
  return {
    lift: 0.58 * size,
    x: giantSpot.x + Math.sin(giant.facing) * 0.33 * size,
    y: giantSpot.y + Math.cos(giant.facing) * 0.33 * size,
  };
};

export function showGiantAndFire(
  finale: Finale,
  share: number,
  time: number,
): void {
  const giant = giantAt(share);
  const { root } = finale.giant;
  root.visible = giant !== null;
  finale.fire.count = 0;
  if (giant === null) return;
  root.scale.setScalar(giantSize * Math.max(0.02, giant.grown));
  root.rotation.y = giant.facing;
  animateDragon(finale.giant, time, false, giant.breath > 0);
  finale.giant.head.rotation.x = giant.breath * 0.3;
  if (giant.breath <= 0) return;
  const mouth = mouthOf(giant);
  finale.fire.count = fireCount;
  for (let at = 0; at < fireCount; at += 1) {
    const blob = fireBlob(mouth, at, fireCount, share);
    turning.setFromAxisAngle(place.set(1, 1, 0).normalize(), time * 9 + at);
    matrix.compose(
      place.set(blob.x, blob.lift, blob.y),
      turning,
      sized.setScalar(blob.size * giant.breath * 0.55),
    );
    finale.fire.setMatrixAt(at, matrix);
  }
  finale.fire.instanceMatrix.needsUpdate = true;
}

// The rocket charred, aflame and toppling west, its glass gone since its eggs poured out.
export function showBurning(
  finale: Finale,
  rocket: Rocket,
  party: Party,
  share: number,
  time: number,
): void {
  const burn = burnAt(share);
  rocket.glass.visible = share < crackShare;
  finale.soot.opacity = burn.char * 0.8;
  const lean = burn.fall * 1.35;
  rocket.root.rotation.set(0, 0, lean);
  rocket.root.position.y = -burn.fall * 0.15;
  finale.flames.count = burn.flames > 0 ? flameCount : 0;
  for (let at = 0; at < finale.flames.count; at += 1) {
    const up = 0.4 + (at % 7) * 0.33;
    const round = at * 2.4;
    const flicker = 1 + Math.sin(time * 17 + at * 3) * 0.3;
    matrix.compose(
      place.set(
        rocketFoot[0] -
          Math.sin(lean) * up +
          Math.cos(round) * 0.42 * Math.cos(lean),
        Math.cos(lean) * up +
          Math.cos(round) * 0.42 * Math.sin(lean) -
          burn.fall * 0.15,
        rocketFoot[2] + Math.sin(round) * 0.42,
      ),
      turning.identity(),
      sized.set(0.14, 0.45 * flicker, 0.14).multiplyScalar(burn.flames),
    );
    finale.flames.setMatrixAt(at, matrix);
  }
  finale.flames.instanceMatrix.needsUpdate = true;
  // Smoke rises from where the rocket lies, each puff growing as it goes up and starting again from the bottom.
  party.smoke.forEach((puff, at) => {
    puff.visible = burn.smoke > 0;
    const rise = (time * 0.35 + at / party.smoke.length) % 1;
    puff.position.set(
      rocketFoot[0] - 0.8 + Math.sin(at * 2.1) * 0.5,
      0.8 + rise * 4,
      rocketFoot[2] + Math.cos(at * 1.7) * 0.5,
    );
    puff.scale.setScalar((0.2 + rise * 0.45) * burn.smoke);
  });
}

export function showGetaway(
  finale: Finale,
  defuNow: Defu,
  share: number,
  time: number,
): void {
  const { defu: her, tiger } = getawayAt(share);
  const { root } = finale.tiger;
  root.visible = tiger !== null;
  if (tiger !== null) {
    root.position.set(tiger.x, platformTop + tiger.lift, tiger.y);
    root.rotation.set(
      tiger.flying && share > 0.85 ? -0.35 : 0,
      tiger.facing,
      0,
    );
    animateDragon(finale.tiger, time, false, tiger.flying);
  }
  defuNow.root.visible = her !== null;
  if (her === null) return;
  defuNow.root.position.set(her.x, platformTop + her.lift, her.y);
  if (her.riding && tiger !== null) defuNow.root.rotation.y = tiger.facing;
}
