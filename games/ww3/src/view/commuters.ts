import type { Scene3 } from "./scene3.ts";
import type { Standing } from "./people/crowd/ensemble.ts";

// The Undercity's commuters: on the platform a dozen waiting for the train (some watching for it at the edge, some chatting, one on their
// phone, some sat on the bench); and on a ride a carriage of them, sitting along the seats and holding on at the poles, swaying as the
// train speeds up and slows down.

type Spot = readonly [x: number, z: number, yaw: number, dance: string];

const platform: readonly Spot[] = [
  [3.4, -1.6, Math.PI, "standEasy"],
  [4.6, -1.7, Math.PI + 0.3, "look"],
  [-3.1, 2.0, Math.PI / 2, "talkA"],
  [-2.05, 2.0, -Math.PI / 2, "standLight"],
  [5.4, 0.6, -2.2, "phone"],
  [6.4, 2.3, Math.PI, "sit"],
  [7.5, 2.3, Math.PI, "sit"],
  [-8.6, -1.5, Math.PI, "standGlad"],
  [-9.4, 1.4, 1.2, "phone"],
  [9.3, -1.2, Math.PI - 0.4, "standSteady"],
];
const carriage: readonly Spot[] = [
  [2.4, -1.3, 0, "sit"],
  [4.0, -1.3, 0, "sit"],
  [3.2, 1.3, Math.PI, "sit"],
  [5.4, 1.3, Math.PI, "sit"],
  [4.15, 0.25, -Math.PI / 2, "hold"],
  [1.9, -0.35, -Math.PI / 2, "phone"],
  [-1.2, 1.3, Math.PI, "sit"],
  [-0.4, -1.3, 0, "sit"],
];

export function commutersIn(now: Scene3, time: number): readonly Standing[] {
  if (now.kind !== "under") return [];
  const { ride } = now;
  // How hard the train pulls: forward as it speeds up, back as it brakes.
  const pull = ride === undefined ? 0 : Math.cos(Math.PI * ride) * 0.12;
  return (ride === undefined ? platform : carriage).map(
    ([x, z, yaw, dance], at) => ({
      dance,
      id: 300 + at + (ride === undefined ? 0 : 40),
      lean:
        pull * (dance === "sit" ? 0.4 : 1) + Math.sin(time * 5 + at) * 0.004,
      x,
      yaw,
      z,
    }),
  );
}
