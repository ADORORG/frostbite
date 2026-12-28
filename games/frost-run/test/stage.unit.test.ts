// @vitest-environment jsdom
import { Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";

import {
  buildStage,
  createStage,
  drawsInSoftware,
  rendererName,
  softwarePixels,
} from "../src/screen/stage.ts";
import { fakeRenderer, fakeStage } from "./support/view.ts";

describe("the stage", () => {
  it("is not made where the browser has no WebGL 2", () => {
    expect(createStage(document.createElement("canvas"), false)).toBeNull();
  });

  it("starts a step down on a phone, takes the quality a page asks for, and steps down and back up by how long frames take", () => {
    expect(fakeStage(true).stage.quality().level).toBe(2);
    expect(fakeStage(false, "?quality=1").stage.quality().level).toBe(1);
    expect(fakeStage(false, "?quality=9").stage.quality().level).toBe(3);
    const { renderer, stage } = fakeStage();
    const seen: number[] = [];
    stage.onQuality((quality) => seen.push(quality.level));
    for (let frame = 0; frame < 400; frame += 1) stage.frameTook(80);
    expect(stage.quality().level).toBe(0);
    expect(renderer.shadowMap.enabled).toBe(false);
    // Eight quick seconds a step: three steps back up take a little over twenty-four.
    for (let frame = 0; frame < 7000; frame += 1) stage.frameTook(4);
    expect(stage.quality().level).toBe(3);
    expect(seen[0]).toBe(3);
    expect(seen).toContain(0);
    const phone = fakeStage(true).stage;
    for (let frame = 0; frame < 9000; frame += 1) phone.frameTook(4);
    expect(phone.quality().level).toBe(2);
    // Slowness is counted in time, not in frames: a few frames of a second each are enough to step down.
    const slowOne = fakeStage().stage;
    for (let frame = 0; frame < 6; frame += 1) slowOne.frameTook(1000);
    expect(slowOne.quality().level).toBe(2);
    stage.aim(new Vector3(2, 0, 3));
    expect(stage.moon.target.position.x).toBe(2);
    stage.render();
    expect(renderer.render).toHaveBeenCalledOnce();
  });
});

describe("a screen drawn without a graphics chip", () => {
  it("is told by the name the browser gives its renderer", () => {
    expect(
      drawsInSoftware(
        "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
      ),
    ).toBe(true);
    expect(drawsInSoftware("llvmpipe (LLVM 15.0.7, 256 bits)")).toBe(true);
    expect(drawsInSoftware("Microsoft Basic Render Driver")).toBe(true);
    expect(
      drawsInSoftware(
        "ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)",
      ),
    ).toBe(false);
    expect(drawsInSoftware("Adreno (TM) 640")).toBe(false);
    expect(drawsInSoftware("")).toBe(false);
    // The unmasked name where the browser gives it, else the plain one.
    const unmasked = 0x9246;
    const plain = 0x1f01;
    const names = new Map([
      [unmasked, "SwiftShader Device"],
      [plain, "WebKit WebGL"],
    ]);
    const read = (which: number): unknown => names.get(which);
    expect(
      rendererName({
        RENDERER: plain,
        getExtension: () => ({
          UNMASKED_RENDERER_WEBGL: unmasked,
          UNMASKED_VENDOR_WEBGL: 0x9245,
        }),
        getParameter: read,
      }),
    ).toBe("SwiftShader Device");
    expect(
      rendererName({
        RENDERER: plain,
        getExtension: () => null,
        getParameter: read,
      }),
    ).toBe("WebKit WebGL");
    expect(
      rendererName({
        RENDERER: plain,
        getExtension: () => null,
        getParameter: () => 7,
      }),
    ).toBe("");
  });

  it("starts the stage at its lowest step, unless the page asks for one", () => {
    expect(
      buildStage(fakeRenderer().stand, false, "", true).quality().level,
    ).toBe(0);
    expect(
      buildStage(fakeRenderer().stand, true, "", true).quality().level,
    ).toBe(0);
    expect(
      buildStage(fakeRenderer().stand, false, "?quality=2", true).quality()
        .level,
    ).toBe(2);
    expect(
      buildStage(fakeRenderer().stand, false, "", false).quality().level,
    ).toBe(3);
  });
});

describe("the size of the picture", () => {
  const ratioAt = (ask: string, software: boolean): number => {
    const { stand } = fakeRenderer();
    const box = document.createElement("div");
    Object.defineProperties(box, {
      clientHeight: { value: 713 },
      clientWidth: { value: 1_574 },
    });
    box.append(stand.domElement);
    const ratio = vi.mocked(stand.setPixelRatio);
    buildStage(stand, false, ask, software);
    return ratio.mock.lastCall?.[0] ?? Number.NaN;
  };

  it("is capped where it is drawn in software, and only there", () => {
    const pixels = 1_574 * 713 * ratioAt("", true) ** 2;
    expect(pixels).toBeLessThanOrEqual(softwarePixels + 1);
    expect(ratioAt("", false)).toBe(1);
    // A page that asks for a quality gets all of it.
    expect(ratioAt("?quality=0", true)).toBe(0.85);
  });
});
