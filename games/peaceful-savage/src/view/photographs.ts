import type { HeroId } from "../rules/constants.ts";
import { type PhotoFind, photoFinds } from "../script/finds.ts";
import { sheetOf } from "./close-up/leaves.ts";
import { hangPhoto } from "./world/photo-wall.ts";

// The family's photographs, taken of the family themselves: each of them filmed alone, as for a card, then set together before a painted
// place, with the light and the grain of an old print. They hang on the wall of the hall and are held up close from there.
export interface Photographs {
  // Takes every one and hangs it on the wall, resting between, so the page goes on answering.
  hang(rest: () => Promise<void>): Promise<void>;
  of(find: PhotoFind): HTMLCanvasElement | null;
}

type Pen = CanvasRenderingContext2D;
// Who stands where: the middle of them across the picture, where their feet would be cut off, and how large, in shares of its height; and
// whether they are turned to face the other way.
type Standing = readonly [
  hero: HeroId,
  across: number,
  down: number,
  big: number,
  turned?: true,
];

const sun = (
  pen: Pen,
  wide: number,
  high: number,
  stops: readonly string[],
): void => {
  const fill = pen.createLinearGradient(0, 0, 0, high);
  stops.forEach((one, k) => {
    fill.addColorStop(k / (stops.length - 1), one);
  });
  pen.fillStyle = fill;
  pen.fillRect(0, 0, wide, high);
};

// Points of light out of focus.
function sparkle(
  pen: Pen,
  wide: number,
  high: number,
  count: number,
  tints: readonly string[],
): void {
  for (let k = 0; k < count; k += 1) {
    const x = ((k * 7_919) % 1_000) / 1_000;
    const y = ((k * 4_973) % 1_000) / 1_000;
    const r = high * (0.012 + ((k * 31) % 17) / 420);
    pen.fillStyle = tints[k % tints.length] ?? "#ffffff";
    pen.globalAlpha = 0.1 + ((k * 13) % 10) / 45;
    pen.beginPath();
    pen.arc(x * wide, y * high * 0.75, r, 0, Math.PI * 2);
    pen.fill();
  }
  pen.globalAlpha = 1;
}

// The house's own curves behind them: a long roof, a tall arched window with its lights on.
function porch(pen: Pen, wide: number, high: number): void {
  sun(pen, wide, high, ["#5a3a9a", "#c56a9a", "#ffb56a", "#ffd98f"]);
  pen.fillStyle = "#8a5a48";
  pen.beginPath();
  pen.moveTo(0, high * 0.2);
  pen.bezierCurveTo(
    wide * 0.3,
    -high * 0.02,
    wide * 0.7,
    high * 0.34,
    wide,
    high * 0.1,
  );
  pen.lineTo(wide, high * 0.24);
  pen.bezierCurveTo(
    wide * 0.7,
    high * 0.46,
    wide * 0.3,
    high * 0.12,
    0,
    high * 0.33,
  );
  pen.fill();
  pen.fillStyle = "#e8cdb0";
  pen.fillRect(0, high * 0.36, wide, high * 0.64);
  for (const [x, w] of [
    [0.17, 0.12],
    [0.5, 0.17],
    [0.83, 0.12],
  ] as const) {
    pen.beginPath();
    pen.ellipse(
      x * wide,
      high * 0.62,
      w * wide,
      high * 0.33,
      0,
      0,
      Math.PI * 2,
    );
    pen.fillStyle = "#ffdf9a";
    pen.fill();
    pen.lineWidth = high * 0.02;
    pen.strokeStyle = "#9a5a30";
    pen.stroke();
  }
  sparkle(pen, wide, high, 26, ["#fff3c4", "#ffd98a"]);
}

function night(pen: Pen, wide: number, high: number): void {
  sun(pen, wide, high, ["#130a38", "#3a1f7a", "#8a4aa0"]);
  sparkle(pen, wide, high, 90, ["#cfe0ff", "#ffd0f0", "#fff3c4"]);
}

function workshop(pen: Pen, wide: number, high: number): void {
  sun(pen, wide, high, ["#10333f", "#1d6a72", "#e0a050"]);
  pen.strokeStyle = "rgb(140 240 255 / 0.5)";
  pen.lineWidth = high * 0.004;
  // A drawing in light of what he was building.
  for (let k = 0; k < 9; k += 1) {
    const size = (0.13 - k * 0.012) * wide;
    const y = high * (0.72 - k * 0.075);
    pen.strokeRect(wide * 0.8 - size, y, size * 2, high * 0.07);
    pen.beginPath();
    pen.moveTo(wide * 0.8 - size, y);
    pen.lineTo(wide * 0.8 + size, y + high * 0.07);
    pen.stroke();
  }
  sparkle(pen, wide, high, 24, ["#8ff0ff", "#ffd98a"]);
}

function kitchen(pen: Pen, wide: number, high: number): void {
  sun(pen, wide, high, ["#7a3a2a", "#c9793f", "#f0c070"]);
  pen.fillStyle = "rgb(60 24 20 / 0.45)";
  for (let k = 0; k < 7; k += 1)
    pen.fillRect(wide * (0.05 + k * 0.14), high * 0.2, wide * 0.06, high * 0.1);
  pen.fillRect(0, high * 0.31, wide, high * 0.018);
  for (const x of [0.25, 0.75]) {
    const glow = pen.createRadialGradient(
      x * wide,
      high * 0.12,
      0,
      x * wide,
      high * 0.12,
      wide * 0.3,
    );
    glow.addColorStop(0, "rgb(255 240 190 / 0.95)");
    glow.addColorStop(1, "rgb(255 200 110 / 0)");
    pen.fillStyle = glow;
    pen.fillRect(0, 0, wide, high);
  }
}

function lawn(pen: Pen, wide: number, high: number): void {
  sun(pen, wide, high, ["#6ab8e8", "#bfe6f0", "#8ac86a", "#4a9a4a"]);
  pen.fillStyle = "#ffffff";
  pen.strokeStyle = "rgb(230 248 255 / 0.9)";
  pen.lineCap = "round";
  // The water, in the air between them.
  for (let k = 0; k < 70; k += 1) {
    const t = k / 70;
    const x = wide * (0.12 + t * 0.8);
    const y =
      high * (0.3 - Math.sin(t * Math.PI) * 0.18 + ((k * 37) % 20) / 160);
    pen.globalAlpha = 0.35 + ((k * 7) % 10) / 18;
    pen.beginPath();
    pen.arc(x, y, high * (0.004 + ((k * 11) % 7) / 900), 0, Math.PI * 2);
    pen.fill();
  }
  pen.globalAlpha = 1;
}

const scenes: Readonly<
  Record<
    PhotoFind,
    {
      readonly behind: (pen: Pen, wide: number, high: number) => void;
      readonly high: number;
      readonly standing: readonly Standing[];
      readonly wide: number;
    }
  >
> = {
  photo0: {
    behind: porch,
    high: 800,
    standing: [
      ["ali", 0.27, 1.02, 0.98],
      ["heerah", 0.72, 1.06, 0.97, true],
      ["kai", 0.41, 1.17, 0.84],
      ["zora", 0.58, 1.26, 0.78],
    ],
    wide: 1_200,
  },
  photo1: {
    behind: workshop,
    high: 960,
    standing: [["kai", 0.46, 1.06, 0.92]],
    wide: 760,
  },
  photo2: {
    behind: night,
    high: 960,
    standing: [["zora", 0.5, 1.06, 0.94]],
    wide: 760,
  },
  photo3: {
    behind: kitchen,
    high: 960,
    standing: [
      ["ali", 0.3, 0.98, 0.84],
      ["heerah", 0.66, 1.2, 0.84, true],
    ],
    wide: 760,
  },
  photo4: {
    behind: lawn,
    high: 960,
    standing: [
      ["kai", 0.33, 1.04, 0.8, true],
      ["zora", 0.67, 1.08, 0.76],
    ],
    wide: 760,
  },
};

// What time does to a print: warmer, paler in the darks, darker at its corners, and a little grain.
function aged(pen: Pen, wide: number, high: number): void {
  pen.globalCompositeOperation = "soft-light";
  pen.fillStyle = "rgb(255 176 90 / 0.22)";
  pen.fillRect(0, 0, wide, high);
  pen.globalCompositeOperation = "lighten";
  pen.fillStyle = "rgb(30 14 26 / 0.7)";
  pen.fillRect(0, 0, wide, high);
  pen.globalCompositeOperation = "source-over";
  const corner = pen.createRadialGradient(
    wide / 2,
    high / 2,
    high * 0.35,
    wide / 2,
    high / 2,
    Math.hypot(wide, high) * 0.56,
  );
  corner.addColorStop(0, "rgb(30 10 20 / 0)");
  corner.addColorStop(1, "rgb(30 10 20 / 0.42)");
  pen.fillStyle = corner;
  pen.fillRect(0, 0, wide, high);
  pen.fillStyle = "rgb(255 245 225 / 0.055)";
  for (let k = 0; k < 2_600; k += 1)
    pen.fillRect((k * 7_919) % wide, (k * 104_729) % high, 2, 2);
}

export function createPhotographs(
  film: (hero: HeroId) => HTMLCanvasElement | null,
): Photographs {
  const filmed = new Map<HeroId, HTMLCanvasElement | null>();
  const taken = new Map<PhotoFind, HTMLCanvasElement | null>();
  const personOf = (hero: HeroId): HTMLCanvasElement | null => {
    const known = filmed.get(hero);
    if (known !== undefined) return known;
    const made = film(hero);
    filmed.set(hero, made);
    return made;
  };
  const of = (find: PhotoFind): HTMLCanvasElement | null => {
    const known = taken.get(find);
    if (known !== undefined) return known;
    const { behind, high, standing, wide } = scenes[find];
    const made = sheetOf(wide, high, (pen) => {
      behind(pen, wide, high);
      for (const [hero, across, down, big, turned] of standing) {
        const person = personOf(hero);
        if (person === null) continue;
        const size = high * big;
        pen.save();
        pen.translate(across * wide, down * high);
        if (turned === true) pen.scale(-1, 1);
        pen.shadowColor = "rgb(30 10 30 / 0.55)";
        pen.shadowBlur = high * 0.03;
        pen.shadowOffsetY = high * 0.008;
        pen.drawImage(person, -size / 2, -size, size, size);
        pen.restore();
      }
      aged(pen, wide, high);
    });
    taken.set(find, made);
    return made;
  };
  return {
    async hang(rest) {
      for (const [hero] of scenes.photo0.standing) {
        await rest();
        personOf(hero);
      }
      for (const find of photoFinds) {
        await rest();
        hangPhoto(find, of(find));
      }
    },
    of,
  };
}
