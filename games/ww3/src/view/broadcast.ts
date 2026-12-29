import {
  PerspectiveCamera,
  Vector3,
  WebGLRenderTarget,
  type Scene,
  type WebGLRenderer,
} from "three";

import type { Screens } from "./arena/screens.ts";

// The live picture on the big middle screen: a second camera across the arena from the hard camera, drawn small into a texture every
// third frame while a match is on (and only on hardware that has the headroom).

export interface Broadcast {
  render(renderer: WebGLRenderer, around: readonly Vector3[]): void;
}

export function createBroadcast(scene: Scene, screens: Screens): Broadcast {
  const camera = new PerspectiveCamera(30, 16 / 9, 0.1, 200);
  let target: WebGLRenderTarget | null = null;
  let frames = 0;
  return {
    render(renderer, around) {
      frames += 1;
      if (frames % 3 !== 0) return;
      target ??= new WebGLRenderTarget(384, 216);
      const centre = around
        .reduce((sum, point) => sum.clone().add(point), new Vector3())
        .divideScalar(Math.max(1, around.length));
      camera.position.set(centre.x - 5, 3.4, centre.z - 7);
      camera.lookAt(centre.x, 0.9, centre.z);
      screens.group.visible = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      screens.group.visible = true;
      screens.middle({ kind: "live", texture: target.texture });
    },
  };
}
