import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { creations } from "../src/rules/create.ts";
import type { Box } from "../src/rules/geometry.ts";
import { shell } from "../src/rules/layout.ts";
import { stepOf } from "../src/rules/moment.ts";
import type { MomentKind } from "../src/rules/moments.ts";
import { facesOf, focusOf, intentOf } from "../src/view/attention.ts";
import { createCameraRig, type Intent } from "../src/view/camera.ts";
import { clearance } from "../src/view/clearance.ts";
import { seats } from "../src/view/seats.ts";
import { wayOn } from "../src/view/compass.ts";
import { type CameraFrame } from "../src/view/shots.ts";
import { twoShot } from "../src/view/two-shot.ts";
import { led } from "./support/states.ts";

const lead = {
  at: new Vector3(0, 0, 0),
  height: 1.4,
  hero: "kai" as const,
  yaw: 0,
};

function settle(intent: Intent, over: Partial<CameraFrame>): PerspectiveCamera {
  const camera = new PerspectiveCamera(50, 16 / 9, 0.05, 200);
  const rig = createCameraRig();
  for (let k = 0; k < 240; k += 1)
    rig.update({
      camera,
      dt: 1 / 30,
      focus: null,
      framing: null,
      group: [],
      hands: null,
      intent,
      lead,
      walls: [],
      ...over,
    });
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return camera;
}
const inPicture = (camera: PerspectiveCamera, at: Vector3): boolean => {
  const seen = at.clone().project(camera);
  return Math.abs(seen.x) < 0.95 && Math.abs(seen.y) < 0.95 && seen.z < 1;
};

describe("two held in one picture", () => {
  const head = new Vector3(0, 1.25, 0);

  it("stands where neither is before the other, with nothing solid in the way", () => {
    const other = new Vector3(0, 1.7, 0.9);
    const open = twoShot({
      distance: 2.5,
      facing: 0,
      from: head,
      lift: 0,
      to: other,
      walls: [],
    });
    // From the side of the line between them.
    expect(Math.abs(open.x)).toBeGreaterThan(2);
    // A wall on that side sends it to the other.
    const x = Math.sign(open.x);
    const wall: Box = {
      x0: x > 0 ? 1_000 : -1_300,
      x1: x > 0 ? 1_300 : -1_000,
      z0: -5_000,
      z1: 5_000,
    };
    const round = twoShot({
      distance: 2.5,
      facing: 0,
      from: head,
      lift: 0,
      to: other,
      walls: [wall],
    });
    expect(Math.sign(round.x)).toBe(-x);
    expect(clearance(other, round, [wall], 0.2)).toBe(1);
  });

  it("sees both faces as someone is found, a child or a grown one", () => {
    for (const high of [1.2, 1.7])
      for (const intent of ["talk", "breath"] as const) {
        const other = new Vector3(0.2, high, 0.85);
        const camera = settle(intent, { focus: other, other });
        expect(inPicture(camera, head)).toBe(true);
        expect(inPicture(camera, other)).toBe(true);
        expect(inPicture(camera, other.clone().setY(high + 0.22))).toBe(true);
      }
  });

  it("sees a thing being made from its front, its maker beside it", () => {
    const made = new Vector3(0, 1.7, 0.9);
    for (const faces of [new Vector3(0, 0, -1), new Vector3(1, 0, 0)]) {
      const camera = settle("making", { faces, focus: made });
      const way = camera.position.clone().sub(made).setY(0).normalize();
      expect(way.dot(faces)).toBeGreaterThan(0.5);
      expect(inPicture(camera, made)).toBe(true);
      expect(inPicture(camera, head)).toBe(true);
    }
    expect(inPicture(settle("making", {}), head)).toBe(true);
  });

  it("finds such a place for everything the family makes, where it is made", () => {
    for (const { at, id } of creations) {
      const moment = {
        arg: 0,
        exhaleUntil: -1,
        holding: -1,
        kind: id as MomentKind,
        misses: 0,
        since: 0,
        skill: -1,
        step: 1,
        target: -1,
      };
      const state = led({ moment, x: at.x, z: at.z + 700 });
      // The hands for each key, the thing itself for the rest.
      const seen = [0, 1, 2, 3, 4, 5].map((step) => {
        const now = { ...state, moment: { ...moment, step } };
        return [stepOf(now)?.kind, intentOf(now)];
      });
      for (const [kind, intent] of seen)
        if (kind !== undefined)
          expect(intent).toBe(kind === "beat" ? "hands" : "making");
      expect(seen.map(([, intent]) => intent)).toContain("hands");
      expect(seen.map(([, intent]) => intent)).toContain("making");
      const focus = focusOf(state);
      if (focus === null) throw new Error(`nothing to see of ${id}`);
      const stand = twoShot({
        distance: 3,
        faces: facesOf(state),
        facing: Math.PI,
        from: new Vector3(at.x / 1000, 1.25, at.z / 1000 + 0.7),
        lift: 0.25,
        to: focus,
        walls: shell,
      });
      expect(clearance(focus, stand, shell, 0.1)).toBeGreaterThan(0.95);
    }
    expect(facesOf(led())).toBeNull();
  });

  it("looks over the lead's shoulder into a looking glass, on the side with room", () => {
    const glass = new Vector3(0, 1.4, 0.9);
    const wall = (x: number): Box => ({
      x0: x - 100,
      x1: x + 100,
      z0: -4_000,
      z1: 4_000,
    });
    for (const x of [700, -700]) {
      const camera = settle("talk", {
        faces: new Vector3(0, 0, -1),
        focus: glass,
        glass: true,
        walls: [wall(x)],
      });
      expect(camera.position.z).toBeLessThan(-0.7);
      expect(Math.sign(camera.position.x)).toBe(-Math.sign(x));
      // Their face, as far behind the glass as they stand before it, is seen in it.
      expect(inPicture(camera, new Vector3(0, 1.25, 1.8))).toBe(true);
      expect(inPicture(camera, glass)).toBe(true);
    }
  });

  it("is the player's to turn: round the lead, up and nearer, and never pulled round by itself while they stand", () => {
    const along = (camera: PerspectiveCamera): Vector3 =>
      camera.getWorldDirection(new Vector3()).setY(0).normalize();
    const turned = { held: false, near: 1, over: 0, round: 0 };
    expect(along(settle("follow", {})).z).toBeGreaterThan(0.95);
    // Round to the side, looking at the lead from there.
    const side = settle("follow", {
      turned: { ...turned, round: Math.PI / 2 },
    });
    expect(along(side).x).toBeGreaterThan(0.95);
    const plain = settle("follow", { turned });
    const above = settle("follow", { turned: { ...turned, over: 0.7 } });
    expect(above.position.y).toBeGreaterThan(plain.position.y + 0.8);
    const close = settle("follow", { turned: { ...turned, near: 0.5 } });
    const far = (camera: PerspectiveCamera) => camera.position.length();
    expect(far(close)).toBeLessThan(far(plain) - 0.5);
    // The shots of the story are not turned.
    const talk = settle("talk", { focus: new Vector3(0, 1, 2) });
    const same = settle("talk", {
      focus: new Vector3(0, 1, 2),
      turned: { ...turned, round: 2 },
    });
    expect(same.position.distanceTo(talk.position)).toBeLessThan(1e-6);
    // Out by the front door, for a lead on the porch who has not touched the tree.
    const way = wayOn(led({ x: -2_700, z: -3_100 }));
    expect(Math.sin(way ?? 0)).toBeGreaterThan(0.5);
    expect(Math.cos(way ?? 0)).toBeGreaterThan(0.3);
    expect(wayOn(led({ ended: true }))).toBeNull();
  });

  it("reads through the lead's own eyes, and comes round to the front of a seat from where it is best seen", () => {
    const eye = new Vector3(0, 1.3, 0.2);
    const look = new Vector3(0, 1.1, 0.7);
    const reading = settle("read", { framed: { eye, fov: 40, look } });
    expect(reading.position.distanceTo(eye)).toBeLessThan(0.02);
    expect(reading.fov).toBeCloseTo(40, 1);
    expect(inPicture(settle("read", {}), new Vector3(0, 1.23, 0))).toBe(true);
    const plain = settle("seat", { seat: null });
    expect(plain.position.z).toBeGreaterThan(1);
    // The two chairs of the porch each say where they are best seen from.
    const porch = Object.values(seats).filter(
      (seat) => seat?.seen !== undefined,
    );
    expect(porch.length).toBeGreaterThanOrEqual(2);
    for (const seat of porch) {
      if (seat === undefined) continue;
      const camera = settle("seat", { seat });
      expect(camera.position.clone().setY(0).length()).toBeCloseTo(
        seat.seen?.far ?? 0,
        0,
      );
    }
  });
});
