import {
  Box3,
  DirectionalLight,
  HemisphereLight,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  type WebGLRenderer,
  Vector3,
  WebGLRenderTarget,
} from "three";

import type { OutfitId } from "./beast/outfit.ts";
import { applyStance } from "./beast/pose.ts";
import { buildBeast } from "./beast/rig.ts";
import { neutral } from "./beast/stance.ts";
import type { DragonId } from "./dragons/catalog.ts";
import { type DragonModel, loadDragon } from "./dragons/load.ts";
import type { Choice } from "./hero.ts";

// The dragon's face for the corner of the screen, painted from the model itself in its outfit: its whole head (horns, ears and all) and
// the top of its chest, a little turned, lit warm from the front with a cool rim behind, drawn into a small picture off screen and
// handed to the page as pixels.
export const portraitSize = 112;

export function paintPortrait(
  renderer: WebGLRenderer,
  model: DragonModel,
  id: DragonId,
  outfit: OutfitId,
): ImageData | null {
  const rig = buildBeast(model, id, "hero", 1, outfit);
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
  // Frame everything above the neck's base, with a little room round it.
  rig.root.updateMatrixWorld(true);
  const box = new Box3().setFromObject(rig.root);
  const neck = rig.bones.neck.getWorldPosition(new Vector3());
  const top = box.max.y;
  const bottom = neck.y - 0.05;
  const middle = new Vector3(0, (top + bottom) / 2, neck.z + 0.08);
  const span = (top - bottom) * 1.18;
  const camera = new PerspectiveCamera(22, 1, 0.01, 10);
  const away = span / 2 / Math.tan((22 * Math.PI) / 360);
  camera.position
    .copy(middle)
    .add(new Vector3(0.28, 0.06, 1).normalize().multiplyScalar(away));
  camera.lookAt(middle);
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

// The face in the corner of the screen: painted again, once its model is read, whenever another dragon leads.
export function createFace(
  renderer: WebGLRenderer,
  leading: () => Choice,
): { now(): ImageData | null; paint(): void } {
  let face: ImageData | null = null;
  const paint = (): void => {
    const choice = leading();
    void loadDragon(choice.dragon).then((model) => {
      if (leading() !== choice) return;
      try {
        face = paintPortrait(renderer, model, choice.dragon, choice.outfit);
      } catch {
        face = null;
      }
    });
  };
  paint();
  return { now: () => face, paint };
}
