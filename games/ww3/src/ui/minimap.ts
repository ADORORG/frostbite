import {
  doorAt,
  fronts,
  neighbourSpots,
  plaza,
  rooms,
  type Front,
  type Where,
} from "../world/street.ts";
import { layIsland } from "./isle-map.ts";

// The small map in the corner: the whole open island round the player from above (`isle-map.ts`), north up, following them wherever they
// go; an icon at every door, the neighbours as dots, the doors to head for ringed in pulsing gold (a gold mark on the rim when one is off
// the map), and the player as an arrow pointing the way they face; inside a store or the home, the room's plan with its counter or bed
// and the way out.

export interface Minimap {
  readonly root: HTMLCanvasElement;
  draw(
    where: Where,
    x: number,
    z: number,
    yaw: number,
    lit: readonly number[],
    time: number,
    // The way to where the player is heading, glowing on the map.
  ): void;
}

export const mapSize = 132;
const size = mapSize;
// Pixels a metre in town, north up, the player in the middle.
export const mapScale = 1.45;

// Where in town a point of the map is (canvas pixels from its corner), the player standing at (x, z).
export const mapToTown = (
  px: number,
  py: number,
  x: number,
  z: number,
): readonly [number, number] => [
  x + (px - size / 2) / mapScale,
  z + (py - size / 2) / mapScale,
];
const icons: Readonly<Record<Front["kind"], readonly string[]>> = {
  gym: ["🏋", "🥋", "📜", "💃"],
  home: [
    "🌾",
    "🏭",
    "🏨",
    "🏙",
    "🕳",
    "🏝",
    "⛵",
    "🌵",
    "🐸",
    "🪑",
    "🔐",
    "🌲",
    "📣",
  ],
  park: ["🌳", "🤼", "🛹"],
  metro: ["🚇"],
  shuttle: ["🚀"],
  store: ["☕", "🕹", "💎", "📼", "🔑"],
  trail: ["⛰"],
};
// The mark at a front's door, and the colour behind it.
export const markFor = (front: Front): string =>
  icons[front.kind][front.which] ?? "🏠";
export const tints: Readonly<Record<Front["kind"], string>> = {
  gym: "#8a3a3a",
  home: "#8a6a2a",
  metro: "#2a5a8a",
  park: "#2f7a36",
  shuttle: "#1f6a7a",
  store: "#5a3a8a",
  trail: "#7a5a3a",
};

export function createMinimap(): Minimap {
  const root = document.createElement("canvas");
  root.className = "minimap";
  root.width = size;
  root.height = size;
  root.setAttribute("aria-hidden", "true");
  const ink = root.getContext("2d");
  return {
    draw(where, x, z, yaw, lit, time) {
      // Where the walker is and what glows, kept on the map itself for anything reading the page (the tests walk by it).
      root.dataset.where = where;
      root.dataset.at = `${x.toFixed(2)},${z.toFixed(2)}`;
      root.dataset.lit = lit.join(",");
      if (ink === null) return;
      ink.clearRect(0, 0, size, size);
      ink.fillStyle = "rgba(18, 8, 43, 0.85)";
      ink.beginPath();
      ink.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
      ink.fill();
      ink.textAlign = "center";
      ink.textBaseline = "middle";
      let px: number;
      let pz: number;
      if (where === "town") {
        // North up, the player in the middle, a little over forty metres each way.
        const scale = mapScale;
        const at = (value: number, from: number): number =>
          size / 2 + (value - from) * scale;
        const ax = (value: number): number => at(value, x);
        const az = (value: number): number => at(value, z);
        ink.save();
        ink.beginPath();
        ink.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
        ink.clip();
        ink.fillStyle = "#1c5280";
        ink.fillRect(0, 0, size, size);
        layIsland(ink, size, scale, x, z);
        ink.fillStyle = "#f2c74a";
        ink.beginPath();
        ink.arc(ax(0), az(0), plaza.spire * scale, 0, Math.PI * 2);
        ink.fill();
        const pulse = 0.5 + 0.5 * Math.sin(time * 5);
        ink.font = "10px sans-serif";
        fronts.forEach((front, index) => {
          const [dx, dz] = doorAt(index);
          ink.fillStyle = tints[front.kind];
          ink.beginPath();
          ink.arc(ax(dx), az(dz), 5.5, 0, Math.PI * 2);
          ink.fill();
          if (lit.includes(index)) {
            ink.strokeStyle = `rgba(242, 199, 74, ${String(0.5 + pulse * 0.5)})`;
            ink.lineWidth = 2.5;
            ink.stroke();
          }
          ink.fillText(markFor(front), ax(dx), az(dz));
        });
        ink.fillStyle = "#efe3c8";
        for (const [nx, nz] of neighbourSpots) {
          ink.beginPath();
          ink.arc(ax(nx), az(nz), 2, 0, Math.PI * 2);
          ink.fill();
        }
        ink.restore();
        // Somewhere to go beyond the edge: a gold mark on the rim the way it lies.
        for (const index of lit) {
          const [dx, dz] = doorAt(index);
          const far = Math.hypot(dx - x, dz - z);
          if (far * scale < size / 2 - 8) continue;
          const angle = Math.atan2(dz - z, dx - x);
          ink.fillStyle = `rgba(242, 199, 74, ${String(0.6 + pulse * 0.4)})`;
          ink.beginPath();
          ink.arc(
            size / 2 + Math.cos(angle) * (size / 2 - 6),
            size / 2 + Math.sin(angle) * (size / 2 - 6),
            4,
            0,
            Math.PI * 2,
          );
          ink.fill();
        }
        px = size / 2;
        pz = size / 2;
      } else {
        const box = rooms[where];
        const scale = (size - 30) / (box.maxX - box.minX);
        const middle = (box.minZ + box.maxZ) / 2;
        const across = (value: number): number => size / 2 + value * scale;
        const down = (value: number): number =>
          size / 2 + (value - middle) * scale;
        ink.fillStyle = "#3a3448";
        ink.fillRect(
          across(box.minX),
          down(box.minZ),
          (box.maxX - box.minX) * scale,
          (box.maxZ - box.minZ) * scale,
        );
        ink.font = "13px sans-serif";
        if (where === "store") ink.fillText("🛎", across(2.6), down(-1.6));
        else ink.fillText("🛏", across(-4), down(-1.1));
        ink.fillText("🚪", across(0), down(box.maxZ + 0.5));
        px = across(x);
        pz = down(z);
      }
      // The player: an arrow the way they face.
      const dx = Math.sin(yaw);
      const dz = Math.cos(yaw);
      ink.fillStyle = "#f2c74a";
      ink.strokeStyle = "#120822";
      ink.lineWidth = 1;
      ink.beginPath();
      ink.moveTo(px + dx * 7, pz + dz * 7);
      ink.lineTo(px - dx * 4 + dz * 4, pz - dz * 4 - dx * 4);
      ink.lineTo(px - dx * 4 - dz * 4, pz - dz * 4 + dx * 4);
      ink.closePath();
      ink.fill();
      ink.stroke();
    },
    root,
  };
}
