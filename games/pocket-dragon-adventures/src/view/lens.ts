import {
  type Bone,
  Group,
  PerspectiveCamera,
  Quaternion,
  Vector2,
  Vector3,
} from "three";

import { atCamera } from "./beast/antics.ts";
import { scorchFrom, scorchTo, visit, visitSeconds } from "./beast/lens.ts";
import { createGlass } from "./fx/glass.ts";
import { createScorch } from "./fx/scorch.ts";
import type { Hero } from "./hero.ts";

// What the dragon does to the camera itself when it is left standing: it comes round to face it, and the camera goes in and down to it; then
// it breathes fire full on the lens, which burns; or it puts its paws up on the glass and licks it. What it leaves there stays a while, and
// clears at once if the player moves.
export interface Lens {
  readonly group: Group;
  // Takes the camera from where the rig has put it, as far in as the moment asks.
  film(camera: PerspectiveCamera, hero: Hero, dt: number): void;
}

// Where the camera goes for each: how far out, how high, and what it looks at (over the dragon's place).
const shots = {
  breathe: { high: 0.46, out: 1.5, see: 0.6 },
  lick: { high: 0.7, out: 1.08, see: 0.8 },
} as const;
// How long the marks of a visit last after it (seconds).
const marksLast = 4;

export function createLens(): Lens {
  const scorch = createScorch();
  const glass = createGlass(visit, 0);
  const group = new Group();
  group.name = "lens";
  group.add(scorch.mesh, glass.mesh);
  const eye = new Vector3();
  const see = new Vector3();
  const out = new Vector3();
  const spot = new Vector3();
  const way = new Vector3();
  const hit = new Vector2();
  const paws = [new Vector2(), new Vector2()] as const;
  const turned = new Quaternion();
  const aimed = new PerspectiveCamera();
  let shot: keyof typeof shots = "breathe";
  let near = 0;
  // Seconds into the visit to the glass (it runs on after the dragon has gone back to what it was doing).
  let q = Number.POSITIVE_INFINITY;
  const on = (camera: PerspectiveCamera, at: Vector3, into: Vector2): void => {
    spot.copy(at).project(camera);
    into.set(spot.x, spot.y);
  };
  return {
    film(camera, hero, dt) {
      const antic = hero.idle()?.antic ?? null;
      const now =
        antic !== null && atCamera(antic.name) && hero.still() > 0
          ? antic
          : null;
      if (now?.name === "breathe" || now?.name === "lick") shot = now.name;
      const want = now === null ? 0 : now.weight;
      near += (want - near) * (1 - Math.exp(-(want > near ? 5 : 3.4) * dt));
      if (near < 0.002 && now === null) near = 0;
      if (near > 0) {
        const { high, out: far, see: over } = shots[shot];
        out.subVectors(camera.position, hero.at).setY(0);
        const room = Math.max(0.6, out.length());
        out.normalize();
        // Upright, the picture shows less to either side, so it stands off a little.
        const narrow = camera.aspect < 0.8 ? 1.18 : 1;
        const base = hero.group.position.y;
        eye
          .copy(hero.at)
          .addScaledVector(out, Math.min(room, far * narrow))
          .setY(base + high);
        see.copy(hero.at).setY(base + over);
        aimed.position.copy(eye);
        aimed.lookAt(see);
        turned.copy(aimed.quaternion);
        camera.position.lerp(eye, near);
        camera.quaternion.slerp(turned, near);
      }
      camera.updateMatrixWorld();
      const moved = hero.still() <= 0;
      const burning =
        now?.name === "breathe" &&
        now.t > scorchFrom + 0.02 &&
        now.t < scorchTo - 0.005;
      if (burning) {
        hero.mouth(spot, way);
        on(camera, eye.copy(spot), hit);
      }
      scorch.update(burning, hit, camera.aspect, dt, moved);
      if (now?.name === "lick") q = now.t * visitSeconds;
      else q += dt * (moved ? 4 : 1);
      if (q < visitSeconds + marksLast) {
        const rig = hero.rig();
        if (rig !== null) {
          const { bones } = rig;
          const seen = (bone: Bone, into: Vector2): void => {
            on(camera, bone.getWorldPosition(way), into);
          };
          seen(bones.frontLowL, paws[0]);
          seen(bones.frontLowR, paws[1]);
          on(
            camera,
            (
              rig.root.getObjectByName("tong_02x") ?? bones.jaw
            ).getWorldPosition(way),
            hit,
          );
        }
        // Left in the middle of it, there is nothing on the glass to leave.
        if (now === null && q < visit.off) q = Number.POSITIVE_INFINITY;
        glass.update(q, paws, hit, camera.aspect);
      }
      if (q >= visitSeconds + marksLast) glass.mesh.visible = false;
    },
    group,
  };
}
