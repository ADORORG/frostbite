import { summit, trail } from "../../rules/road/climb.ts";
import { layIsland } from "../../ui/isle-map.ts";
import { markFor, tints } from "../../ui/minimap.ts";
import {
  doorAt,
  fronts,
  neighbourSpots,
  plaza,
  rooms,
  spotsIn,
  type Spot,
  type Where,
} from "../../world/street.ts";
import type { Stroll } from "../scene3.ts";

// The places the flat picture has behind the wrestlers: the cave with its spark and the gate's doors at the end, a lit floor, the
// mountain's side, a room from its plan, and the island turned so the way the player looks is up.

export interface Frame {
  readonly ink: CanvasRenderingContext2D;
  readonly wide: number;
  readonly high: number;
  readonly time: number;
}

const gold = "#f2c74a";
const wash = (
  { high, ink, wide }: Frame,
  top: string,
  bottom: string,
): void => {
  const fall = ink.createLinearGradient(0, 0, 0, high);
  fall.addColorStop(0, top);
  fall.addColorStop(1, bottom);
  ink.fillStyle = fall;
  ink.fillRect(0, 0, wide, high);
};

// A soft round light, `much` of it (0 to 1) in a colour of six hex digits.
export function glow(
  ink: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colour: string,
  much = 1,
): void {
  const light = ink.createRadialGradient(x, y, 0, x, y, Math.max(1, radius));
  // (Out to the same colour with nothing left of it: out to black there would be a dark ring.)
  const share = Math.round(Math.max(0, Math.min(1, much)) * 255);
  light.addColorStop(0, `${colour}${share.toString(16).padStart(2, "0")}`);
  light.addColorStop(1, `${colour}00`);
  ink.fillStyle = light;
  ink.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

// The cave: rock hanging from the roof and standing on the floor, the doors at its end (`open` from 0 to 1), and the spark in the air.
export function cave(frame: Frame, open: number): void {
  const { high, ink, time, wide } = frame;
  wash(frame, "#120822", "#2a1420");
  const tall = high * 0.62;
  const across = tall * 0.62;
  const [x, foot] = [wide / 2, high * 0.86];
  glow(ink, x, foot - tall / 2, tall * 0.9, "#f2a03c", 0.4);
  ink.fillStyle = "#4a3428";
  ink.fillRect(
    x - across * 0.68,
    foot - tall * 1.04,
    across * 1.36,
    tall * 1.04,
  );
  ink.fillStyle = `rgba(255, 240, 200, ${String(0.15 + open * 0.85)})`;
  ink.fillRect(x - across / 2, foot - tall * 0.94, across, tall * 0.94);
  for (const side of [-1, 1]) {
    const leaf = (across / 2) * (1 - open * 0.8);
    const left = side < 0 ? x - across / 2 : x + across / 2 - leaf;
    ink.fillStyle = "#6a4526";
    ink.fillRect(left, foot - tall * 0.94, leaf, tall * 0.94);
    ink.strokeStyle = gold;
    ink.lineWidth = 3;
    ink.strokeRect(
      left + 4,
      foot - tall * 0.92,
      Math.max(1, leaf - 8),
      tall * 0.9,
    );
  }
  for (let at = 0; at < 26; at += 1) {
    const near = (at * 0.618) % 1;
    const middle = ((at + 0.5) / 26) * wide;
    const edge = Math.abs(middle / wide - 0.5) * 2;
    const long = high * (0.06 + near * 0.12 + edge * edge * 0.3);
    const half = wide * (0.018 + near * 0.02);
    ink.fillStyle = at % 2 === 0 ? "#1c0f1c" : "#241420";
    for (const [root, tip] of [
      [0, long],
      [high, high - long * 0.6],
    ] as const) {
      ink.beginPath();
      ink.moveTo(middle - half, root);
      ink.lineTo(middle + half, root);
      ink.lineTo(middle, tip);
      ink.fill();
    }
  }
  const sx = x + Math.sin(time * 0.9) * wide * 0.2;
  const sy = high * 0.4 + Math.sin(time * 1.7) * high * 0.1;
  glow(ink, sx, sy, high * 0.12, "#ffdc82", 0.95);
}

// A floor under coloured lights: the gym, the studio, the walkout, the select screen.
export function hall(frame: Frame, colours: readonly string[]): void {
  const { high, ink, wide } = frame;
  wash(frame, "#1d0d38", "#0b0418");
  colours.forEach((colour, at) => {
    const x = wide * ((at + 1) / (colours.length + 1));
    glow(ink, x, high * 0.3, high * 0.55, colour, 0.35);
  });
  ink.fillStyle = "#2f1c4e";
  ink.beginPath();
  ink.ellipse(
    wide / 2,
    high * 0.84,
    wide * 0.42,
    high * 0.13,
    0,
    0,
    Math.PI * 2,
  );
  ink.fill();
  ink.strokeStyle = gold;
  ink.lineWidth = 2;
  ink.stroke();
}

// The mountain's side, with the climber's way up it and down again; where along it `at` is.
export function hill(frame: Frame, at: number): readonly [number, number] {
  const { high, ink, wide } = frame;
  wash(frame, "#6fb7e8", "#dff0f8");
  const [top, foot] = [high * 0.24, high * 0.9];
  ink.fillStyle = "#5f7f4a";
  ink.beginPath();
  ink.moveTo(wide * 0.04, foot);
  ink.lineTo(wide * 0.5, top);
  ink.lineTo(wide * 0.96, foot);
  ink.lineTo(wide * 0.96, high);
  ink.lineTo(wide * 0.04, high);
  ink.fill();
  ink.fillStyle = "#fffdf4";
  ink.font = `bold ${String(Math.round(high * 0.09))}px Georgia, serif`;
  ink.textAlign = "center";
  ink.fillText("WAGMI", wide * 0.5, top - high * 0.03);
  const along = Math.max(0, Math.min(1, at / trail));
  const up = 1 - Math.abs(along - summit / trail) * 2;
  return [wide * (0.1 + 0.8 * along), foot + (top - foot) * up];
}

const spotMarks: Readonly<Record<Spot["kind"], string>> = {
  bed: "🛏",
  challenger: "🥊",
  counter: "🛎",
  exit: "🚪",
  front: "",
  lift: "",
  neighbour: "",
  roof: "🪜",
  takings: "💰",
  train: "🚇",
  tv: "📺",
};

// A room from its plan, seen from its near side; where (x, z) in it is, and the dots to a metre.
export function room(
  frame: Frame,
  where: Exclude<Where, "town">,
  which: number,
): { readonly at: (x: number, z: number) => [number, number]; scale: number } {
  const { high, ink, wide } = frame;
  wash(frame, "#241638", "#120822");
  const box = rooms[where];
  const scale = Math.min(
    (wide * 0.86) / (box.maxX - box.minX),
    (high * 0.6) / (box.maxZ - box.minZ + 1.5),
  );
  const at = (x: number, z: number): [number, number] => [
    wide / 2 + x * scale,
    high * 0.42 + (z - box.minZ) * scale * 0.72,
  ];
  const [left, back] = at(box.minX, box.minZ);
  const [right, front] = at(box.maxX, box.maxZ);
  ink.fillStyle = "#4a3a62";
  ink.fillRect(left, back - scale * 1.9, right - left, scale * 1.9);
  ink.fillStyle = "#7a5a44";
  ink.fillRect(left, back, right - left, front - back);
  ink.font = `${String(Math.round(scale * 0.8))}px sans-serif`;
  ink.textAlign = "center";
  ink.textBaseline = "alphabetic";
  ink.fillStyle = "#ffffff";
  for (const [spot, x, z] of spotsIn(
    where,
    where === "store" ? which : -1,
    where === "home" ? which : 0,
  ))
    ink.fillText(spotMarks[spot.kind], ...at(x, z));
  return { at, scale };
}

// How big a metre of the island is on the picture, and how finely the island is painted for it.
const across = 62;
const detail = 4;

// The island round the player, turned so that the way they look is up, with a mark at every door (the ones to head for ringed in pulsing
// gold), and the two arrows of light while they are out. Gives back the dots to a metre.
export function island(
  { high, ink, time, wide }: Frame,
  walker: Pick<Stroll, "guide" | "look" | "x" | "z">,
  lit: readonly number[],
): number {
  const scale = Math.max(wide, high) / across;
  const turn = -Math.PI / 2 - walker.look;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [mx, my] = [wide / 2, high * 0.6];
  ink.fillStyle = "#1c5280";
  ink.fillRect(0, 0, wide, high);
  ink.save();
  ink.translate(mx, my);
  ink.rotate(turn);
  layIsland(ink, 0, scale, walker.x, walker.z, detail);
  ink.restore();
  // Marks stand upright whichever way the island is turned.
  const at = (x: number, z: number): readonly [number, number] => {
    const [dx, dz] = [(x - walker.x) * scale, (z - walker.z) * scale];
    return [mx + dx * cos - dz * sin, my + dx * sin + dz * cos];
  };
  const dot = (x: number, z: number, size: number, colour: string): void => {
    ink.fillStyle = colour;
    ink.beginPath();
    ink.arc(...at(x, z), size, 0, Math.PI * 2);
    ink.fill();
  };
  dot(0, 0, plaza.spire * scale, gold);
  for (const [x, z] of neighbourSpots) dot(x, z, scale * 0.5, "#efe3c8");
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  ink.font = `${String(Math.round(scale * 1.5))}px sans-serif`;
  const pulse = 0.5 + 0.5 * Math.sin(time * 5);
  fronts.forEach((front, index) => {
    const [x, z] = doorAt(index);
    dot(x, z, scale * 1.4, tints[front.kind]);
    if (lit.includes(index)) {
      ink.strokeStyle = `rgba(242, 199, 74, ${String(0.5 + pulse * 0.5)})`;
      ink.lineWidth = 5;
      ink.stroke();
    }
    ink.fillStyle = "#ffffff";
    ink.fillText(markFor(front), ...at(x, z));
  });
  const { guide } = walker;
  if (guide !== undefined && guide.much > 0)
    for (const far of [2.4, 3.6]) {
      const [x, y] = at(
        walker.x + Math.sin(guide.yaw) * far,
        walker.z + Math.cos(guide.yaw) * far,
      );
      glow(ink, x, y, scale * 1.1, "#ffd65a", guide.much);
    }
  return scale;
}
