import { emblems, type Metal } from "@frostbite/game-sdk/emblems";

import { heroCards } from "../script/cast.ts";
import { cardCopy, playAt } from "../script/cards.ts";
import { type CardFacts, markOf } from "./facts.ts";
import {
  cardWide,
  fitted,
  heavy,
  metals,
  type Pen,
  plain,
  plate,
  plated,
  wrapped,
} from "./metals.ts";
import { backdrop, framed, ground, stage } from "./scene.ts";

// The front of a card: the game's name; the one it is of, as they were in that moment, standing out of a ring of gold boughs; what
// happened, in big letters and in a line; the badge for it; how the run stood; and where to come and play.
const middle = cardWide / 2;

function named(pen: Pen): void {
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
    pen.strokeStyle = "#12062a";
    pen.strokeText(text, middle, y);
    const fill = pen.createLinearGradient(0, y - size * 0.8, 0, y);
    run.forEach((colour, k) => {
      fill.addColorStop(k / (run.length - 1), colour);
    });
    pen.fillStyle = fill;
    pen.shadowBlur = 0;
    pen.fillText(text, middle, y);
  };
  word(
    cardCopy.game,
    66,
    126,
    ["#fff7d6", "#ffd86a", "#f0a02a", "#a8560a"],
    "#ffab3a",
  );
  word(cardCopy.name, 30, 170, ["#ffffff", "#c8fff4", "#3ad8c4"], "#2ad8c4");
  pen.restore();
}

function medal(pen: Pen, id: string): void {
  const [name, metal] = markOf(id);
  const emblem: { readonly d: string; readonly stroke?: boolean } =
    emblems[name];
  const [x, y, r] = [stage.x + stage.w - 92, stage.y + stage.h - 52, 82];
  pen.save();
  pen.shadowBlur = 34;
  pen.shadowColor = metals[metal].glow;
  pen.fillStyle = plated(pen, metal, x - r, y - r, r * 2, r * 2);
  pen.beginPath();
  pen.arc(x, y, r, 0, Math.PI * 2);
  pen.fill();
  pen.shadowBlur = 0;
  pen.lineWidth = 5;
  pen.strokeStyle = "rgb(255 255 255 / 0.75)";
  pen.beginPath();
  pen.arc(x, y, r - 11, 0, Math.PI * 2);
  pen.stroke();
  pen.translate(x - 50, y - 50);
  const shape = new Path2D(emblem.d);
  pen.fillStyle = metals[metal].ink;
  pen.strokeStyle = metals[metal].ink;
  pen.lineWidth = 7;
  if (emblem.stroke === true) pen.stroke(shape);
  else pen.fill(shape, "evenodd");
  pen.restore();
}

export const clock = (seconds: number): string =>
  `${String(Math.trunc(seconds / 60))}:${String(seconds % 60).padStart(2, "0")}`;

function numbers(pen: Pen, card: CardFacts, metal: Metal): void {
  const { stats } = cardCopy;
  const told: readonly (readonly [string, string])[] = [
    [stats.score, card.score.toLocaleString("en-US")],
    [stats.colour, `${String(card.colour)}%`],
    // The lit tree's cards say how the whole run went.
    ...(card.grade === null
      ? ([
          [stats.healed, `${String(card.healed)}/6`],
          [stats.threads, `${String(card.threads)}/6`],
        ] as const)
      : ([
          [stats.final, card.grade.points.toLocaleString("en-US")],
          [stats.rank, card.grade.rank],
        ] as const)),
    [stats.time, clock(card.seconds)],
  ];
  const wide = (cardWide - 148) / told.length;
  told.forEach(([word, value], k) => {
    const x = 74 + wide * (k + 0.5);
    pen.fillStyle = "rgb(255 255 255 / 0.07)";
    plate(pen, x - wide / 2 + 6, 1_126, wide - 12, 92, 18);
    pen.fill();
    pen.fillStyle = metals[metal].glow;
    fitted(pen, value, x, 1_172, wide - 26, 40, heavy);
    pen.fillStyle = "#d8cfe8";
    pen.font = `700 20px ${plain}`;
    pen.fillText(word, x, 1_203);
  });
}

// Whose card it is: their name and who they are, on a plate at the foot of the picture.
function plaque(pen: Pen, card: CardFacts): void {
  const who = card.hero ?? card.lead;
  if (who === null) return;
  const hero = heroCards[who];
  pen.save();
  pen.textAlign = "left";
  pen.fillStyle = "rgb(14 6 34 / 0.78)";
  plate(pen, stage.x + 26, stage.y + stage.h - 104, 440, 86, 22);
  pen.fill();
  pen.lineWidth = 2;
  pen.strokeStyle = "rgb(255 210 120 / 0.7)";
  pen.stroke();
  pen.fillStyle = "#ffffff";
  fitted(
    pen,
    (card.hero === null
      ? `${cardCopy.led} ${hero.name}`
      : hero.name
    ).toUpperCase(),
    stage.x + 50,
    stage.y + stage.h - 62,
    392,
    34,
    heavy,
  );
  pen.fillStyle = "#ffd88a";
  pen.font = `700 22px ${plain}`;
  pen.fillText(
    `${hero.tag} · ${cardCopy.stats.level} ${String(card.level)}`,
    stage.x + 50,
    stage.y + stage.h - 32,
  );
  pen.restore();
}

export function playPill(pen: Pen, y: number): void {
  pen.save();
  pen.shadowBlur = 30;
  pen.shadowColor = "#ffab3a";
  const pill = pen.createLinearGradient(0, y, 0, y + 66);
  pill.addColorStop(0, "#ffe28a");
  pill.addColorStop(1, "#f0912a");
  pen.fillStyle = pill;
  plate(pen, 118, y, cardWide - 236, 66, 33);
  pen.fill();
  pen.restore();
  pen.fillStyle = "#2a1004";
  fitted(
    pen,
    `${cardCopy.play} ${playAt.replace("https://", "")}`,
    middle,
    y + 44,
    cardWide - 290,
    31,
    heavy,
  );
}

export function paintFront(
  pen: Pen,
  card: CardFacts,
  photo: HTMLCanvasElement,
  // The one it is of, on nothing, square; or none, where they could not be drawn alone.
  figure: CanvasImageSource | null,
  number: readonly [number, number],
): void {
  const [, metal] = markOf(card.words.id);
  ground(pen, card);
  backdrop(pen, figure === null ? { ...card, hero: null } : card, metal, photo);
  framed(pen, metal);
  // They stand out over the top of their frame, and are cut off by its foot.
  if (figure !== null && card.hero !== null) {
    pen.save();
    pen.beginPath();
    pen.rect(0, 0, cardWide, stage.y + stage.h - 5);
    pen.clip();
    pen.shadowBlur = 46;
    pen.shadowColor = "rgb(6 0 20 / 0.7)";
    pen.shadowOffsetY = 14;
    pen.drawImage(figure, middle - 381, stage.y - 60, 762, 762);
    pen.restore();
  }
  named(pen);
  plaque(pen, card);
  medal(pen, card.words.id);
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  pen.save();
  pen.shadowBlur = 22;
  pen.shadowColor = metals[metal].glow;
  pen.fillStyle = "#ffffff";
  fitted(
    pen,
    card.words.title.toUpperCase(),
    middle,
    992,
    cardWide - 190,
    70,
    heavy,
  );
  pen.restore();
  pen.fillStyle = "#ffe9c8";
  pen.font = `italic 700 33px ${plain}`;
  wrapped(
    (text) => pen.measureText(text).width,
    card.words.line,
    cardWide - 210,
  )
    .slice(0, 3)
    .forEach((part, k) => {
      pen.fillText(part, middle, 1_042 + k * 38);
    });
  numbers(pen, card, metal);
  playPill(pen, 1_236);
  pen.font = `700 18px ${plain}`;
  pen.fillStyle = metals[metal].glow;
  pen.fillText(
    `${metals[metal].word} card ${String(number[0])} of ${String(number[1])}`,
    middle,
    1_328,
  );
}
