import type { Metal } from "@frostbite/game-sdk/emblems";

import { cardWords, lineOf, playAt } from "../script/cards.ts";
import { dragonOf } from "../view/dragons/catalog.ts";
import type { CardFacts } from "./facts.ts";
import { markOf } from "./marks.ts";
import { metals, type Pen, plate, plated } from "./metals.ts";
import { backdrop, framed, stage } from "./scene.ts";
import { cardWide } from "./size.ts";

// The front of a card: the game's name; the player's own dragon, dressed as it was, bursting out of a ring of light; what it did, in big
// letters and in its own words; the badge for it; how the run stood; and where to come and play.
export const heavy = "'Arial Black', Impact, system-ui, sans-serif";
export const plain = "'Trebuchet MS', system-ui, sans-serif";
const middle = cardWide / 2;
// Writes a line no wider than `most`, made smaller if it must be; returns how big it came out.
export function fitted(
  pen: Pen,
  text: string,
  x: number,
  y: number,
  most: number,
  size: number,
  face: string,
): number {
  let big = size;
  pen.font = `900 ${String(big)}px ${face}`;
  while (big > 18 && pen.measureText(text).width > most) {
    big -= 2;
    pen.font = `900 ${String(big)}px ${face}`;
  }
  pen.fillText(text, x, y);
  return big;
}
// Breaks words over as few lines no wider than `most` as will do, all about as long as one another.
export function wrapped(
  measure: (text: string) => number,
  text: string,
  most: number,
): readonly string[] {
  const broken = (wide: number): readonly string[] => {
    const lines: string[] = [];
    for (const word of text.split(" ")) {
      const last = lines.at(-1);
      if (last !== undefined && measure(`${last} ${word}`) <= wide)
        lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    return lines;
  };
  let lines = broken(most);
  for (let wide = most * 0.95; wide > most * 0.4; wide *= 0.95) {
    const tighter = broken(wide);
    if (tighter.length > lines.length) break;
    lines = tighter;
  }
  return lines;
}

export function named(pen: Pen): void {
  pen.save();
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  pen.lineJoin = "round";
  const word = (
    text: string,
    size: number,
    y: number,
    run: readonly string[],
    glow: string,
  ): void => {
    pen.font = `900 ${String(size)}px ${heavy}`;
    pen.shadowBlur = 26;
    pen.shadowColor = glow;
    pen.lineWidth = size * 0.16;
    pen.strokeStyle = "#1c0a08";
    pen.strokeText(text, middle, y);
    const fill = pen.createLinearGradient(0, y - size * 0.8, 0, y);
    run.forEach((colour, k) => fill.addColorStop(k / (run.length - 1), colour));
    pen.fillStyle = fill;
    pen.shadowBlur = 0;
    pen.fillText(text, middle, y);
  };
  const [pocket, adventures, quest] = cardWords.game;
  word(
    pocket.toUpperCase(),
    78,
    120,
    ["#fff7d6", "#ffd24a", "#ff8a1a", "#c2380a"],
    "#ff8a2a",
  );
  word(
    `${adventures}: ${quest}`.toUpperCase(),
    33,
    172,
    ["#ffffff", "#b8fbff", "#2ad8ff"],
    "#2ad8ff",
  );
  pen.restore();
}

function medal(pen: Pen, id: string): void {
  const [d, stroked, metal] = markOf(id);
  const [x, y, r] = [cardWide - 176, stage.y + stage.h - 58, 86];
  pen.save();
  pen.shadowBlur = 34;
  pen.shadowColor = metals[metal].glow;
  pen.fillStyle = plated(pen, metal, x - r, y - r, r * 2, r * 2);
  pen.beginPath();
  pen.arc(x, y, r, 0, Math.PI * 2);
  pen.fill();
  pen.shadowBlur = 0;
  pen.lineWidth = 6;
  pen.strokeStyle = "rgb(255 255 255 / 0.75)";
  pen.beginPath();
  pen.arc(x, y, r - 12, 0, Math.PI * 2);
  pen.stroke();
  pen.translate(x - 50, y - 50);
  const shape = new Path2D(d);
  pen.fillStyle = metals[metal].ink;
  pen.strokeStyle = metals[metal].ink;
  pen.lineWidth = 7;
  if (stroked) pen.stroke(shape);
  else pen.fill(shape, "evenodd");
  pen.restore();
}

export const clock = (seconds: number): string =>
  `${String(Math.trunc(seconds / 60))}:${String(seconds % 60).padStart(2, "0")}`;

export function numbers(pen: Pen, card: CardFacts, metal: Metal): void {
  const { stats } = cardWords;
  const told: readonly (readonly [string, string])[] = [
    [stats.score, card.score.toLocaleString("en-US")],
    [stats.honor, card.honor.toLocaleString("en-US")],
    [stats.dun, card.dun.toLocaleString("en-US")],
    [stats.eggs, `${String(card.eggs)}/3`],
    [stats.shards, `${String(card.shards)}/24`],
    [stats.time, clock(card.seconds)],
  ];
  const wide = (cardWide - 112) / told.length;
  told.forEach(([word, value], k) => {
    const x = 56 + wide * (k + 0.5);
    pen.fillStyle = "rgb(255 255 255 / 0.07)";
    plate(pen, x - wide / 2 + 6, 1_122, wide - 12, 92, 18);
    pen.fill();
    pen.fillStyle = metals[metal].glow;
    fitted(pen, value, x, 1_166, wide - 26, 38, heavy);
    pen.fillStyle = "#d8cfe0";
    pen.font = `700 21px ${plain}`;
    pen.fillText(word, x, 1_199);
  });
}

function dragonLine(pen: Pen, card: CardFacts, metal: Metal): void {
  const dragon = dragonOf(card.dragon);
  pen.textAlign = "left";
  pen.save();
  pen.fillStyle = "rgb(10 6 14 / 0.72)";
  plate(pen, 78, stage.y + stage.h - 126, 330, 110, 24);
  pen.fill();
  pen.fillStyle = "#ffffff";
  fitted(
    pen,
    dragon.name.toUpperCase(),
    100,
    stage.y + stage.h - 80,
    286,
    38,
    heavy,
  );
  // Its four gifts, as little bars.
  const gifts = ["Speed", "Fire", "Flight", "Stealth"];
  const bars = [dragon.speed, dragon.fire, dragon.flight, dragon.stealth];
  bars.forEach((value, k) => {
    const x = 100 + k * 74;
    pen.fillStyle = "rgb(255 255 255 / 0.2)";
    plate(pen, x, stage.y + stage.h - 62, 62, 12, 6);
    pen.fill();
    pen.fillStyle = metals[metal].glow;
    plate(pen, x, stage.y + stage.h - 62, (62 * value) / 10, 12, 6);
    pen.fill();
    pen.fillStyle = "#d8cfe0";
    pen.font = `700 13px ${plain}`;
    pen.fillText(gifts[k] ?? "", x, stage.y + stage.h - 28);
  });
  pen.restore();
}

// Where to play.
export function playPill(pen: Pen): void {
  pen.save();
  pen.shadowBlur = 30;
  pen.shadowColor = "#ff8a2a";
  const pill = pen.createLinearGradient(0, 1_232, 0, 1_306);
  pill.addColorStop(0, "#ffd86a");
  pill.addColorStop(1, "#ff7a1a");
  pen.fillStyle = pill;
  plate(pen, 90, 1_232, cardWide - 180, 74, 37);
  pen.fill();
  pen.restore();
  pen.fillStyle = "#2a0c04";
  fitted(
    pen,
    `${cardWords.play} ${playAt.replace("https://", "")}`,
    middle,
    1_281,
    cardWide - 240,
    35,
    heavy,
  );
}

export function paintFront(
  pen: Pen,
  card: CardFacts,
  title: string,
  // The dragon itself, on nothing, square.
  figure: CanvasImageSource | null,
  number: readonly [number, number],
): void {
  const [, , metal] = markOf(card.id);
  backdrop(pen, card, metal);
  framed(pen, metal);
  // The dragon stands out over the top of its frame.
  if (figure !== null) {
    pen.save();
    pen.shadowBlur = 46;
    pen.shadowColor = "rgb(0 0 0 / 0.6)";
    pen.shadowOffsetY = 18;
    pen.drawImage(figure, middle - 330, stage.y - 22, 660, 660);
    pen.restore();
  }
  named(pen);
  dragonLine(pen, card, metal);
  medal(pen, card.id);
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  pen.save();
  pen.shadowBlur = 22;
  pen.shadowColor = metals[metal].glow;
  pen.fillStyle = "#ffffff";
  fitted(pen, title.toUpperCase(), middle, 948, cardWide - 150, 74, heavy);
  pen.restore();
  pen.fillStyle = "#ffe9c8";
  pen.font = `italic 700 36px ${plain}`;
  const line = `“${lineOf(card.id)}”`;
  wrapped((text) => pen.measureText(text).width, line, cardWide - 190)
    .slice(0, 3)
    .forEach((part, k) => pen.fillText(part, middle, 1_008 + k * 44));
  numbers(pen, card, metal);
  playPill(pen);
  pen.fillStyle = "rgb(230 220 240 / 0.72)";
  pen.font = `500 14.5px ${plain}`;
  pen.fillText(cardWords.credit, middle, 1_334);
  pen.font = `700 18px ${plain}`;
  pen.fillStyle = metals[metal].glow;
  pen.fillText(
    `${metals[metal].word} card ${String(number[0])} of ${String(number[1])}`,
    middle,
    1_357,
  );
}
