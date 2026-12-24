import { Vector3 } from "three";

import { smooth } from "./body/profile.ts";
import { clearance } from "./clearance.ts";
import type { CameraFrame, Shot } from "./shots.ts";

// The hands, close: from before the lead and to one side, near enough to see every finger as a key is drawn. Of the two sides, the one with no
// wall behind the camera and nobody standing in the way.
const far = 0.92;
const roomFor = (
  eye: Vector3,
  hands: Vector3,
  frame: Pick<CameraFrame, "group" | "other" | "walls">,
): number => {
  const open = clearance(hands, eye, frame.walls, 0.12);
  const stands = [
    ...frame.group.map(({ at }) => at),
    ...(frame.other == null ? [] : [frame.other]),
  ];
  // How near anybody stands to the line from the camera to the hands.
  const way = hands.clone().sub(eye).setY(0);
  const long = Math.max(0.01, way.length());
  way.divideScalar(long);
  const nearest = stands.reduce((least, at) => {
    const from = at.clone().sub(eye).setY(0);
    const along = Math.max(-0.4, Math.min(long, from.dot(way)));
    return Math.min(least, from.addScaledVector(way, -along).length());
  }, 1);
  return open + Math.min(0.8, nearest);
};

export function handsShot(
  frame: Pick<CameraFrame, "group" | "hands" | "lead" | "other" | "walls">,
): Shot {
  const { lead } = frame;
  const h = lead.height;
  const ahead = new Vector3(Math.sin(lead.yaw), 0, Math.cos(lead.yaw));
  const left = new Vector3(ahead.z, 0, -ahead.x);
  // Where they will be when they draw the key, until they come up to it.
  const ready = lead.at
    .clone()
    .addScaledVector(ahead, 0.3)
    .setY(lead.at.y + h * 0.66);
  const raised =
    frame.hands === null
      ? 0
      : smooth(0.46, 0.6, (frame.hands.y - lead.at.y) / h);
  const hands = ready.lerp(frame.hands ?? ready, raised);
  const from = (side: number, round: number): Vector3 =>
    hands
      .clone()
      .addScaledVector(left, Math.sin(round) * far * side)
      .addScaledVector(ahead, Math.cos(round) * far)
      .setY(hands.y + 0.16);
  const stand = [
    from(1, 1.4),
    from(-1, 1.4),
    from(1, 1.85),
    from(-1, 1.85),
  ].reduce((best, eye) =>
    roomFor(eye, hands, frame) > roomFor(best, hands, frame) + 0.12
      ? eye
      : best,
  );
  return {
    distance: far,
    fov: 40,
    height: h * 0.68,
    // A little up toward the face, so it is seen whose they are.
    look: hands.clone().lerp(lead.at.clone().setY(lead.at.y + h * 0.84), 0.3),
    stand,
    swing: 0,
  };
}
