import { CanvasTexture, NearestFilter, SRGBColorSpace } from "three";

import { makeCanvas } from "./canvas.ts";
import { scene } from "./vhs-scenes.ts";

// TAPE-369: a ghosted, pixelated VHS loop that plays on every TV in the game, the home sets, the shop windows in town and the arena's
// big screens between headlines. A little runner in neon on a synthwave grid (the phantom), two of them trading blows (the ring clash),
// or a hover-car over a scrolling city (static city), drawn small, smeared into ghost trails, split into colour fringes, torn by
// tracking bands and speckled with tape noise. A tracking burst glitches it hard for a moment.

export const tapeScenes = [
  "PHANTOM RUNNER",
  "RING CLASH 369",
  "STATIC CITY",
] as const;

export interface Tape {
  readonly texture: CanvasTexture | null;
  update(dt: number): void;
  burst(): void;
}

const timecode = (seconds: number): string => {
  const frames = Math.floor(seconds * 30);
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${pad(Math.floor(frames / 108_000) % 24)}:${pad(Math.floor(frames / 1_800) % 60)}:${pad(Math.floor(frames / 30) % 60)}:${pad(frames % 30)}`;
};

export function createTape(which: number, width = 320, height = 240): Tape {
  const main = makeCanvas(width, height);
  const low = makeCanvas(Math.floor(width / 3), Math.floor(height / 3));
  const ghost = makeCanvas(Math.floor(width / 3), Math.floor(height / 3));
  const texture = main === null ? null : new CanvasTexture(main.canvas);
  if (texture !== null) {
    texture.colorSpace = SRGBColorSpace;
    texture.magFilter = NearestFilter;
  }
  let time = 0;
  let pulse = 0;
  let since = 1;
  const composite = (): void => {
    if (main === null || low === null || ghost === null) return;
    const { canvas: lowCanvas, ink: g } = low;
    const w = lowCanvas.width;
    const h = lowCanvas.height;
    scene(g, w, h, time, which);
    ghost.ink.globalCompositeOperation = "destination-out";
    ghost.ink.fillStyle = "rgba(0, 0, 0, 0.22)";
    ghost.ink.fillRect(0, 0, w, h);
    ghost.ink.globalCompositeOperation = "lighter";
    ghost.ink.globalAlpha = 0.52;
    ghost.ink.drawImage(lowCanvas, -2, 0);
    ghost.ink.drawImage(lowCanvas, 2, 0);
    ghost.ink.globalAlpha = 1;
    ghost.ink.globalCompositeOperation = "source-over";
    g.globalCompositeOperation = "screen";
    g.globalAlpha = 0.68;
    g.drawImage(ghost.canvas, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    const out = main.ink;
    out.imageSmoothingEnabled = false;
    out.drawImage(lowCanvas, 0, 0, width, height);
    const shift = 4 + pulse * 14;
    out.globalCompositeOperation = "screen";
    out.globalAlpha = 0.36;
    out.drawImage(lowCanvas, -shift, 0, width, height);
    out.drawImage(lowCanvas, shift, 0, width, height);
    out.globalCompositeOperation = "source-over";
    out.globalAlpha = 1;
    const bands = 11 + Math.floor(pulse * 12);
    for (let band = 0; band < bands; band += 1) {
      const seed = Math.sin(time * 47.3 + band * 19.7) * 43_758.5453;
      const r = seed - Math.floor(seed);
      if (r >= 0.16 + pulse * 0.6) continue;
      const y = Math.floor(r * height);
      const tall = Math.max(2, Math.floor((1 + r * 6) * 0.85));
      out.drawImage(
        main.canvas,
        0,
        y,
        width,
        tall,
        Math.floor((r - 0.5) * (6 + 42 * pulse)),
        y,
        width,
        tall,
      );
    }
    const barY = Math.floor(((time * 58 + pulse * 140) % (height + 36)) - 18);
    const bar = out.createLinearGradient(0, barY, 0, barY + 12);
    bar.addColorStop(0, "rgba(255, 255, 255, 0)");
    bar.addColorStop(
      0.5,
      `rgba(255, 255, 255, ${String(0.08 + pulse * 0.22)})`,
    );
    bar.addColorStop(1, "rgba(255, 255, 255, 0)");
    out.fillStyle = bar;
    out.fillRect(0, barY, width, 12);
    for (let speck = 0; speck < 100; speck += 1) {
      out.fillStyle =
        speck % 2 === 0 ? "rgba(255,255,255,0.28)" : "rgba(56,248,255,0.18)";
      out.fillRect(
        Math.floor(Math.random() * width),
        Math.floor(Math.random() * height),
        speck % 5 === 0 ? 3 : 1,
        1,
      );
    }
    out.font = "bold 13px monospace";
    out.textAlign = "left";
    out.fillStyle =
      Math.floor(time * 1.8) % 2 === 0 ? "#ff4b6e" : "rgba(255, 75, 110, 0.2)";
    out.fillText("● SP // TAPE-369", 12, 20);
    out.fillStyle = "#38f8ff";
    out.fillText(tapeScenes[which] ?? "", 12, 36);
    out.textAlign = "right";
    out.fillText(timecode(time), width - 12, 20);
  };
  return {
    burst() {
      pulse = 1;
    },
    texture,
    update(dt) {
      time += dt;
      pulse = Math.max(0, pulse - dt * 1.85);
      since += dt;
      // A tape moves at fifteen frames a second.
      if (since < 1 / 15 || texture === null) return;
      since = 0;
      composite();
      texture.needsUpdate = true;
    },
  };
}
