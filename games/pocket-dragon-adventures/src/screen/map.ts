import type { Box, Point } from "../rules/geometry.ts";
import { bladeZ, jetPhase, laserPhase } from "../rules/hazards.ts";
import {
  blades,
  braziers,
  cracks,
  eggs,
  incubator,
  jets,
  portcullis,
  potions,
  roomIds,
  rooms,
  runeStones,
  shards,
  shrineGate,
  trapAt,
  traps,
  vines,
} from "../rules/level.ts";
import { relicSpots } from "../rules/relics.ts";
import { has } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import { sanctumOpen, shrineOpen } from "../rules/world.ts";
import { chartOf } from "./chart.ts";

// The flat map the game is played on where there is no WebGL 2: the halls from above round the dragon, every thing the run cares about
// drawn where the rules have it (braziers, rune stones, eggs, shards, potions, relics, vines, the laser runes and their beams, the gates; in the
// escape, the jets, blades, molten cracks, falling rocks and the collapse), and the dragon as an arrow the way it faces.
export const mapWidth = 640;
export const mapHeight = 360;
// Millimetres a pixel: the screen shows thirty-two metres across.
export const mapScale = 50;

const eggColours = ["#a65cff", "#40e8ff", "#ff4fb8"] as const;

export function drawMap(
  context: CanvasRenderingContext2D,
  state: PlayState,
  seconds: number,
): void {
  const chart = chartOf(state);
  const each = mapScale * (chart === null ? 1 : Math.min(2.5, chart.wide));
  const toX = (x: number): number => mapWidth / 2 + (x - state.x) / each;
  const toY = (z: number): number => mapHeight / 2 + (z - state.z) / each;
  const box = (
    b: { x0: number; z0: number; x1: number; z1: number },
    colour: string,
  ): void => {
    context.fillStyle = colour;
    context.fillRect(
      toX(b.x0),
      toY(b.z0),
      (b.x1 - b.x0) / each,
      (b.z1 - b.z0) / each,
    );
  };
  const dot = (
    p: { x: number; z: number },
    radius: number,
    colour: string,
  ): void => {
    context.fillStyle = colour;
    context.beginPath();
    context.arc(toX(p.x), toY(p.z), radius, 0, Math.PI * 2);
    context.fill();
  };
  context.fillStyle = "#061012";
  context.fillRect(0, 0, mapWidth, mapHeight);
  if (chart === null) depths(context, state, seconds, box, dot);
  else {
    for (const floor of chart.floors) box(floor, "#2b3340");
    for (const solid of chart.solids) box(solid, "#141a22");
    for (const mark of chart.dots) dot(mark, mark.big * 3.4, mark.colour);
  }
  // The dragon.
  context.save();
  context.translate(mapWidth / 2, mapHeight / 2);
  context.rotate((state.facing * Math.PI) / 8);
  context.fillStyle = state.hurt > 0 ? "#ff5a4a" : "#ff8a2a";
  context.beginPath();
  context.moveTo(0, -14);
  context.lineTo(10, 10);
  context.lineTo(0, 5);
  context.lineTo(-10, 10);
  context.closePath();
  context.fill();
  context.restore();
}

// The halls of the Depths, and everything in them the run cares about.
function depths(
  context: CanvasRenderingContext2D,
  state: PlayState,
  seconds: number,
  box: (b: Box, colour: string) => void,
  dot: (p: Point, radius: number, colour: string) => void,
): void {
  for (const id of roomIds)
    box(rooms[id], id === "outside" ? "#5a3a2c" : "#24383a");
  if (state.phase === "escape" || state.phase === "out")
    for (const [from, to] of cracks)
      box(
        { x0: to, x1: from, z0: rooms.fireRun.z0, z1: rooms.fireRun.z1 },
        "#a83a12",
      );
  vines.forEach((vine, index) => {
    if (!has(state.burnt, index)) box(vine, "#3f7a2c");
  });
  if (!sanctumOpen(state)) box(portcullis, "#5b5f66");
  if (!shrineOpen(state) && state.phase === "explore")
    box(shrineGate, "#46e6ff");
  traps.forEach((x, index) => {
    const at = trapAt(x);
    const dark = has(state.dark, index);
    dot(at, 6, dark ? "#3a2a28" : "#ff3a2a");
    if (
      !dark &&
      state.phase === "explore" &&
      laserPhase(index, state.world) === "firing"
    )
      box(
        { x0: x - 60, x1: x + 60, z0: rooms.gallery.z0, z1: rooms.gallery.z1 },
        "#ff2a1e",
      );
  });
  braziers.forEach((point, index) =>
    dot(point, 7, has(state.lit, index) ? "#ffa244" : "#55402a"),
  );
  runeStones.forEach((point, index) =>
    dot(point, 7, has(state.read, index) ? "#ffbe4a" : "#46e6ff"),
  );
  shards.forEach((point, index) => {
    if (!has(state.shards, index)) dot(point, 3, "#9fe8ff");
  });
  potions.forEach((point, index) => {
    if (!has(state.found, index)) dot(point, 5, "#ff3550");
  });
  relicSpots.forEach((point, index) => {
    if (!has(state.relics, index)) dot(point, 5, "#ffcf6a");
  });
  eggs.forEach((point, index) => {
    if (!has(state.eggs, index))
      dot(
        point,
        9 + Math.sin(seconds * 3) * 1.5,
        eggColours[index] ?? "#ffffff",
      );
  });
  if (state.phase === "escape") {
    jets.forEach((x, index) => {
      const phase = jetPhase(index, state.world);
      if (phase !== "resting")
        box(
          {
            x0: x - 650,
            x1: x + 650,
            z0: rooms.fireRun.z0,
            z1: rooms.fireRun.z1,
          },
          phase === "burning" ? "#ff7224" : "#5a2a14",
        );
    });
    blades.forEach((x, index) =>
      dot({ x, z: bladeZ(index, state.world) }, 9, "#c8cdd2"),
    );
    for (const rock of state.rocks)
      dot(
        rock,
        14 * (1 - (rock.lands - state.world) / 30),
        "rgba(255, 42, 16, 0.6)",
      );
    box(
      {
        x0: state.front,
        x1: rooms.shrine.x1,
        z0: rooms.shrine.z0,
        z1: rooms.shrine.z1,
      },
      "rgba(120, 30, 20, 0.7)",
    );
  }
  if (state.phase === "out" || state.phase === "hatching")
    dot(incubator, 12, "#3cff7a");
}
