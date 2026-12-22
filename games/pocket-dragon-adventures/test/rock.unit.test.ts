import {
  BoxGeometry,
  Color,
  MeshStandardMaterial,
  ShaderLib,
  Vector3,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from "three";
import { describe, expect, it } from "vitest";

import { heightAt } from "../src/view/world/relief.ts";
import { crackedWalls } from "../src/rules/secrets.ts";
import {
  blades,
  cracks,
  exitRubble,
  rooms,
  runMiddle,
} from "../src/rules/level.ts";
import { startRun } from "../src/rules/state.ts";
import { clearSight } from "../src/view/sight.ts";
import { qualities } from "../src/view/stage.ts";
import { buildDepths } from "../src/view/world/depths.ts";
import { faced } from "../src/view/world/faced.ts";
import { faultThrough } from "../src/view/world/fault.ts";
import { buildHalls } from "../src/view/world/halls.ts";
import { ivyOver } from "../src/view/world/ivy.ts";
import { headShape } from "../src/view/world/jet-head.ts";
import { cliffFace, redRock } from "../src/view/world/savanna.ts";
import { weakWalls } from "../src/view/world/secrets.ts";
import { strainOn } from "../src/view/world/strain.ts";
import { reliefWall } from "../src/view/world/walling.ts";

// The Depths' rock: walls really bent to their own stones, meeting flush at their ends; the weak ones the hall's own wall with a fault in
// it; the ground dipping round the molten cracks; and the cracks opening as the eggs are lifted.
const programOf = (): WebGLProgramParametersWithUniforms =>
  ({
    fragmentShader: ShaderLib.standard.fragmentShader,
    uniforms: {},
    vertexShader: ShaderLib.standard.vertexShader,
  }) as unknown as WebGLProgramParametersWithUniforms;

describe("the walls", () => {
  it("stand out and sink back as their stones do, and meet the next wall flush", () => {
    const wall = reliefWall(
      { a: [0, 0], b: [4000, 0], bottom: 0, out: [0, -1], top: 3 },
      0.25,
    );
    const at = wall.getAttribute("position");
    let [least, most] = [0, 0];
    for (let i = 0; i < at.count; i += 1) {
      const [x, z] = [at.getX(i), at.getZ(i)];
      least = Math.min(least, z);
      most = Math.max(most, z);
      if (x < 1e-6 || x > 4 - 1e-6) expect(z).toBeCloseTo(0, 6);
    }
    expect(most - least).toBeGreaterThan(0.08);
    expect(Math.max(-least, most)).toBeLessThan(0.2);
    // It faces into the room.
    expect(wall.getAttribute("normal").getZ(40)).toBeGreaterThan(0);
  });

  it("are finer on better machines, a mesh for each kind in each room", () => {
    const [plain, fine] = [buildHalls(0), buildHalls(2)];
    expect(fine.children.length).toBe(plain.children.length);
    expect(fine.children.length).toBe((Object.keys(rooms).length - 1) * 3);
  });

  it("have the weak ones filled by the hall's own rock, ivy over them, and light of every colour in their faults", () => {
    const walls = weakWalls();
    expect(walls).toHaveLength(crackedWalls.length);
    for (const [k, { a, b }] of walls.entries()) {
      const box = crackedWalls[k];
      if (box === undefined) throw new Error("no wall");
      // Within the wall the rules have there.
      for (const [x, z] of [a, b]) {
        expect(x).toBeGreaterThanOrEqual(box.x0 - 101);
        expect(x).toBeLessThanOrEqual(box.x1 + 101);
        expect(z).toBeGreaterThanOrEqual(box.z0 - 101);
        expect(z).toBeLessThanOrEqual(box.z1 + 101);
      }
    }
    const stone = new MeshStandardMaterial({ color: "#808080" });
    const fault = faultThrough(stone, new Vector3(1, 1, 1), true);
    const program = programOf();
    fault.material.onBeforeCompile(program, {} as WebGLRenderer);
    expect(program.uniforms.faultPower).toBe(fault.power);
    expect(program.fragmentShader).toContain("faultHue");
    expect(fault.material.customProgramCacheKey()).toBe("fault");
    // The stone keeps the scene's colour: only its cracks have one of their own.
    expect(fault.material.color.equals(new Color("#808080"))).toBe(true);
    const ivy = ivyOver(
      new Vector3(0, 0, 0),
      new Vector3(3, 0, 0),
      new Vector3(0, 0, 1),
      3,
      1,
    );
    expect(ivy.getAttribute("color").count).toBeGreaterThan(1_000);
  });
});

describe("the ground", () => {
  it("sinks round every molten crack, so it is seen", () => {
    for (const [from, to] of cracks)
      expect(heightAt((from + to) / 2000, runMiddle / 1000)).toBeLessThan(0.01);
  });
});

describe("the rest of the rock", () => {
  it("lays its picture straight on every face, at its true size", () => {
    const box = faced(new BoxGeometry(2, 2, 2));
    const uv = box.getAttribute("uv");
    let most = 0;
    for (let i = 0; i < uv.count; i += 1)
      most = Math.max(most, Math.abs(uv.getX(i)));
    expect(most).toBeCloseTo(0.5, 5);
    expect(headShape().getAttribute("position").count).toBeGreaterThan(9_000);
  });

  it("leaves the tunnel's mouth open in the cliff", () => {
    const cliff = cliffFace(rooms.outside, redRock());
    cliff.updateMatrixWorld(true);
    const at = cliff.geometry.getAttribute("position");
    const middle = new Vector3();
    for (let i = 0; i < at.count; i += 3) {
      middle.set(0, 0, 0);
      for (let k = 0; k < 3; k += 1)
        middle.add(new Vector3().fromBufferAttribute(at, i + k));
      middle.divideScalar(3);
      const inside =
        Math.abs(middle.z - runMiddle / 1000) < 1.35 &&
        middle.y > 0.1 &&
        middle.y < 4;
      expect(inside).toBe(false);
    }
  });
});

describe("the strain", () => {
  it("opens with each egg, a little at a time, and closes only for a fresh run", () => {
    const start = { ...startRun(1), tick: 50 };
    strainOn(startRun(1), 0.1, 0);
    let now = strainOn({ ...start, eggs: 1 }, 0.1, 0, 0.5);
    expect(now).toBeGreaterThan(0);
    expect(now).toBeLessThan(0.5);
    for (let k = 0; k < 60; k += 1)
      now = strainOn({ ...start, eggs: 1 }, 0.1, k);
    expect(now).toBeCloseTo(1, 2);
    expect(strainOn({ ...start, eggs: 7, phase: "out" }, 9, 0)).toBeCloseTo(
      3,
      2,
    );
    expect(strainOn({ ...start, tick: 60 }, 0.1, 0)).toBe(0);
  });
});

describe("the way the camera sees", () => {
  it("is kept clear of blades already passed, of the glyphs while reading, and of the heap at the way out", () => {
    const [lightest] = qualities;
    if (lightest === undefined) throw new Error("no quality");
    const depths = buildDepths(lightest);
    const run = { ...startRun(1), phase: "escape" as const };
    const x = (blades[0] ?? 0) / 1000;
    const seen = () => depths.fireRun.blades[0]?.parent?.visible;
    clearSight(
      depths,
      run,
      new Vector3(x + 2, 1, -40),
      new Vector3(x - 1, 0, -40),
      true,
    );
    expect(seen()).toBe(false);
    expect(depths.props.glyphs.every((one) => !one.visible)).toBe(true);
    clearSight(
      depths,
      run,
      new Vector3(x + 6, 1, -40),
      new Vector3(x + 3, 0, -40),
      false,
    );
    expect(seen()).toBe(true);
    expect(depths.props.glyphs.every((one) => one.visible)).toBe(true);
    // A statue the dragon has passed is out of the lens too.
    const [head] = depths.fireRun.heads;
    if (head === undefined) throw new Error("no heads");
    const by = head.position.x;
    clearSight(
      depths,
      run,
      new Vector3(by + 1, 1, -40),
      new Vector3(by - 2, 0, -40),
      false,
    );
    expect(head.visible).toBe(false);
    // Shut away behind the wall, the Fire Run and the land outside are not drawn at all.
    expect(depths.outside.group.visible).toBe(true);
    clearSight(depths, startRun(1), new Vector3(), new Vector3(), false);
    expect(depths.outside.group.visible).toBe(false);
    expect(depths.fireRun.group.visible).toBe(false);
    const heap = depths.fireRun.exitRubble;
    heap.visible = true;
    const way = exitRubble.x0 / 1000;
    clearSight(
      depths,
      run,
      new Vector3(way - 2, 1, -40),
      new Vector3(way - 5, 0, -40),
      false,
    );
    expect(heap.visible).toBe(true);
    clearSight(
      depths,
      run,
      new Vector3(way + 2, 1, -40),
      new Vector3(way - 1, 0, -40),
      false,
    );
    expect(heap.visible).toBe(false);
  });
});
