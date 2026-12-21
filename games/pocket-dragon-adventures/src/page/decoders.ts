import { potions } from "../rules/level.ts";
import { holds, relicSpots } from "../rules/relics.ts";
import { scrolls, wallsStanding } from "../rules/secrets.ts";
import { has } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";

// What the three decoding relics add to the round map: the Glyph Lens every relic not yet found (gold diamonds, and at the rim a pointer
// to the nearest one when it is off the map); the Star Chart the cracked walls still standing (amber bars); the Echo Shell the potions
// (red) and clue scrolls (cream) still to find.
export function drawDecoders(
  context: CanvasRenderingContext2D,
  state: PlayState,
  size: number,
  scale: number,
): void {
  const half = size / 2;
  const toX = (x: number): number => half + (x - state.x) * scale;
  const toY = (z: number): number => half + (z - state.z) * scale;
  const mark = (
    x: number,
    z: number,
    radius: number,
    colour: string,
    diamond = false,
  ): void => {
    context.fillStyle = colour;
    context.beginPath();
    if (diamond) {
      context.moveTo(toX(x), toY(z) - radius);
      context.lineTo(toX(x) + radius, toY(z));
      context.lineTo(toX(x), toY(z) + radius);
      context.lineTo(toX(x) - radius, toY(z));
      context.closePath();
    } else context.arc(toX(x), toY(z), radius, 0, Math.PI * 2);
    context.fill();
  };
  if (holds(state, "shell")) {
    potions.forEach((point, index) => {
      if (!has(state.found, index))
        mark(point.x, point.z, size / 45, "#ff4a5a");
    });
    scrolls.forEach((point, index) => {
      if (!has(state.scrolls, index))
        mark(point.x, point.z, size / 45, "#fff0c8");
    });
  }
  if (holds(state, "chart"))
    for (const wall of wallsStanding(state)) {
      context.fillStyle = "#ffb04a";
      context.fillRect(
        toX(wall.x0),
        toY(wall.z0),
        Math.max(2, (wall.x1 - wall.x0) * scale),
        Math.max(2, (wall.z1 - wall.z0) * scale),
      );
    }
  if (!holds(state, "lens")) return;
  const left = relicSpots.filter((_, index) => !has(state.relics, index));
  for (const point of left) mark(point.x, point.z, size / 32, "#ffcf6a", true);
  const away = (point: { x: number; z: number }): number =>
    Math.hypot(point.x - state.x, point.z - state.z);
  const target = left.reduce<{ x: number; z: number } | null>(
    (near, point) => (near === null || away(point) < away(near) ? point : near),
    null,
  );
  if (target === null || away(target) * scale < half * 0.9) return;
  const angle = Math.atan2(target.z - state.z, target.x - state.x);
  const rim = half - size / 14;
  context.save();
  context.translate(half + Math.cos(angle) * rim, half + Math.sin(angle) * rim);
  context.rotate(angle);
  context.fillStyle = "#ffcf6a";
  context.beginPath();
  context.moveTo(size / 18, 0);
  context.lineTo(-size / 30, size / 30);
  context.lineTo(-size / 30, -size / 30);
  context.closePath();
  context.fill();
  context.restore();
}
