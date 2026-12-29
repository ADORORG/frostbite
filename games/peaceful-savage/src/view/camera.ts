import { Vector3 } from "three";

import { underCeiling } from "./ceiling.ts";
import { clearance, overGround } from "./clearance.ts";
import { type CameraFrame, forward, shotFor } from "./shots.ts";
export type { CameraFrame, Intent, Turned } from "./shots.ts";

// A camera that knows the family. It is one boom on springs round the lead, eased toward the shot the moment asks for, never snapped:
//
// - follow: behind the lead, just above head height, looking past the head to the way ahead; back and up a little more for each of the
//   family walking with them, so nobody stands in the way. The boom turns slower than the body, so a sharp turn shows the lead's profile
//   for a beat before the camera swings round behind again, and stays where it is while they stand still. It is the player's to turn: a drag
//   swings it round the lead, up and nearer, and it keeps to that until they have walked on a while;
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
// (keeping its height); for a close shot, and for following, it looks round the lead for an angle with nothing in the way first. Nor does
// it go through a ceiling, however far it is tipped (see ceiling.ts); and on its way from one place to another it is held to both, so no
// frame is taken from inside a roof.
export interface CameraRig {
  // Jumps straight to the shot (on the first frame, or after a cut).
  cut(): void;
  // The ground's own shaking (0.05 a thing gone by under it, 0.3 the hill breaking open); it dies away by itself.
  shake(hard: number): void;
  update(frame: CameraFrame): void;
}

// The ways round the lead a close shot tries, in turn, when a wall stands in the way of the one it asks for.
const aside = [0, 0.8, -0.8, 1.5, -1.5];

// The shots the player may turn: walking about and sitting down, but not the shots of a story's moment.
const freely: ReadonlySet<CameraFrame["intent"]> = new Set([
  "dance",
  "follow",
  "seat",
  "swing",
  "vision",
]);

export function createCameraRig(): CameraRig {
  const position = new Vector3();
  const look = new Vector3();
  let swing = 0;
  let boom = 0;
  let fov = 50;
  let fresh = true;
  let flexed = 0;
  let shaken = 0;
  let round = 0;
  let over = 0;
  let near = 1;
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
      const free = freely.has(frame.intent);
      const turned = free ? (frame.turned ?? null) : null;
      // The player's hand on it, or a lead who stands still, and it stays as it is.
      const stays =
        frame.intent === "follow" &&
        (turned?.held === true || frame.walking === false);
      if (!stays || fresh) boom += gap(lead.yaw, boom) * ease(2.1);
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
      // In the player's hand it moves as the hand does, a little softened.
      const quick = 1 - Math.exp(-14 * dt);
      round += ((turned?.round ?? 0) - round) * quick;
      over += ((turned?.over ?? 0) - over) * quick;
      near += ((turned?.near ?? 1) - near) * quick;
      const yaw = boom + swing + round;
      const far = shot.distance * near;
      let wanted =
        shot.stand?.clone() ??
        head
          .clone()
          .sub(forward(yaw).multiplyScalar(far * Math.cos(over)))
          .setY(head.y + far * Math.sin(over));
      const clear =
        shot.stand === undefined ? clearance(head, wanted, frame.walls) : 1;
      // Brought in on this side of a wall, the camera keeps its height and climbs a little more the nearer it is brought, so it looks
      // down over the family rather than into the backs of them.
      if (clear < 1)
        wanted = head
          .clone()
          .lerp(wanted, Math.max(0.15, clear - 0.08))
          .setY(wanted.y + (1 - clear) * (frame.inside === true ? 0.45 : 1.1));
      const ceiling = frame.ceiling ?? (() => Number.POSITIVE_INFINITY);
      underCeiling(wanted, head, ceiling);
      // Never under the hill, nor looking through it: lifted over the ground, where it stands and as it eases there.
      const ground = frame.ground ?? (() => 0);
      wanted.y += overGround(wanted, head, ground);
      position.lerp(wanted, ease(turned?.held === true ? 16 : 4.5));
      position.y += overGround(position, head, ground);
      if (shot.stand === undefined && frame.solid !== undefined) {
        const way = clearance(head, position, frame.solid, 0.12);
        if (way < 1) {
          const high = position.y;
          position.lerpVectors(head, position, Math.max(0.15, way - 0.03));
          position.y = high;
        }
      }
      underCeiling(position, head, ceiling);
      // Swung round, it looks at the lead rather than past them.
      const by = Math.min(1, Math.abs(round) * 1.4 + Math.abs(over));
      // While they stand still it stays where it is, whichever way they have turned, and looks on past them its own way.
      const past = stays
        ? head
            .clone()
            .addScaledVector(forward(yaw), shot.look.distanceTo(head))
            .setY(shot.look.y)
        : shot.look.clone();
      look.lerp(past.lerp(head, by), ease(by > 0.05 ? 14 : 6));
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
