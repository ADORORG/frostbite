import {
  DirectionalLight,
  type Group,
  HemisphereLight,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";

import { applyStance } from "./beast/pose.ts";
import { buildBeast } from "./beast/rig.ts";
import { neutral } from "./beast/stance.ts";

// The dragon's face for the corner of the screen, painted once from the model itself: its head a little turned, lit warm from the front
// with a cool rim behind, drawn into a small picture off screen and handed to the page as pixels.
export const portraitSize = 112;

export function paintPortrait(
  renderer: WebGLRenderer,
  template: Group,
): ImageData | null {
  const rig = buildBeast(template, "hero", 1);
  const scene = new Scene();
  scene.add(rig.root);
  scene.add(new HemisphereLight("#ffe6c8", "#3a2a20", 1.6));
  const key = new DirectionalLight("#ffd9a8", 2.6);
  key.position.set(0.6, 1.4, 1.6);
  const rim = new DirectionalLight("#7fe0ff", 2.4);
  rim.position.set(-1.2, 1.2, -1.4);
  scene.add(key, rim);
  const stance = neutral();
  stance.headYaw = 0.32;
  stance.head = 0.06;
  stance.lids = -0.15;
  stance.ears = 0.3;
  applyStance(rig, stance, 0);
  const camera = new PerspectiveCamera(24, 1, 0.01, 10);
  camera.position.set(0.32, 0.86, 1.18);
  camera.lookAt(0.06, 0.66, 0.3);
  const target = new WebGLRenderTarget(portraitSize, portraitSize, {
    samples: 4,
  });
  target.texture.colorSpace = SRGBColorSpace;
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.setRenderTarget(before);
  const pixels = new Uint8ClampedArray(portraitSize * portraitSize * 4);
  renderer.readRenderTargetPixels(
    target,
    0,
    0,
    portraitSize,
    portraitSize,
    pixels,
  );
  target.dispose();
  rig.dispose();
  // The picture comes back bottom row first.
  const image = new ImageData(portraitSize, portraitSize);
  const row = portraitSize * 4;
  for (let y = 0; y < portraitSize; y += 1)
    image.data.set(
      pixels.subarray((portraitSize - 1 - y) * row, (portraitSize - y) * row),
      y * row,
    );
  return image;
}
