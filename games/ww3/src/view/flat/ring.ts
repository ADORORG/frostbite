import { step } from "../../rules/geometry.ts";
import {
  mode,
  type MatchState,
  type Wrestler,
} from "../../rules/match/types.ts";
import { wrestlerOf } from "../../roster/index.ts";
import {
  mm,
  ringCentres,
  ringLooks,
  ropeRadius,
  walkways,
} from "../arena/layout.ts";
import { drawFigure, type Pose } from "./figure.ts";
import { glow, type Frame } from "./places.ts";

// A match drawn flat, from the hard camera's side: the three round rings and the walkways between them (or, in a brawl, the bare floor
// with the place's things in the way), the power-ups lying about, and everybody in the pose of what they are doing.

// How the floor is squashed, seen from in front and a little above; and how many metres the picture is across.
const lean = 0.5;
const across = 11.5;
const posture = new Map<number, Pose>([
  [mode.celebrate, "up"],
  [mode.climb, "up"],
  [mode.dive, "up"],
  [mode.down, "down"],
  [mode.held, "held"],
  [mode.holding, "strike"],
  [mode.out, "down"],
  [mode.pinned, "down"],
  [mode.pinning, "sit"],
  [mode.rising, "sit"],
  [mode.strike, "strike"],
  [mode.taunt, "dance"],
  [mode.tieHeld, "held"],
  [mode.tieLead, "strike"],
  [mode.toss, "up"],
  [mode.tossed, "down"],
  [mode.whipped, "walk"],
]);

export const poseOf = (one: Pick<Wrestler, "mode" | "stick">): Pose =>
  posture.get(one.mode) ?? (one.stick >= 0 ? "walk" : "stand");

const itemColours = [
  "#5dff8a",
  "#ff5d73",
  "#7fd4ff",
  "#8a5a34",
  "#e8fbff",
  "#c48a4a",
];

export function drawMatch(frame: Frame, match: MatchState): void {
  const { high, ink, time, wide } = frame;
  ink.fillStyle = "#0b0418";
  ink.fillRect(0, 0, wide, high);
  const scale = Math.max(wide, high * 1.2) / across;
  // The picture is on the player, and whoever they are with.
  const me = match.wrestlers[0];
  const other = match.wrestlers[me?.other ?? -1] ?? me;
  const fx = (((me?.x ?? 0) + (other?.x ?? 0)) / 2) * mm;
  const fz = (((me?.z ?? 0) + (other?.z ?? 0)) / 2) * mm;
  const at = (x: number, z: number): readonly [number, number] => [
    wide / 2 + (x - fx) * scale,
    high * 0.62 + (z - fz) * scale * lean,
  ];
  const disc = (x: number, z: number, radius: number): void => {
    ink.beginPath();
    ink.ellipse(
      ...at(x, z),
      radius * scale,
      radius * scale * lean,
      0,
      0,
      Math.PI * 2,
    );
  };
  const brawl = match.venue > 0;
  if (!brawl)
    for (const walk of walkways) {
      const [ax, az] = ringCentres[walk.from] ?? [0, 0];
      const [bx, bz] = ringCentres[walk.to] ?? [0, 0];
      ink.strokeStyle = "#3a2a56";
      ink.lineWidth = scale * 1.2;
      ink.beginPath();
      ink.moveTo(...at(ax, az));
      ink.lineTo(...at(bx, bz));
      ink.stroke();
    }
  (brawl ? ringCentres.slice(0, 1) : ringCentres).forEach(([x, z], ring) => {
    const [name = "", mat = "#3a1f5a", rope = "#f2c74a"] =
      ringLooks[ring] ?? [];
    disc(x, z, ropeRadius + 0.25);
    ink.fillStyle = brawl ? "#4a4656" : mat;
    ink.fill();
    if (brawl) return;
    ink.fillStyle = rope;
    ink.globalAlpha = 0.35;
    ink.textAlign = "center";
    ink.textBaseline = "middle";
    ink.font = `bold ${String(Math.round(scale * 0.6))}px Georgia, serif`;
    ink.fillText(name, ...at(x, z));
    ink.globalAlpha = 1;
    ink.strokeStyle = rope;
    ink.lineWidth = 3;
    for (const lift of [0.3, 0.6, 0.9]) {
      const [cx, cy] = at(x, z);
      ink.beginPath();
      ink.ellipse(
        cx,
        cy - lift * scale,
        ropeRadius * scale,
        ropeRadius * scale * lean,
        0,
        0,
        Math.PI * 2,
      );
      ink.stroke();
    }
  });
  for (const one of match.items) {
    const [x, y] = at(one.x * mm, one.z * mm);
    glow(ink, x, y, scale * 0.5, itemColours[one.kind] ?? "#ffffff");
  }
  // Whoever is further off is drawn first.
  const things = [
    ...match.props.map((prop) => ({
      draw: () => {
        const [x, y] = at(prop.x * mm, prop.z * mm);
        const [w, d] = [prop.hx * 2 * mm * scale, prop.hz * 2 * mm * scale];
        const tall = prop.hits > 0 ? scale * 0.8 : scale * 0.12;
        ink.fillStyle = prop.hits > 0 ? "#6a7a9a" : "#3a3a44";
        ink.fillRect(x - w / 2, y - tall, w, tall + d * lean);
      },
      z: prop.z,
    })),
    ...match.wrestlers.map((one, index) => ({
      draw: () => {
        if (one.mode === mode.out) return;
        const [x, y] = at(one.x * mm, one.z * mm);
        const tall = scale * 1.8;
        drawFigure(ink, x, y, {
          pose: poseOf(one),
          tall,
          time: time + index,
          way: step(one.face)[0] < 0 ? -1 : 1,
          wrestler: wrestlerOf(one.fighter),
        });
        if (index !== 0) return;
        // The player has a mark over their head.
        ink.fillStyle = "#f2c74a";
        ink.beginPath();
        ink.moveTo(x - 9, y - tall * 1.16);
        ink.lineTo(x + 9, y - tall * 1.16);
        ink.lineTo(x, y - tall * 1.07);
        ink.fill();
      },
      z: one.z,
    })),
  ].sort((a, b) => a.z - b.z);
  for (const thing of things) thing.draw();
}
