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
import {
  neutral,
  pawFL,
  pawFR,
  pawHL,
  pawHR,
  type Stance,
} from "./beast/stance.ts";
import type { DragonId } from "./dragons/catalog.ts";
import { type DragonModel, loadDragon } from "./dragons/load.ts";
import type { Choice } from "./hero.ts";

// The dragon's face for the corner of the screen, painted from the model itself in its outfit: its whole head (horns, ears and all) and
// the top of its chest, a little turned, lit warm from the front with a cool rim behind, drawn into a small picture off screen and
// handed to the page as pixels.
export const portraitSize = 112;
// And the whole of it, for its cards: up on its haunches, wings out, roaring with joy.
export const figureSize = 760;

export function paintPortrait(
  renderer: WebGLRenderer,
  model: DragonModel,
  id: DragonId,
  outfit: OutfitId,
  whole = false,
): ImageData | null {
  const size = whole ? figureSize : portraitSize;
  const rig = buildBeast(model, id, "hero", 1, outfit);
  const scene = new Scene();
  scene.add(rig.root);
  scene.add(new HemisphereLight("#ffe6c8", "#3a2a20", whole ? 2.9 : 1.6));
  const key = new DirectionalLight("#ffd9a8", whole ? 4.4 : 2.6);
  key.position.set(0.6, 1.4, 1.6);
  const rim = new DirectionalLight(
    whole ? "#ffb060" : "#7fe0ff",
    whole ? 5 : 2.4,
  );
  rim.position.set(-1.2, 1.2, -1.4);
  scene.add(key, rim);
  applyStance(rig, whole ? proud() : facing(), 0);
  // Frame everything above the neck's base (or all of it), with a little room round it.
  rig.root.updateMatrixWorld(true);
  rig.outfit?.update(0.016, 0);
  const box = new Box3().setFromObject(rig.root, whole);
  const neck = rig.bones.neck.getWorldPosition(new Vector3());
  const top = box.max.y;
  const bottom = whole ? box.min.y : neck.y - 0.05;
  const middle = new Vector3(
    0,
    (top + bottom) / 2,
    neck.z + (whole ? 0 : 0.08),
  );
  const span = Math.max(
    (top - bottom) * (whole ? 1.06 : 1.18),
    whole ? (box.max.x - box.min.x) * 1.02 : 0,
  );
  const camera = new PerspectiveCamera(22, 1, 0.01, 10);
  const away = span / 2 / Math.tan((22 * Math.PI) / 360);
  camera.position
    .copy(middle)
    .add(
      new Vector3(0.28, whole ? 0.04 : 0.06, 1)
        .normalize()
        .multiplyScalar(away),
    );
  camera.lookAt(middle);
  const target = new WebGLRenderTarget(size, size, {
    samples: 4,
  });
  target.texture.colorSpace = SRGBColorSpace;
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.setRenderTarget(before);
  const pixels = new Uint8ClampedArray(size * size * 4);
  renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
  target.dispose();
  rig.dispose();
  // The picture comes back bottom row first.
  const image = new ImageData(size, size);
  const row = size * 4;
  for (let y = 0; y < size; y += 1)
    image.data.set(
      pixels.subarray((size - 1 - y) * row, (size - y) * row),
      y * row,
    );
  return image;
}

function facing(): Stance {
  const stance = neutral();
  stance.headYaw = 0.32;
  stance.head = 0.06;
  stance.lids = -0.15;
  stance.ears = 0.3;
  return stance;
}
function proud(): Stance {
  const stance = neutral();
  stance.rear = 0.9;
  stance.arch = 0.14;
  // Its face to whoever is looking.
  stance.neck = -0.46;
  stance.head = -0.42;
  stance.headYaw = 0.16;
  stance.headRoll = 0.08;
  stance.jaw = 0.5;
  stance.lids = -0.5;
  stance.ears = 0.9;
  stance.wings = 1.1;
  stance.flap = 0.25;
  stance.tailLift = 0.7;
  stance.tailSwing = 0.8;
  stance.tailCurl = 0.3;
  stance.breath = 0.8;
  for (const index of [pawHL, pawHR]) {
    const paw = stance.paws[index];
    if (paw !== undefined) paw.z = 0.08;
  }
  // One paw up in the air, and the other on its hip.
  Object.assign(stance.paws[pawFL], {
    free: 1,
    pitch: -1.2,
    x: 0.1,
    y: 0.27,
    z: 0.1,
  });
  Object.assign(stance.paws[pawFR], {
    free: 1,
    pitch: 0.2,
    x: 0.05,
    y: 0.02,
    z: 0.1,
  });
  return stance;
}

export interface Face {
  now(): ImageData | null;
  paint(): void;
  // The whole of a dragon in an outfit, for a card of it.
  figure(choice: Choice): Promise<ImageData | null>;
}

// The face in the corner of the screen: painted again, once its model is read, whenever another dragon leads.
export function createFace(
  renderer: WebGLRenderer,
  leading: () => Choice,
): Face {
  let face: ImageData | null = null;
  const drawn = async (
    { dragon, outfit }: Choice,
    whole: boolean,
  ): Promise<ImageData | null> => {
    const model = await loadDragon(dragon);
    try {
      return paintPortrait(renderer, model, dragon, outfit, whole);
    } catch {
      return null;
    }
  };
  const paint = (): void => {
    const choice = leading();
    void drawn(choice, false).then((painted) => {
      if (leading() === choice) face = painted;
    });
  };
  paint();
  return {
    figure: (choice) => drawn(choice, true),
    now: () => face,
    paint,
  };
}
