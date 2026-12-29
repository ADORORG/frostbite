import {
  DataUtils,
  type Group,
  HalfFloatType,
  PerspectiveCamera,
  PointLight,
  Scene,
  type Texture,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";

import { roster } from "../roster/index.ts";
import { createAnimator } from "./body/animate.ts";
import { createBody } from "./body/build.ts";
import { at } from "./body/joints.ts";
import { addLights } from "./lights.ts";
import type { Quality } from "./quality.ts";

// A wrestler's face for the speaking box, taken once with the game's own camera on their own body, as they are dressed, in a booth with the
// stage's lights. (As many lights as everywhere else in the game, so none of their surfaces has to be made ready again for it.)

const size = 160;

// As much of a renderer as it takes.
export type Shooting = Pick<
  WebGLRenderer,
  "getRenderTarget" | "readRenderTargetPixels" | "render" | "setRenderTarget"
>;

export interface Booth {
  // Draws a wrestler's face onto a square of canvas.
  take(renderer: Shooting, fighter: number, into: HTMLCanvasElement): void;
}

// What the camera saw, as a screen shows it.
const onScreen = (light: number): number =>
  Math.round(255 * (1 - Math.exp(-1.25 * Math.max(0, light))) ** (1 / 2.2));

export function createBooth(
  quality: Quality,
  surroundings: Texture | null,
): Booth {
  const kept = new Map<number, ImageData>();
  const scene = new Scene();
  scene.environment = surroundings;
  addLights(scene, { ...quality, shadows: Math.min(512, quality.shadows) });
  scene.add(new PointLight("#ffffff", 0), new PointLight("#ffffff", 0));
  const camera = new PerspectiveCamera(24, 1, 0.1, 20);
  const target = new WebGLRenderTarget(size, size, {
    samples: quality.samples,
    type: HalfFloatType,
  });
  const photograph = (
    renderer: Shooting,
    group: Group,
    head: Vector3,
  ): ImageData => {
    scene.add(group);
    camera.position.set(head.x + 0.24, head.y + 0.06, head.z + 1.55);
    camera.lookAt(head.x, head.y + 0.07, head.z);
    const on = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    const raw = new Uint16Array(size * size * 4);
    renderer.readRenderTargetPixels(target, 0, 0, size, size, raw);
    renderer.setRenderTarget(on);
    scene.remove(group);
    const picture = new ImageData(size, size);
    for (let y = 0; y < size; y += 1)
      for (let x = 0; x < size; x += 1) {
        const from = ((size - 1 - y) * size + x) * 4;
        const to = (y * size + x) * 4;
        for (let c = 0; c < 3; c += 1)
          picture.data[to + c] = onScreen(
            DataUtils.fromHalfFloat(raw[from + c] ?? 0),
          );
        picture.data[to + 3] = 255;
      }
    return picture;
  };
  return {
    take(renderer, fighter, into) {
      const pen = into.getContext("2d");
      const wrestler = roster[fighter];
      if (pen === null || wrestler === undefined) return;
      let picture = kept.get(fighter);
      if (picture === undefined) {
        const body = createBody(wrestler, {
          amount: quality.amount,
          bling: 0,
          detail: 1.9,
        });
        const animator = createAnimator(body, fighter);
        // (Long enough standing for the pose and the look on their face to settle.)
        for (let n = 0; n < 20; n += 1)
          animator.update(
            0.1,
            { face: "proud", gait: 0, pose: "stand", speed: 0, stride: 0 },
            0,
            0,
            0.12,
            n * 0.1,
          );
        const head = new Vector3();
        body.group.updateMatrixWorld(true);
        body.bones[at("head")]?.getWorldPosition(head);
        picture = photograph(renderer, body.group, head);
        body.dispose();
        kept.set(fighter, picture);
      }
      pen.putImageData(picture, 0, 0);
    },
  };
}
