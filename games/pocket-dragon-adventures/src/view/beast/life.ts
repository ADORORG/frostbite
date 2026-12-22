import { Quaternion, Vector3 } from "three";

import { seeded } from "../seeded.ts";
import { breathe } from "./pose.ts";
import { type BeastRig, type BoneName, turn } from "./rig.ts";
import { ease } from "./stance.ts";

// What a living thing does while it does nothing, laid over the official sitting idle: it breathes from the belly up through its ribs,
// neck and wings, each a little after the last; its weight drifts from one side to the other; its gaze wanders and settles, the eyes
// leaping first, the head following, the neck and shoulders after; an ear flicks, the wings shuffle and settle, a slow wave runs down the
// tail; and it blinks in its own time, as eyes do when they move. Every dragon has a clock of its own, so no two move together.
export interface Life {
  // Lays `amount` of it over the pose, moved on `dt` seconds. `gaze` is how much of the looking about shows (it keeps its eyes on what it
  // is doing while it plays something else); `lids` how much of the blinking.
  apply(
    rig: BeastRig,
    dt: number,
    amount: number,
    gaze: number,
    lids: number,
  ): void;
}

const axisX = new Vector3(1, 0, 0);
const axisY = new Vector3(0, 1, 0);
const axisZ = new Vector3(0, 0, 1);
const tau = Math.PI * 2;
const shift = new Vector3();
const lidAt = new Vector3();
const lidTurn = new Quaternion();

const tail: readonly BoneName[] = [
  "tail0",
  "tail1",
  "tail2",
  "tail3",
  "tail4",
  "tail5",
  "tail6",
  "tail7",
];

// A breath at `phase` (0 to 1 and round again), from -1 out to 1 in: drawn in over two fifths of it, held a moment, let go slowly.
export function breathAt(phase: number): number {
  const p = ((phase % 1) + 1) % 1;
  const full = p < 0.38 ? ease(p / 0.38) : 1 - ease((p - 0.44) / 0.5);
  return full * 2 - 1;
}

// A quick there-and-back, `seconds` long, `since` it began.
const flick = (since: number, seconds: number): number =>
  since < 0 || since > seconds ? 0 : Math.sin((since / seconds) * Math.PI) ** 2;

// Shuts the lids by `amount` (0 open, 1 shut), as much of it as `weight` against the way the pose has them.
export function closeLids(rig: BeastRig, amount: number, weight = 1): void {
  if (weight <= 0) return;
  for (const { bone, open, openAt, shut, shutAt } of rig.blink) {
    lidTurn.slerpQuaternions(open, shut, amount);
    bone.quaternion.slerp(lidTurn, weight);
    bone.position.lerp(lidAt.lerpVectors(openAt, shutAt, amount), weight);
  }
}
export function createLife(seed: number): Life {
  const random = seeded(seed);
  const between = (low: number, high: number): number =>
    low + random() * (high - low);
  let clock = between(0, 40);
  let breath = random();
  const rate = between(0.22, 0.29);
  // Where it looks (to its left, up, and its head tipped), and how far the head, neck and shoulders have come round to it.
  const look = { tilt: 0, up: 0, yaw: 0 };
  const head = { tilt: 0, up: 0, yaw: 0 };
  const neck = { up: 0, yaw: 0 };
  let shoulders = 0;
  let looksAgain = between(0.4, 2);
  let perk = 0;
  let blinkSince = 9;
  let blinksAgain = between(0.5, 3);
  const ears = [
    { again: between(1, 5), since: 9 },
    { again: between(2, 7), since: 9 },
  ];
  let shuffle = { again: between(3, 11), since: 9 };
  let wave = between(0, tau);
  const toward = (now: number, to: number, pace: number, dt: number): number =>
    now + (to - now) * (1 - Math.exp(-pace * dt));

  const wander = (dt: number): void => {
    looksAgain -= dt;
    if (looksAgain <= 0) {
      // Half the time back to whoever is watching; else off to a side, or up at something.
      const back = random() < 0.45;
      look.yaw = back ? between(-0.08, 0.08) : between(-0.72, 0.72);
      look.up = back ? between(0, 0.1) : between(-0.14, 0.3);
      look.tilt = random() < 0.4 ? between(-0.26, 0.26) : between(-0.05, 0.05);
      looksAgain = back ? between(1.4, 3.6) : between(0.8, 2.6);
      perk = 1;
      if (random() < 0.55) blinksAgain = Math.min(blinksAgain, 0.04);
    }
    perk = toward(perk, 0, 1.1, dt);
    head.yaw = toward(head.yaw, look.yaw, 5.2, dt);
    head.up = toward(head.up, look.up, 4.6, dt);
    head.tilt = toward(head.tilt, look.tilt, 3.4, dt);
    neck.yaw = toward(neck.yaw, head.yaw, 4.2, dt);
    neck.up = toward(neck.up, head.up, 3.8, dt);
    shoulders = toward(shoulders, neck.yaw, 2.4, dt);
  };

  const twitches = (dt: number): void => {
    blinkSince += dt;
    blinksAgain -= dt;
    if (blinksAgain <= 0) {
      blinkSince = 0;
      // Now and then twice in a row.
      blinksAgain = random() < 0.16 ? 0.26 : between(1.8, 5.6);
    }
    for (const ear of ears) {
      ear.since += dt;
      ear.again -= dt;
      if (ear.again > 0) continue;
      ear.since = 0;
      ear.again = random() < 0.3 ? 0.3 : between(2.6, 8);
    }
    shuffle.since += dt;
    shuffle.again -= dt;
    if (shuffle.again <= 0) shuffle = { again: between(6, 15), since: 0 };
  };

  return {
    apply(rig, dt, amount, gaze, lids) {
      clock += dt;
      breath += rate * dt;
      wave += dt * (1.25 + 0.55 * Math.sin(clock * 0.31));
      wander(dt);
      twitches(dt);
      if (amount <= 0) return;
      const b = rig.bones;
      const w = amount;
      const g = amount * gaze;
      const drawn = breathAt(breath);
      const lateNeck = breathAt(breath - 0.06);
      const lateHead = breathAt(breath - 0.11);
      const lateWing = breathAt(breath - 0.09);
      breathe(rig, 1.25 * drawn * w);
      // Its weight, drifting from haunch to haunch and never quite the same way twice.
      const drift =
        0.62 * Math.sin((clock * tau) / 5.7) +
        0.38 * Math.sin((clock * tau) / 9.1 + 1.3);
      b.body.position.add(
        shift
          .set(0.007 * drift, 0.0016 * drawn, 0.003 * Math.sin(clock * 0.53))
          .multiplyScalar(rig.size * w),
      );
      turn(rig, b.hips, axisZ, -0.04 * drift * w);
      turn(rig, b.spine, axisZ, 0.03 * drift * w);
      turn(rig, b.chest, axisZ, 0.022 * drift * w);
      turn(rig, b.spine, axisX, -0.018 * drawn * w);
      turn(rig, b.chest, axisX, -0.03 * drawn * w);
      turn(rig, b.chest, axisY, 0.16 * shoulders * g);
      turn(rig, b.neck, axisY, 0.4 * neck.yaw * g);
      turn(rig, b.neck, axisX, (0.022 * lateNeck - 0.4 * neck.up * g) * w);
      turn(rig, b.neck, axisZ, -0.02 * drift * w);
      turn(rig, b.head, axisY, 0.6 * head.yaw * g);
      turn(rig, b.head, axisX, 0.024 * lateHead * w - 0.6 * head.up * g);
      turn(rig, b.head, axisZ, head.tilt * g + 0.018 * drift * w);
      // The eyes are there before the head is, and swing back to the middle as it comes round.
      const lead = Math.max(-0.3, Math.min(0.3, look.yaw - head.yaw));
      for (const eye of [b.eyeL, b.eyeR]) turn(rig, eye, axisY, 0.8 * lead * g);
      const shuffled =
        flick(shuffle.since, 0.42) + 0.6 * flick(shuffle.since - 0.3, 0.4);
      ([1, -1] as const).forEach((sign, i) => {
        const side = sign === 1 ? "L" : "R";
        const twitch = flick(ears[i]?.since ?? 9, 0.17) * gaze;
        const ear = b[`ear${side}`];
        turn(rig, ear, axisY, sign * (0.16 * perk * gaze - 0.5 * twitch) * w);
        turn(
          rig,
          ear,
          axisZ,
          sign * (0.03 * lateHead + 0.12 * perk * gaze - 0.3 * twitch) * w,
        );
        turn(rig, b[`earTip${side}`], axisZ, -sign * 0.35 * twitch * w);
        const wing = b[`wing${side}`];
        turn(rig, wing, axisZ, sign * (0.045 * lateWing + 0.3 * shuffled) * w);
        turn(rig, wing, axisY, -sign * 0.34 * shuffled * w);
        turn(rig, b[`wingTip${side}`], axisY, -sign * 0.2 * shuffled * w);
      });
      // A slow wave down the tail, widest at its tip, which lifts and curls as it goes.
      const lively = 0.75 + 0.35 * Math.sin(clock * 0.43 + 2);
      tail.forEach((name, i) => {
        const along = i / (tail.length - 1);
        const late = wave - along * 2.5;
        turn(
          rig,
          b[name],
          axisY,
          lively * (0.035 + 0.12 * along) * Math.sin(late) * w,
        );
        turn(
          rig,
          b[name],
          axisX,
          -0.06 * along * lively * (1 + Math.sin(late * 0.63 + 1)) * w,
        );
      });
      // A blink: shut in a twentieth of a second, opened twice as slowly.
      const shut =
        blinkSince < 0.06
          ? ease(blinkSince / 0.06)
          : 1 - ease((blinkSince - 0.08) / 0.15);
      closeLids(rig, shut, lids * amount);
    },
  };
}
