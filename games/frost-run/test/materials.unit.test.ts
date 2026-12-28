// @vitest-environment jsdom
import {
  type Material,
  Mesh,
  Scene,
  ShaderLib,
  ShaderMaterial,
  Vector3,
} from "three";
import { describe, expect, it, vi } from "vitest";

import { leads } from "../src/rules/leads.ts";
import { places } from "../src/screen/land/places.ts";
import { faceOn, portraitSize } from "../src/screen/portrait.ts";
import { GameScreen } from "../src/screen/screen.ts";
import { recorder } from "./support/canvas.ts";
import { fakeMoment, fakeStage } from "./support/view.ts";

const everyMaterial = (scene: Scene): Set<Material> => {
  const all = new Set<Material>();
  scene.traverse((part) => {
    if (part instanceof Mesh)
      for (const material of [part.material].flat()) all.add(material);
  });
  return all;
};
const open = () => {
  const { renderer, stage } = fakeStage();
  return {
    renderer,
    screen: new GameScreen(stage, fakeMoment(), () => false),
    stage,
  };
};

describe("the materials' shaders", () => {
  // The browser is the first to compile these, and says nothing of a number that is asked for and never given: it is simply nought.
  it("are given every number they ask for, and find the place in three's own code that each is written into", () => {
    const { stage } = open();
    let own = 0;
    for (const material of everyMaterial(stage.scene)) {
      const base =
        material.type === "MeshStandardMaterial"
          ? ShaderLib.standard
          : ShaderLib.basic;
      const shader =
        material instanceof ShaderMaterial
          ? material
          : {
              fragmentShader: base.fragmentShader,
              uniforms: {},
              vertexShader: base.vertexShader,
            };
      if (!(material instanceof ShaderMaterial))
        material.onBeforeCompile(shader as never, null as never);
      const code = `${shader.vertexShader}\n${shader.fragmentShader}`;
      if (code === `${base.vertexShader}\n${base.fragmentShader}`) continue;
      own += 1;
      const asked = [...code.matchAll(/uniform\s+\w+\s+(u[A-Z]\w*)/gu)].map(
        ([, name]) => name,
      );
      const given: Record<string, { value?: unknown } | undefined> =
        shader.uniforms;
      for (const name of asked)
        expect(given[String(name)]?.value, name).toBeDefined();
      // What the first half hands on is what the second half takes.
      const varied = (half: string) =>
        [...half.matchAll(/varying\s+\w+\s+(v[A-Z]\w*)/gu)]
          .map(([, name]) => name)
          .filter((name) => !base.fragmentShader.includes(`${String(name)};`))
          .filter((name) => name !== "vNormal");
      for (const name of varied(shader.fragmentShader))
        expect(shader.vertexShader).toMatch(
          new RegExp(`${String(name)}\\s*=`, "u"),
        );
      // Nothing under nought may be raised to a power: on some phones that is a black square.
      for (const [, base_] of shader.fragmentShader.matchAll(
        /\bpow\(\s*([a-z]\w*)\s*[-(]/gu,
      ))
        expect(["abs", "clamp", "max", "vec3"]).toContain(base_);
    }
    expect(own).toBeGreaterThan(12);
  });

  it("change with the place, and there is one for each round", () => {
    expect(places).toHaveLength(3);
    const { screen, stage } = open();
    const before = stage.moon.color.getHex();
    screen.warm();
    expect(stage.moon.color.getHex()).toBe(before);
  });
});

describe("a hero's portrait", () => {
  it("is painted for each hero at one size, and the stage goes back to its own", () => {
    const { renderer, screen } = open();
    const pen = recorder();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      pen.context as never,
    );
    screen.begin(0);
    leads.forEach((_, lead) => {
      const picture = screen.portrait(lead);
      expect(picture?.width).toBe(portraitSize.wide);
      expect(picture?.height).toBe(portraitSize.high);
    });
    expect(pen.named("drawImage")).toHaveLength(leads.length);
    expect(renderer.setSize.mock.lastCall?.[0]).not.toBe(portraitSize.wide);
    expect(faceOn.y).toBeLessThan(0.5);
    vi.restoreAllMocks();
    expect(open().screen.portrait(0)).toBeNull();
  });

  it("knows where on the picture a place is", () => {
    const { screen, stage } = open();
    screen.select(0);
    screen.show(1 / 60, null);
    const ahead = stage.camera.getWorldDirection(new Vector3());
    const point = ahead.multiplyScalar(9).add(stage.camera.position);
    const seen = screen.onPicture(point.x, point.y, point.z);
    expect(seen.ahead).toBe(true);
    expect(seen.x).toBeCloseTo(0.5, 1);
    expect(seen.y).toBeCloseTo(0.5, 1);
  });
});
