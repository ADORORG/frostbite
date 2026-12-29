import { PerspectiveCamera, Vector3 } from "three";

// The director's camera: one rig easing toward the shot the moment wants, never snapping. In the ring it keeps everyone in frame from
// the hard camera's side, high enough to see the mat, pulling back as the wrestlers spread and leaning in when they close; on the way to
// the ring it walks backward in front of the wrestler; for a promo or the select screen it frames them head to toe; and a slam or a
// finisher shakes it.

export type Shot =
  | { readonly kind: "ring" }
  | { readonly kind: "entrance"; readonly at: Vector3 }
  | { readonly kind: "close"; readonly at: Vector3; readonly turn: number }
  | { readonly kind: "finisher"; readonly at: Vector3 }
  // Grabbed: right up against a face, shaking in their hands.
  | { readonly kind: "grab"; readonly at: Vector3 }
  // Walking: from overhead and behind the walker at `at` (the way `from` points, flat), leaning a little the way they are heading.
  | {
      readonly kind: "follow";
      readonly at: Vector3;
      readonly lead: Vector3;
      readonly from: Vector3;
      readonly back: number;
      readonly up: number;
    }
  // A flight on a set path: the camera exactly at `from`, looking at `look` (or easing there at `rate`), through a lens of `fov`.
  | {
      readonly kind: "fly";
      readonly from: Vector3;
      readonly look: Vector3;
      readonly rate?: number;
      readonly fov?: number;
    }
  // A set piece framed whole: looking at `at` from `back` metres in front and `up` above.
  | {
      readonly kind: "wide";
      readonly at: Vector3;
      readonly back: number;
      readonly up: number;
    };

export interface Rig {
  frame(dt: number, shot: Shot, around: readonly Vector3[], time: number): void;
  shake(amount: number): void;
}

// Shots are framed for a picture wider than it is tall. On a phone held upright the picture is square, so the lens opens until as much is
// seen to the sides as before (or nearly), with more above and below.
const framed = 1.6;
export function lensFor(fov: number, aspect: number): number {
  if (aspect >= framed) return fov;
  const half = Math.tan((fov * Math.PI) / 360) * (framed / aspect) ** 0.9;
  return Math.min(88, (Math.atan(half) * 360) / Math.PI);
}

export function createRig(camera: PerspectiveCamera): Rig {
  const position = new Vector3(0, 5, 11);
  const look = new Vector3(0, 1, 0);
  const wantPosition = new Vector3();
  const wantLook = new Vector3();
  const centre = new Vector3();
  let fov = 40;
  let shaking = 0;
  return {
    frame(dt, shot, around, time) {
      const passed = dt > 0 ? dt : 0;
      let wantFov: number;
      let rate = 3;
      if (shot.kind === "ring") {
        centre.set(0, 0, 0);
        for (const point of around) centre.add(point);
        if (around.length > 0) centre.divideScalar(around.length);
        let spread = 0;
        for (const point of around)
          spread = Math.max(spread, point.distanceTo(centre));
        // Overhead and following: the player counts twice in where the camera looks, and it drifts a little side to side.
        const you = around[0];
        if (you !== undefined)
          centre
            .multiplyScalar(around.length)
            .add(you)
            .divideScalar(around.length + 1);
        // Far enough back to keep everyone in frame (across all three rings if need be: the player's weight pulls the middle toward
        // them, so a quarter more), and high enough that the near ring's ropes and posts never stand between the camera and the fight.
        const distance = Math.min(34, Math.max(8.2, 6.6 + spread * 1.25 * 1.7));
        wantLook.set(centre.x, 0.8, centre.z - 0.4);
        wantPosition.set(
          centre.x + Math.sin(time * 0.21) * 1.2,
          2.6 + distance * 0.56,
          centre.z + distance * 0.76,
        );
        wantFov = 38;
        rate = 3.4;
      } else if (shot.kind === "entrance") {
        wantLook.copy(shot.at).add(new Vector3(0, 1.2, 0));
        wantPosition
          .copy(shot.at)
          .add(new Vector3(Math.sin(time * 0.3) * 1.4, 2.0, 4.6));
        wantFov = 38;
        rate = 2.4;
      } else if (shot.kind === "grab") {
        wantLook.copy(shot.at);
        wantPosition
          .copy(shot.at)
          .add(new Vector3(Math.sin(time * 3) * 0.08, 0.02, 0.62));
        wantFov = 30;
        rate = 6;
        shaking = Math.max(shaking, 0.45);
      } else if (shot.kind === "follow") {
        wantLook
          .copy(shot.at)
          .add(shot.lead)
          .addScaledVector(shot.from, -0.8)
          .add(new Vector3(0, 0.9, 0));
        wantPosition
          .copy(shot.at)
          .add(shot.lead)
          .addScaledVector(shot.from, shot.back)
          .add(new Vector3(0, shot.up, 0));
        wantFov = 48;
        rate = 3.6;
      } else if (shot.kind === "fly") {
        wantLook.copy(shot.look);
        wantPosition.copy(shot.from);
        wantFov = shot.fov ?? 46;
        rate = shot.rate ?? 1_000;
      } else if (shot.kind === "wide") {
        wantLook.copy(shot.at);
        wantPosition
          .copy(shot.at)
          .add(new Vector3(Math.sin(time * 0.15) * 0.8, shot.up, shot.back));
        wantFov = 40;
        rate = 2;
      } else if (shot.kind === "close") {
        wantLook.copy(shot.at).add(new Vector3(0, 1.15, 0));
        wantPosition
          .copy(shot.at)
          .add(
            new Vector3(
              Math.sin(shot.turn) * 3.6,
              1.55,
              Math.cos(shot.turn) * 3.6,
            ),
          );
        wantFov = 34;
      } else {
        wantLook.copy(shot.at).add(new Vector3(0, 0.8, 0));
        wantPosition.copy(shot.at).add(new Vector3(2.6, 1.2, 4.4));
        wantFov = 32;
        rate = 5;
      }
      const ease = 1 - Math.exp(-passed * rate);
      position.lerp(wantPosition, ease);
      look.lerp(wantLook, ease);
      fov += (wantFov - fov) * ease;
      // Whatever goes wrong with a frame, the camera is never lost: it goes straight to where it is wanted.
      if (!Number.isFinite(position.length() + look.length() + fov)) {
        position.copy(wantPosition);
        look.copy(wantLook);
        fov = wantFov;
      }
      shaking = Math.max(0, shaking - passed * 2.2);
      const jolt = shaking * shaking * 0.16;
      camera.position.set(
        position.x + Math.sin(time * 61) * jolt,
        position.y + Math.sin(time * 47 + 1) * jolt,
        position.z + Math.sin(time * 53 + 2) * jolt * 0.5,
      );
      camera.lookAt(look);
      const lens = lensFor(fov, camera.aspect);
      if (Math.abs(camera.fov - lens) > 0.01) {
        camera.fov = lens;
        camera.updateProjectionMatrix();
      }
    },
    shake(amount) {
      shaking = Math.min(1.2, shaking + amount);
    },
  };
}
