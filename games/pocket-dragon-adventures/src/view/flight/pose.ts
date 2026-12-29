import { ease } from "../beast/stance.ts";
import { type ElderPose, idleElder } from "../elder/poses.ts";
import { beating, breathing, flightBeats as b } from "./path.ts";

// How the ancient dragon flies: down on its haunches with its wings thrown up, and then all of it at once; great slow beats; laid out flat as
// it goes down; its neck low and its mouth wide as it burns; and slow, easy beats as it goes away.
export function flyingPose(s: number, time: number): ElderPose {
  const pose = idleElder(time);
  const gathers = ease(s / 0.8) * (1 - ease((s - b.leaps + 0.1) / 0.22));
  const up = ease((s - b.leaps) / 1.1);
  const beat = Math.sin(beating(s));
  const fire = breathing(s);
  const glides =
    ease((s - b.dives + 0.2) / 0.7) * (1 - ease((s - b.over + 0.2) / 0.8));
  pose.stand = 1 - 0.35 * gathers;
  pose.fly = up;
  pose.wings = 0.14 + 0.86 * Math.max(ease(s / 0.9), up);
  pose.beat =
    gathers * 1.2 +
    up * (1.55 * beat * (1 - 0.8 * glides) + 0.35 * glides + 0.15);
  pose.bow = 0.22 * gathers + 0.16 * fire + 0.05 * glides;
  pose.coil = 0.5 * gathers;
  pose.turn = 0.16 * Math.sin(s * 0.7) * (1 - fire);
  pose.nod = 0.05 * beat * up + 0.03 * fire * Math.sin(time * 31);
  pose.jaw = Math.max(
    0.1 + 0.06 * beat * up,
    0.95 * fire,
    // It roars as it comes out into the air.
    0.85 * ease((s - b.out - 0.5) / 0.3) * (1 - ease((s - b.out - 1.9) / 0.5)),
  );
  pose.lids = Math.max(pose.lids * 0.6, 0.22 * fire);
  pose.tilt = 0.04 * Math.sin(s * 0.9);
  pose.tail = 0.8 * Math.sin(s * 1.4);
  pose.breath = beat;
  return pose;
}
