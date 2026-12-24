import { InstancedMesh, Mesh, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { groundAt } from "../src/view/world/ground.ts";
import { buildSerpent, type SerpentFrame } from "../src/view/world/serpent.ts";
import { blinkAt } from "../src/view/world/snake/head.ts";
import {
  centre,
  headAt,
  lie,
  risingLasts,
  risingWay,
} from "../src/view/world/snake/rising.ts";
import { snakeFacts, snakeShape } from "../src/view/world/snake/shapes.ts";
import { createSpine } from "../src/view/world/snake/spine.ts";

const frame = (more: Partial<SerpentFrame> = {}): SerpentFrame => ({
  eye: new Vector3(0, 2, -6),
  gaze: new Vector3(0, 1.4, -11.8),
  gold: 0,
  release: 0,
  risen: risingLasts,
  time: 20,
  vision: false,
  ...more,
});

describe("the great snake's shapes", () => {
  it("are whole: every corner has a way of its own to face, and is somebody or some scale", () => {
    for (const name of ["one", "two", "head", "sleeper"] as const) {
      const shape = snakeShape(name);
      const to = shape.getAttribute("normal");
      const about = shape.getAttribute("about");
      expect(to.count).toBeGreaterThan(100);
      expect(about.count).toBe(to.count);
      for (let k = 0; k < to.count; k += 1)
        expect(Math.hypot(to.getX(k), to.getY(k), to.getZ(k))).toBeGreaterThan(
          0.9,
        );
    }
  });

  it("has several people in every length of it, each told from the next", () => {
    const about = snakeShape("one").getAttribute("about");
    const people = new Set<number>();
    for (let k = 0; k < about.count; k += 1)
      if (about.getY(k) > 0.3) people.add(Math.round(about.getZ(k) * 255));
    expect(people.size).toBeGreaterThanOrEqual(6);
  });
});

describe("its spine", () => {
  it("lays the body along a way, one place after another, and turns with it", () => {
    const spine = createSpine(10, 41);
    spine.lay(
      (far, at, up) => {
        at.set(Math.sin(far * 0.3) * 3, 0, far);
        up.set(0, 1, 0);
      },
      () => 1,
    );
    const at = new Vector3();
    const next = new Vector3();
    const turn = new Quaternion();
    for (let far = 0; far < 9.5; far += 0.5) {
      spine.place(far, at);
      spine.place(far + 0.5, next);
      spine.turn(far + 0.25, turn);
      const ahead = new Vector3(0, 0, 1).applyQuaternion(turn);
      expect(ahead.dot(next.sub(at).normalize())).toBeGreaterThan(0.98);
    }
  });
});

describe("how it rises", () => {
  const way = risingWay();

  it("starts under the ground, comes up at the hole, and rears over the family", () => {
    const at = new Vector3();
    const up = new Vector3();
    lie(way, headAt(0, way.long), headAt(0, way.long), 0, at, up);
    expect(at.y).toBeLessThan(groundAt(at.x, at.z));
    const to = headAt(risingLasts, way.long);
    lie(way, to, to, 0, at, up);
    expect(at.y).toBeGreaterThan(groundAt(at.x, at.z) + 5);
    expect(Math.hypot(at.x - centre.x, at.z - centre.z)).toBeLessThan(6);
  });

  it("never goes back the way it came", () => {
    let last = -Infinity;
    for (let since = 0; since <= risingLasts; since += 0.25) {
      const now = headAt(since, way.long);
      expect(now).toBeGreaterThan(last - 0.02);
      last = now;
    }
  });
});

describe("the great snake", () => {
  it("is not seen until it rises, then lies on the hill with its head up", () => {
    const serpent = buildSerpent(false);
    serpent.update(frame({ risen: null }));
    expect(serpent.group.visible).toBe(false);
    serpent.update(frame());
    expect(serpent.group.visible).toBe(true);
    expect(serpent.face.y).toBeGreaterThan(5);
  });

  it("moves: a moment later no part of it is quite where it was", () => {
    const serpent = buildSerpent(false);
    serpent.update(frame({ risen: 3 }));
    const was = serpent.face.clone();
    serpent.update(frame({ risen: 3.5, time: 20.5 }));
    expect(serpent.face.distanceTo(was)).toBeGreaterThan(0.5);
  });

  it("lets every one of them go when the tree is lit, and is gone", () => {
    const serpent = buildSerpent(false);
    const free = serpent.group.children.find(
      (child): child is InstancedMesh =>
        child instanceof InstancedMesh && child.count > 100,
    );
    serpent.update(frame({ gold: 1, vision: true }));
    expect(free?.visible).toBe(false);
    serpent.update(frame({ gold: 1, release: 1.6 }));
    expect(free?.visible).toBe(true);
    serpent.update(frame({ gold: 1, release: 9 }));
    expect(serpent.group.visible).toBe(false);
  });

  it("looks on without anyone there, and blinks slowly", () => {
    const serpent = buildSerpent(true);
    serpent.update(frame({ eye: null, gaze: null }));
    let meshes = 0;
    serpent.group.traverse((one) => {
      if (one instanceof Mesh) meshes += 1;
    });
    expect(meshes).toBeGreaterThan(4);
    expect(blinkAt(1)).toBe(0);
    expect(blinkAt(4.5)).toBeGreaterThan(0.9);
    expect(snakeFacts.long).toBeGreaterThan(3);
  });
});
