import { Vector3 } from "three";

import { clearance, overGround } from "./clearance.ts";
import { type CameraFrame, forward, shotFor } from "./shots.ts";
export type { CameraFrame, Intent } from "./shots.ts";

// A camera that knows the family. It is one boom on springs round the lead, eased toward the shot the moment asks for, never snapped:
//
// - follow: behind the lead, just above head height, looking past the head to the way ahead; back and up a little more for each of the
//   family walking with them, so nobody stands in the way. The boom turns slower than the body, so a sharp turn shows the lead's profile
//   for a beat before the camera swings round behind again; and while the way on is shown to a lead who stands still, it comes round
//   to look along that way, so the arrows lie before them;
// - lean: when the lead leans in beside someone, the boom swings round to the front and pulls back to show the whole body;
// - group: with the family gathered, it widens and lifts to keep them all in;
// - talk: over the lead's shoulder toward whoever (or whatever grey one) they are with;
// - hands: in close on the hands as a hand-key rises and lands, from the front and a little to the side;
// - breath: a little further back, on the chest and the face, as the breath fills and lets go;
// - dance: pulled back and round, to see the whole body dance;
// - vision: lifted and pulled back, so the gold thread ahead can be seen;
// - finale: low and wide on the hill, looking up at the giant snake (it cuts between this and the hands on the six keys);
// - farewell: the farewell's own shots (see farewell.ts);
// - seat: round to the front of the lead sat down, and whoever sits beside them;
// - swing: off to one side of the swing, to see its whole arc;
// - read: the lead's own eyes, on what they hold up to them;
// - making: over the shoulder of someone making something, to see it grow;
// - select: in front of the one on the turntable.
//
// The boom never passes through a wall: where one stands between the lead's head and the camera, the camera comes in to this side of it
// (keeping its height); for a close shot, and for following, it looks round the lead for an angle with nothing in the way first.
export interface CameraRig {
  // Jumps straight to the shot (on the first frame, or after a cut).
  cut(): void;
  // The ground's own shaking (0.05 a thing gone by under it, 0.3 the hill breaking open); it dies away by itself.
  shake(hard: number): void;
  update(frame: CameraFrame): void;
}

// The ways round the lead a close shot tries, in turn, when a wall stands in the way of the one it asks for.
const aside = [0, 0.8, -0.8, 1.5, -1.5];

export function createCameraRig(): CameraRig {
  const position = new Vector3();
  const look = new Vector3();
  let swing = 0;
  let boom = 0;
  let fov = 50;
  let fresh = true;
  let flexed = 0;
  let shaken = 0;
  let clock = 0;
  return {
    cut() {
      fresh = true;
    },
    shake(hard) {
      shaken = Math.max(shaken, hard);
    },
    update(frame) {
      const shot = shotFor(frame);
      const { lead, dt } = frame;
      const ease = (rate: number) => (fresh ? 1 : 1 - Math.exp(-rate * dt));
      // The boom trails the body's turn; the swing to the front or back is slower still.
      const gap = (to: number, from: number) =>
        Math.atan2(Math.sin(to - from), Math.cos(to - from));
      const showing = frame.intent === "follow" ? (frame.toward ?? null) : null;
      boom +=
        gap(showing ?? lead.yaw, boom) * ease(showing === null ? 2.1 : 1.3);
      const head = lead.at.clone().add(new Vector3(0, shot.height, 0));
      const clearAt = (offset: number) =>
        clearance(
          head,
          head
            .clone()
            .sub(
              forward(boom + shot.swing + offset).multiplyScalar(shot.distance),
            ),
          frame.walls,
        );
      if (shot.flex !== true || clearAt(0) >= 0.98) flexed = 0;
      else if (clearAt(flexed) < 0.98)
        flexed = aside.reduce(
          (best, offset) => (clearAt(offset) > clearAt(best) ? offset : best),
          0,
        );
      swing += gap(shot.swing + flexed, swing) * ease(1.6);
      const yaw = boom + swing;
      let wanted =
        shot.stand?.clone() ??
        head.clone().sub(forward(yaw).multiplyScalar(shot.distance));
      const clear =
        shot.stand === undefined ? clearance(head, wanted, frame.walls) : 1;
      // Brought in on this side of a wall, the camera keeps its height and climbs a little more the nearer it is brought, so it looks
      // down over the family rather than into the backs of them.
      if (clear < 1)
        wanted = head
          .clone()
          .lerp(wanted, Math.max(0.15, clear - 0.08))
          .setY(wanted.y + (1 - clear) * 1.1);
      // Never under the hill, nor looking through it: lifted over the ground, where it stands and as it eases there.
      const ground = frame.ground ?? (() => 0);
      wanted.y += overGround(wanted, head, ground);
      position.lerp(wanted, ease(4.5));
      position.y += overGround(position, head, ground);
      look.lerp(shot.look, ease(6));
      fov += (shot.fov - fov) * ease(3);
      fresh = false;
      frame.camera.position.copy(position);
      if (shaken > 0.002) {
        clock += dt;
        frame.camera.position.x += Math.sin(clock * 47) * shaken * 0.22;
        frame.camera.position.y += Math.sin(clock * 39 + 1) * shaken * 0.22;
        shaken *= Math.exp(-2.6 * dt);
      }
      frame.camera.fov = fov;
      frame.camera.updateProjectionMatrix();
      frame.camera.lookAt(look);
    },
  };
}
