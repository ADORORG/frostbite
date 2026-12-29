import { type CanvasTexture, Group, Sprite, SpriteMaterial } from "three";

import { paintedTexture } from "./canvas.ts";

// Words over people's heads: a small round-cornered bubble with a tail, one line in it, that pops up as they begin and shrinks as they
// stop. A few are kept and lent to whoever is speaking near the player.

export interface Bubbles {
  readonly group: Group;
  // Says what is being said now, and over whom (where their head is); anything left out goes.
  say(
    lines: readonly {
      readonly id: number;
      readonly text: string;
      readonly x: number;
      readonly y: number;
      readonly z: number;
    }[],
    dt: number,
    eye: { readonly x: number; readonly y: number; readonly z: number },
  ): void;
}

const wide = 640;
const high = 132;

function paint(text: string): CanvasTexture | null {
  return paintedTexture(wide, high, (ink, w, h) => {
    ink.font = "600 34px 'Trebuchet MS', 'Segoe UI', sans-serif";
    ink.textAlign = "center";
    ink.textBaseline = "middle";
    const box = Math.min(w - 12, ink.measureText(text).width + 56);
    const left = (w - box) / 2;
    const tall = h - 34;
    ink.fillStyle = "rgba(20, 12, 34, 0.86)";
    ink.beginPath();
    ink.roundRect(left, 4, box, tall, 30);
    ink.fill();
    ink.beginPath();
    ink.moveTo(w / 2 - 16, tall);
    ink.lineTo(w / 2 + 16, tall);
    ink.lineTo(w / 2, h - 2);
    ink.closePath();
    ink.fill();
    ink.fillStyle = "#fdf4df";
    ink.fillText(text, w / 2, 4 + tall / 2, w - 60);
  });
}

export function createBubbles(many: number): Bubbles {
  const group = new Group();
  group.name = "bubbles";
  const kept = Array.from({ length: many }, () => {
    const sprite = new Sprite(
      new SpriteMaterial({ depthWrite: false, fog: false, transparent: true }),
    );
    sprite.center.set(0.5, 0);
    sprite.visible = false;
    sprite.renderOrder = 20;
    group.add(sprite);
    return { id: -1, size: 0, sprite, text: "" };
  });
  return {
    group,
    say(lines, dt, eye) {
      const now = lines.slice(0, many);
      for (const one of kept)
        if (!now.some((line) => line.id === one.id && line.text === one.text)) {
          one.size = Math.max(0, one.size - dt * 7);
          if (one.size === 0) one.id = -1;
        }
      for (const line of now) {
        const one =
          kept.find((it) => it.id === line.id) ??
          kept.find((it) => it.id === -1);
        if (one === undefined) continue;
        if (one.id !== line.id || (one.text !== line.text && one.size === 0)) {
          one.id = line.id;
          one.text = line.text;
          one.size = 0;
          one.sprite.material.map?.dispose();
          one.sprite.material.map = paint(line.text);
          one.sprite.material.needsUpdate = true;
        }
        if (one.text === line.text) one.size = Math.min(1, one.size + dt * 6);
        one.sprite.position.set(line.x, line.y, line.z);
      }
      for (const { size, sprite } of kept) {
        sprite.visible = size > 0.02 && sprite.material.map !== null;
        const swell = size * (1 + 0.18 * Math.sin(size * Math.PI));
        // As big to read near as far, within reason: words by the camera are no wall of black.
        const far = Math.hypot(
          sprite.position.x - eye.x,
          sprite.position.y - eye.y,
          sprite.position.z - eye.z,
        );
        const across = Math.min(2.3, 0.5 + far * 0.2) * swell;
        sprite.scale.set(across, across * (high / wide), 1);
      }
    },
  };
}
