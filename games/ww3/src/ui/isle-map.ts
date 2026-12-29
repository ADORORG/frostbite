import { buildings } from "../world/city.ts";
import { treeSpots } from "../world/greens.ts";
import { crown, heightAt, pier, seaLevel, sheet } from "../world/land.ts";
import { avenueHalf, court, courts, plaza } from "../world/town-map.ts";

// The whole island from above, painted once and laid under the small map wherever the player goes: the sea and its shallows, the beaches,
// the grass going up into hills and the mountain's bare top with the light on one side of it, the woods, every building, the avenues and
// the courts.

const wide = sheet.across * sheet.step;
const deep = sheet.deep * sheet.step;

// Downtown, the Strip, the Waterfront, the Parkland, the Farmland and the Undercity.
const floors = [
  "#8f86b8",
  "#a0508a",
  "#a87c50",
  "#6aa850",
  "#a8803c",
  "#3a5a8a",
] as const;

function shade(ink: CanvasRenderingContext2D): void {
  const picture = ink.createImageData(wide, deep);
  for (let row = 0; row < deep; row += 1)
    for (let col = 0; col < wide; col += 1) {
      const x = sheet.x + col;
      const z = sheet.z + row;
      const high = heightAt(x, z);
      const lean =
        (heightAt(x + 2, z) - high) * 26 + (heightAt(x, z + 2) - high) * 14;
      let tint: readonly [number, number, number];
      if (high < seaLevel) {
        const down = Math.min(1, (seaLevel - high) / 1.8);
        tint = [70 - 44 * down, 170 - 88 * down, 190 - 50 * down];
      } else if (high < -0.12) tint = [226, 204, 150];
      else {
        const up = Math.min(1, high / crown);
        tint = [86 + 90 * up, 138 + 14 * up, 72 + 80 * up];
      }
      const at = (row * wide + col) * 4;
      const lit = high < seaLevel ? 0 : Math.max(-46, Math.min(46, lean));
      picture.data.set([tint[0] - lit, tint[1] - lit, tint[2] - lit, 255], at);
    }
  ink.putImageData(picture, 0, 0);
}

function streets(ink: CanvasRenderingContext2D): void {
  ink.save();
  ink.translate(-sheet.x, -sheet.z);
  ink.fillStyle = "#3f7a3a";
  for (const { size, x, z } of treeSpots) {
    ink.beginPath();
    ink.arc(x, z, 1.5 * size, 0, Math.PI * 2);
    ink.fill();
  }
  ink.lineCap = "round";
  ink.strokeStyle = "#5a5560";
  ink.lineWidth = avenueHalf * 2;
  for (const one of courts) {
    ink.beginPath();
    ink.moveTo(0, 0);
    ink.lineTo(one.x, one.z);
    ink.stroke();
  }
  ink.strokeStyle = "#8a6a4a";
  ink.lineWidth = pier.half * 2;
  ink.beginPath();
  ink.moveTo(
    Math.cos(pier.angle) * pier.from,
    Math.sin(pier.angle) * pier.from,
  );
  ink.lineTo(Math.cos(pier.angle) * pier.to, Math.sin(pier.angle) * pier.to);
  ink.stroke();
  for (const { d, h, turn, w, x, z } of buildings) {
    ink.save();
    ink.translate(x, z);
    ink.rotate(-turn);
    ink.fillStyle = h > 18 ? "#c8c4d8" : "#b0a498";
    ink.fillRect(-w / 2, -d / 2, w, d);
    ink.restore();
  }
  ink.fillStyle = "#b8a898";
  ink.beginPath();
  ink.arc(0, 0, plaza.edge, 0, Math.PI * 2);
  ink.fill();
  ink.strokeStyle = "#5a5560";
  ink.lineWidth = 4.6;
  ink.beginPath();
  ink.arc(0, 0, plaza.ring, 0, Math.PI * 2);
  ink.stroke();
  courts.forEach((one, at) => {
    ink.fillStyle = floors[at] ?? "#8f86b8";
    ink.beginPath();
    ink.arc(one.x, one.z, court.walk, 0, Math.PI * 2);
    ink.fill();
  });
  ink.restore();
}

// The land painted once (a dot a metre), and the whole island over it `detail` dots to a metre, once for each.
const made = new Map<number, HTMLCanvasElement | null>();
function island(detail: number): HTMLCanvasElement | null {
  const known = made.get(detail);
  if (known !== undefined) return known;
  const canvas = document.createElement("canvas");
  canvas.width = wide * detail;
  canvas.height = deep * detail;
  const ink = canvas.getContext("2d");
  made.set(detail, ink === null ? null : canvas);
  if (ink === null) return null;
  const land = document.createElement("canvas");
  land.width = wide;
  land.height = deep;
  const under = land.getContext("2d");
  if (under !== null) shade(under);
  ink.scale(detail, detail);
  ink.drawImage(land, 0, 0);
  streets(ink);
  return canvas;
}

// Lays the island under a map `size` across, `scale` of its dots to a metre, the point (x, z) in its middle.
export function layIsland(
  ink: CanvasRenderingContext2D,
  size: number,
  scale: number,
  x: number,
  z: number,
  detail = 1,
): void {
  const picture = island(detail);
  if (picture === null) return;
  ink.drawImage(
    picture,
    size / 2 + (sheet.x - x) * scale,
    size / 2 + (sheet.z - z) * scale,
    wide * scale,
    deep * scale,
  );
}
