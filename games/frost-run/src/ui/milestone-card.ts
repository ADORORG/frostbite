import type { Metal } from "@frostbite/game-sdk/emblems";

import { leads } from "../rules/leads.ts";
import type { ItemKind } from "../rules/types.ts";
import { faceOn } from "../screen/portrait.ts";
import { boasts, cardWords, playAt } from "../script/cards.ts";
import { heroWords, kindWords, words } from "../words.ts";
import { floeMarks } from "./badge-marks.ts";
import { cardSize, paintPlate, plate } from "./seal/plate.ts";
import { type Entry, finePrint, sealOf } from "./seal/sealed.ts";
import { backdrop } from "./share-card.ts";

// One milestone's card: a frame of the metal its badge is struck in, the hero that won it, the badge, the hero's own boast, and under the
// picture the fine print with the card's seal. Every copy has a seal of its own.
const { high, wide } = cardSize;
const body = 'ui-monospace, "Cascadia Mono", Menlo, "Courier New", monospace';
const metals: Readonly<Record<Metal, readonly [string, string, string]>> = {
  gold: ["#fff0b8", "#e2a93a", "#7d4c10"],
  ice: ["#f4fdff", "#7fcdf0", "#22638c"],
  iris: ["#ffe3fb", "#a48bff", "#2bb6a6"],
  silver: ["#ffffff", "#aebccb", "#4d5a69"],
};
const pane = { high: 830, wide: 720, x: 140, y: 222 } as const;

type Pen = CanvasRenderingContext2D;

const metalOf = (pen: Pen, metal: Metal, y: number, tall: number) => {
  const shine = pen.createLinearGradient(0, y, wide * 0.35, y + tall);
  const [light, mid, dark] = metals[metal];
  shine.addColorStop(0, light);
  shine.addColorStop(0.3, mid);
  shine.addColorStop(0.55, dark);
  shine.addColorStop(0.75, mid);
  shine.addColorStop(1, light);
  return shine;
};

// Writes `text` in the middle, as large as `size` or as small as it must be to fit.
function write(
  pen: Pen,
  text: string,
  y: number,
  size: number,
  colour: string | CanvasGradient,
  weight = 700,
): void {
  const room = pane.wide + 60;
  pen.font = `${String(weight)} ${String(size)}px ${body}`;
  const long = pen.measureText(text).width;
  if (long > room)
    pen.font = `${String(weight)} ${String(Math.floor((size * room) / long))}px ${body}`;
  pen.fillStyle = colour;
  pen.fillText(text, wide / 2, y);
}

// Breaks a line in two where the halves are nearest the same length.
export function halves(text: string, most: number): readonly string[] {
  if (text.length <= most) return [text];
  const middle = text.length / 2;
  const gaps = [...text.matchAll(/ /gu)].map((gap) => gap.index);
  const best = gaps.reduce(
    (near, at) => (Math.abs(at - middle) < Math.abs(near - middle) ? at : near),
    0,
  );
  return best === 0 ? [text] : [text.slice(0, best), text.slice(best + 1)];
}

function medal(pen: Pen, id: string, x: number, y: number, r: number): void {
  const [emblem, metal] = floeMarks(id);
  const [light, , dark] = metals[metal];
  pen.save();
  pen.translate(x, y);
  pen.shadowColor = "rgba(0,0,0,0.6)";
  pen.shadowBlur = 26;
  for (const [share, colour] of [
    [1, dark],
    [0.95, light],
    [0.86, dark],
  ] as const) {
    pen.beginPath();
    pen.arc(0, 0, r * share, 0, Math.PI * 2);
    pen.fillStyle = colour;
    pen.fill();
    pen.shadowBlur = 0;
  }
  pen.beginPath();
  pen.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  pen.translate(-r, -r);
  pen.fillStyle = metalOf(pen, metal, 0, r * 2);
  pen.fill();
  pen.translate(r, r);
  const scale = (r * 1.05) / 100;
  pen.scale(scale, scale);
  pen.translate(-50, -50);
  const mark = new Path2D(emblem.d);
  for (const [off, colour] of [
    [3, light],
    [0, dark],
  ] as const) {
    pen.save();
    pen.translate(off, off);
    pen.strokeStyle = pen.fillStyle = colour;
    pen.lineWidth = 8;
    pen.lineCap = pen.lineJoin = "round";
    if (emblem.stroke === true) pen.stroke(mark);
    else pen.fill(mark, "evenodd");
    pen.restore();
  }
  pen.restore();
}

export function drawMilestoneCard(
  canvas: HTMLCanvasElement,
  entry: Entry,
  title: string,
  portrait: HTMLCanvasElement | null,
  nonce: number,
): void {
  canvas.width = wide;
  canvas.height = high;
  const pen = canvas.getContext("2d");
  if (pen === null) return;
  const lead = leads[entry.lead];
  const hero = lead === undefined ? "" : heroWords[lead.id].name;
  const [, metal] = floeMarks(entry.card);
  pen.fillStyle = metalOf(pen, metal, 0, high);
  pen.beginPath();
  pen.roundRect(0, 0, wide, high, 64);
  pen.fill();
  pen.save();
  pen.beginPath();
  pen.roundRect(26, 26, wide - 52, high - 52, 44);
  pen.clip();
  backdrop(pen, wide, high);
  pen.restore();

  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  write(pen, words.title.toUpperCase(), 100, 30, "#8FB3C9", 600);
  write(pen, title, 178, 70, "#EAF6FF");

  const { high: tall, wide: across, x, y } = pane;
  pen.save();
  pen.beginPath();
  pen.roundRect(x, y, across, tall, 30);
  pen.clip();
  pen.fillStyle = "#123043";
  pen.fillRect(x, y, across, tall);
  if (portrait !== null) {
    const scale = Math.max(across / portrait.width, tall / portrait.height);
    const [w, h] = [portrait.width * scale, portrait.height * scale];
    pen.drawImage(
      portrait,
      x + across / 2 - w * faceOn.x,
      y + (tall - h) / 2,
      w,
      h,
    );
  }
  pen.restore();
  pen.strokeStyle = metalOf(pen, metal, y, tall);
  pen.lineWidth = 9;
  pen.beginPath();
  pen.roundRect(x, y, across, tall, 30);
  pen.stroke();
  medal(pen, entry.card, x + across - 26, y + 40, 92);

  paintPlate(pen, sealOf(entry, nonce), finePrint(entry), metals[metal][0]);
  const lines = halves(`“${boasts[entry.card] ?? ""}”`, 34);
  lines.forEach((line, k) =>
    write(
      pen,
      line,
      plate.y + plate.high + (lines.length > 1 ? 60 : 84) + k * 46,
      36,
      "#EAF6FF",
      600,
    ),
  );
  const count = (many: number, kind: ItemKind): string =>
    `${String(many)} ${kindWords[kind][many === 1 ? "one" : "many"]}`;
  const counts = `${count(entry.crystals, "crystal")} · ${count(entry.eggs, "egg")} · ${count(entry.keys, "key")}`;
  write(
    pen,
    `${hero} · ${words.roundOf(entry.round)} · ${String(entry.score)} pts`,
    1284,
    27,
    "#3FE0A0",
  );
  write(pen, counts, 1318, 22, "#8FB3C9", 500);
  write(
    pen,
    `${cardWords.play} ${playAt.replace("https://", "")}`,
    1350,
    20,
    "#8FB3C9",
    500,
  );
}
