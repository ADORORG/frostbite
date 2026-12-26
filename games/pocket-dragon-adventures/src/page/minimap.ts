import { lastFew, shardHere } from "../hunting.ts";
import { full } from "../rules/constants.ts";
import {
  braziers,
  eggs,
  incubator,
  roomIds,
  rooms,
  runeStones,
  shards,
} from "../rules/level.ts";
import type { Box } from "../rules/geometry.ts";
import { has } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import { chartOf } from "../screen/chart.ts";
import { drawDecoders } from "./decoders.ts";

// The round map in the screen's corner: the halls round the dragon, north up, as pale stone on the dark; the dragon an arrow at the middle
// pointing the way it faces; the eggs still to find in their neon colours, the rune stones cyan (gold once read), the braziers orange once
// lit, the shards as specks; what the decoding relics show; the incubator once outside; and, as the Depths come down, the collapse's front in red. Thirty-two metres
// across.
export const mapMetres = 32;

const eggColours = ["#a65cff", "#40e8ff", "#ff4fb8"] as const;

export function drawMinimap(
  context: CanvasRenderingContext2D,
  state: PlayState,
  size: number,
): void {
  const half = size / 2;
  // Away from the Depths, the chart of wherever the dragon is.
  const chart = chartOf(state);
  const scale = size / (mapMetres * 1000 * (chart?.wide ?? 1));
  const toX = (x: number): number => half + (x - state.x) * scale;
  const toY = (z: number): number => half + (z - state.z) * scale;
  context.clearRect(0, 0, size, size);
  context.save();
  context.beginPath();
  context.arc(half, half, half - 1, 0, Math.PI * 2);
  context.clip();
  context.fillStyle = "rgba(6, 14, 16, 0.82)";
  context.fillRect(0, 0, size, size);
  context.fillStyle = "rgba(170, 196, 190, 0.34)";
  const ground = (floor: Box): void =>
    context.fillRect(
      toX(floor.x0),
      toY(floor.z0),
      (floor.x1 - floor.x0) * scale,
      (floor.z1 - floor.z0) * scale,
    );
  const dot = (x: number, z: number, radius: number, colour: string): void => {
    context.fillStyle = colour;
    context.beginPath();
    context.arc(toX(x), toY(z), radius, 0, Math.PI * 2);
    context.fill();
  };
  if (chart === null) {
    drawDepths(context, state, size, scale, ground, dot);
  } else {
    chart.floors.forEach(ground);
    context.fillStyle = "rgba(6, 14, 16, 0.6)";
    chart.solids.forEach(ground);
    for (const { big, colour, x, z } of chart.dots)
      dot(x, z, (size / 90) * big, colour);
  }
  // The dragon: an arrow pointing the way it faces (heading 0 is north, round clockwise).
  const turn = (state.facing * Math.PI) / 8;
  context.translate(half, half);
  context.rotate(turn);
  context.fillStyle = state.health < full / 4 ? "#ff5a4a" : "#ffd27a";
  context.beginPath();
  context.moveTo(0, -size / 14);
  context.lineTo(size / 22, size / 20);
  context.lineTo(0, size / 40);
  context.lineTo(-size / 22, size / 20);
  context.closePath();
  context.fill();
  context.restore();
  context.strokeStyle = "rgba(255, 210, 122, 0.7)";
  context.lineWidth = 2;
  context.beginPath();
  context.arc(half, half, half - 1.5, 0, Math.PI * 2);
  context.stroke();
}

// The halls of the Depths and all there is still to find in them.
function drawDepths(
  context: CanvasRenderingContext2D,
  state: PlayState,
  size: number,
  scale: number,
  ground: (floor: Box) => void,
  dot: (x: number, z: number, radius: number, colour: string) => void,
): void {
  for (const id of roomIds) if (id !== "outside") ground(rooms[id]);
  const few = lastFew(state);
  shards.forEach((point, index) => {
    if (has(state.shards, index)) return;
    // The last few are big, and beat.
    const last = few && shardHere(state, index);
    const beat = 1 + 0.3 * Math.sin(state.tick * 0.12);
    if (last)
      dot(point.x, point.z, (size / 30) * beat, "rgb(255 255 255 / 0.4)");
    dot(point.x, point.z, size / (last ? 48 : 80), "#9fe8ff");
  });
  braziers.forEach((point, index) => {
    if (has(state.lit, index)) dot(point.x, point.z, size / 50, "#ff9a3c");
  });
  runeStones.forEach((point, index) => {
    dot(
      point.x,
      point.z,
      size / 40,
      has(state.read, index) ? "#ffbe4a" : "#46e6ff",
    );
  });
  eggs.forEach((point, index) => {
    if (!has(state.eggs, index))
      dot(point.x, point.z, size / 34, eggColours[index] ?? "#ffffff");
  });
  drawDecoders(context, state, size, scale);
  if (state.phase === "out" || state.phase === "hatching")
    dot(incubator.x, incubator.z, size / 30, "#3cff7a");
  if (state.phase === "escape") {
    context.fillStyle = "rgba(255, 60, 30, 0.45)";
    context.fillRect(size / 2 + (state.front - state.x) * scale, 0, size, size);
  }
}
