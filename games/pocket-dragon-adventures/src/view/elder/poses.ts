import { Vector3 } from "three";

import { ease } from "../beast/stance.ts";

// How the ancient dragon holds itself, as plain numbers: how far down its neck has bent to look at something small, how far round, what its
// head, jaw, lids and wings do. Everything it does is slow: it has all the time there is.
export interface ElderPose {
  // Its neck bent down (0 held high, 1 its chin by the floor), turned (left +, radians), and drawn back (0 to 1, before a roar).
  bow: number;
  turn: number;
  coil: number;
  // Its head up (+) and tilted, its jaw (0 shut, 1 wide), its lids (0 open, 1 shut).
  nod: number;
  tilt: number;
  jaw: number;
  lids: number;
  // Its wings (0 folded, 1 thrown wide) and their beat; its tail's swing; and its breath (-1 out, 1 in).
  wings: number;
  beat: number;
  tail: number;
  breath: number;
  // How far it is up on its four legs (0 sitting, 1 standing), and how far stretched out flying (0 to 1).
  stand: number;
  fly: number;
}

export const atRest = (): ElderPose => ({
  beat: 0,
  bow: 0,
  breath: 0,
  coil: 0,
  fly: 0,
  jaw: 0,
  lids: 0.18,
  nod: 0,
  stand: 0,
  tail: 0,
  tilt: 0,
  turn: 0,
  wings: 0.12,
});

// Its own time: one breath in seven seconds, a blink now and then (two, sometimes), its tail's end never quite still.
export function idleElder(time: number): ElderPose {
  const pose = atRest();
  const breath = Math.sin((time * Math.PI * 2) / 7);
  pose.breath = breath;
  pose.nod = 0.025 * breath + 0.02 * Math.sin(time * 0.43);
  pose.tilt = 0.05 * Math.sin(time * 0.31);
  pose.turn = 0.08 * Math.sin(time * 0.23);
  pose.tail = 0.6 * Math.sin(time * 0.52) + 0.3 * Math.sin(time * 1.21);
  pose.beat = 0.1 * breath;
  const t = time % 6.7;
  const blink = (at: number, long: number): number =>
    Math.max(0, 1 - Math.abs(t - at) / long);
  pose.lids = Math.max(
    pose.lids,
    ease(Math.max(blink(2, 0.22), blink(2.5, 0.16)) * 1.5),
  );
  return pose;
}

export function mixPose(
  into: ElderPose,
  toward: ElderPose,
  w: number,
): ElderPose {
  const t = Math.max(0, Math.min(1, w));
  for (const key of Object.keys(into) as (keyof ElderPose)[])
    into[key] += (toward[key] - into[key]) * t;
  return into;
}

// The roar, `t` from 0 to 1: it draws back and fills, throws itself open, and lets go, for a long time.
export function roarPose(t: number, time: number): ElderPose {
  const pose = idleElder(time);
  const draw = ease(t / 0.22) * (1 - ease((t - 0.24) / 0.07));
  const roar = ease((t - 0.25) / 0.07) * (1 - ease((t - 0.78) / 0.2));
  const shake = Math.sin(time * 37) * 0.6 + Math.sin(time * 23) * 0.4;
  pose.coil = draw;
  pose.bow = 0.1 * draw + 0.24 * roar;
  pose.nod = -0.25 * draw + 0.2 * roar + 0.012 * shake * roar;
  pose.tilt = 0.02 * shake * roar;
  pose.turn = 0.05 * roar * Math.sin(time * 1.7);
  pose.jaw = 0.1 * draw + roar * (0.94 + 0.05 * shake);
  pose.lids = 0.5 * draw + 0.24 * roar;
  pose.wings = 0.12 + 0.35 * draw + 0.88 * roar;
  pose.beat = 0.5 * draw - 0.28 * roar + 0.05 * shake * roar;
  pose.breath = draw - 1.2 * roar;
  pose.tail = 0.9 * Math.sin(time * 2.2) * roar;
  return pose;
}

// Which way from it something lies (left +, radians), for one that stands at `at` facing `faces`.
export function sideOf(at: Vector3, faces: number, to: Vector3): number {
  const way = Math.atan2(to.x - at.x, to.z - at.z) - faces;
  return Math.atan2(Math.sin(way), Math.cos(way));
}
