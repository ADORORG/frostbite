import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { frameSeconds, longestFrame } from "../src/pace.ts";
import { createRig } from "../src/view/camera.ts";

// The first frame a quick browser draws may be stamped seconds before the page had finished starting. (It happened: the camera was thrown
// out of the world by it, and every player on a fast machine saw an empty picture with the page's panels over it.)

describe("the length of a frame", () => {
  it("is never under nothing nor over a twentieth of a second, whatever the clock says", () => {
    expect(frameSeconds(1_016, 1_000)).toBeCloseTo(0.016);
    expect(frameSeconds(1_000, 1_000)).toBe(0);
    expect(frameSeconds(0, 2_500)).toBe(0);
    expect(frameSeconds(60_000, 1_000)).toBe(longestFrame);
    expect(frameSeconds(Number.NaN, 1_000)).toBe(0);
  });

  it("cannot lose the camera, even let through as it is", () => {
    for (const first of [-2.5, -0.01, 0, Number.NaN]) {
      const camera = new PerspectiveCamera();
      const rig = createRig(camera);
      const from = new Vector3(0, 3, 20);
      const shot = { from, kind: "fly", look: new Vector3(0, 5, 0) } as const;
      rig.frame(first, shot, [], 0);
      rig.frame(1 / 120, shot, [], 0.01);
      rig.frame(1 / 120, shot, [], 0.02);
      expect(camera.position.distanceTo(from)).toBeLessThan(0.1);
      expect(camera.fov).toBeGreaterThan(20);
    }
  });
});
