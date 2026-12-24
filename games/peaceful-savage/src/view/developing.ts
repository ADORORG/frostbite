import {
  DataUtils,
  HalfFloatType,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";

import type { Picture } from "./glow.ts";

// Pictures taken aside from the screen, for cards, the backpack and the frames on the wall: read back as light and developed as film is.
// Film's own curve (the one the renderer uses), for the picture is read back before the renderer has applied it.
const exposure = 1.45 / 0.6;
export function filmed(red: number, green: number, blue: number): number[] {
  const [r, g, b] = [red * exposure, green * exposure, blue * exposure];
  const curve = (v: number): number =>
    (v * (v + 0.0245786) - 0.000090537) /
    (v * (0.983729 * v + 0.432951) + 0.238081);
  const x = curve(0.59719 * r + 0.35458 * g + 0.04823 * b);
  const y = curve(0.076 * r + 0.90834 * g + 0.01566 * b);
  const z = curve(0.0284 * r + 0.13383 * g + 0.83777 * b);
  return [
    1.60475 * x - 0.53108 * y - 0.07367 * z,
    -0.10208 * x + 1.10813 * y - 0.00605 * z,
    -0.00327 * x - 0.07276 * y + 1.07602 * z,
  ].map((v) => {
    const held = Math.min(1, Math.max(0, v));
    return held <= 0.0031308 ? held * 12.92 : 1.055 * held ** (1 / 2.4) - 0.055;
  });
}

// The rows come back from the bottom up, their light in half-size numbers and multiplied by how solid each dot is.
export function developed(
  read: Uint16Array,
  size: number,
  into: Uint8ClampedArray,
): void {
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const from = ((size - 1 - y) * size + x) * 4;
      const to = (y * size + x) * 4;
      const solid = Math.min(1, DataUtils.fromHalfFloat(read[from + 3] ?? 0));
      if (solid < 0.004) continue;
      const light = [0, 1, 2].map(
        (k) => DataUtils.fromHalfFloat(read[from + k] ?? 0) / solid,
      );
      const seen = filmed(light[0] ?? 0, light[1] ?? 0, light[2] ?? 0);
      for (const k of [0, 1, 2]) into[to + k] = (seen[k] ?? 0) * 255;
      into[to + 3] = solid * 255;
    }
}

// A small picture of anything, on nothing: drawn aside, read back and developed.
export function pictured(
  renderer: WebGLRenderer,
  other: Picture,
  size: number,
): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  if (pen === null) return null;
  const target = new WebGLRenderTarget(size, size, {
    samples: 4,
    type: HalfFloatType,
  });
  const read = new Uint16Array(size * size * 4);
  const clear = renderer.getClearAlpha();
  try {
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(other.scene, other.camera);
    renderer.readRenderTargetPixels(target, 0, 0, size, size, read);
    const picture = pen.createImageData(size, size);
    developed(read, size, picture.data);
    pen.putImageData(picture, 0, 0);
    return canvas;
  } catch {
    return null;
  } finally {
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(clear);
    target.dispose();
  }
}
