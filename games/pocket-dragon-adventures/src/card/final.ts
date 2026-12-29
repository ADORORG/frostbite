import {
  mostPoints,
  partNames,
  type Parts,
  pointsOf,
  type Rank,
  rankOf,
} from "../page/grade.ts";
import { boardWords, partWords, rankWords } from "../script/board.ts";
import { cardWords } from "../script/cards.ts";
import { dragonOf } from "../view/dragons/catalog.ts";
import { creditLines } from "./credit.ts";
import type { CardFacts } from "./facts.ts";
import { fitted, heavy, named, plain, playPill } from "./front.ts";
import { type Pen, plate, plated } from "./metals.ts";
import { cardHigh, cardWide } from "./size.ts";
import { burst, ribbon } from "./ultimate.ts";

// The card for the final score: the rank, a letter as big as the dragon's head, cut in every colour and set in a crest; the dragon beside it;
// the points; and a bar for each of the five things they are made of.
const middle = cardWide / 2;
const skies: Readonly<Record<Rank, readonly string[]>> = {
  A: ["#fff4c0", "#ffc23a", "#e0562a", "#5a1440", "#0c0614"],
  B: ["#e0fbff", "#4ad0ff", "#2a6ae8", "#1c1a5a", "#080618"],
  C: ["#ffe4c0", "#ff9a4a", "#c23a2a", "#3a0c24", "#0c0610"],
  D: ["#e0ffd8", "#6ae08a", "#1a8a7a", "#0c2a4a", "#060a16"],
  E: ["#f0f4ff", "#a8b8e0", "#5a6aa8", "#22264a", "#080812"],
  S: ["#ffffff", "#ffd0f4", "#b45aff", "#3a1a8a", "#08051a"],
};
const barColours = ["#ff8a4a", "#5ae0ff", "#ffd24a", "#c89aff", "#ff6a9a"];

// The crest: a shield with eight sides, gold round a dark stone, and rays cut into it.
function crest(pen: Pen, x: number, y: number, r: number, rank: Rank): void {
  const sides = (size: number): void => {
    pen.beginPath();
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      pen.lineTo(x + Math.cos(a) * size, y + Math.sin(a) * size);
    }
    pen.closePath();
  };
  pen.save();
  pen.shadowBlur = 60;
  pen.shadowColor = "#ffd24a";
  pen.fillStyle = plated(pen, "gold", x - r, y - r, r * 2, r * 2);
  sides(r);
  pen.fill();
  pen.shadowBlur = 0;
  pen.fillStyle = plated(pen, "iris", x + r, y - r, -r * 2, r * 2);
  sides(r * 0.9);
  pen.fill();
  const deep = pen.createRadialGradient(x, y - r * 0.3, 10, x, y, r);
  deep.addColorStop(0, "#4a2a7a");
  deep.addColorStop(1, "#10061e");
  pen.fillStyle = deep;
  sides(r * 0.82);
  pen.fill();
  pen.clip();
  pen.globalCompositeOperation = "lighter";
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * Math.PI * 2;
    pen.fillStyle = k % 2 === 0 ? "rgb(255 210 120 / 0.14)" : "#00000000";
    pen.beginPath();
    pen.moveTo(x, y);
    pen.arc(x, y, r, a, a + Math.PI / 16);
    pen.closePath();
    pen.fill();
  }
  pen.restore();
  pen.save();
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = `900 ${String(Math.round(r * 1.28))}px ${heavy}`;
  pen.lineJoin = "round";
  pen.shadowBlur = 40;
  pen.shadowColor = "#ff9a3a";
  pen.lineWidth = r * 0.13;
  pen.strokeStyle = "#2a0c1a";
  pen.strokeText(rank, x, y + r * 0.06);
  pen.shadowBlur = 0;
  const shine = pen.createLinearGradient(x, y - r * 0.6, x, y + r * 0.6);
  ["#ffffff", "#fff0a8", "#ffb62a", "#ff6a1a", "#ffe9a0"].forEach((colour, k) =>
    shine.addColorStop(k / 4, colour),
  );
  pen.fillStyle = shine;
  pen.fillText(rank, x, y + r * 0.06);
  pen.restore();
}

function bars(pen: Pen, parts: Parts): void {
  partNames.forEach((name, k) => {
    const y = 1_030 + k * 38;
    const value = parts[k] ?? 0;
    pen.textAlign = "left";
    pen.fillStyle = "#ffe9c8";
    pen.font = `800 25px ${plain}`;
    pen.fillText(partWords[name], 96, y + 22);
    pen.fillStyle = "rgb(255 255 255 / 0.14)";
    plate(pen, 280, y + 2, 520, 24, 12);
    pen.fill();
    if (value > 0) {
      pen.save();
      const colour = barColours[k] ?? "#ffd24a";
      pen.shadowBlur = 18;
      pen.shadowColor = colour;
      const fill = pen.createLinearGradient(280, 0, 800, 0);
      fill.addColorStop(0, colour);
      fill.addColorStop(1, "#ffffff");
      pen.fillStyle = fill;
      plate(pen, 280, y + 2, Math.max(24, 5.2 * value), 24, 12);
      pen.fill();
      pen.restore();
    }
    pen.textAlign = "right";
    pen.fillStyle = "#ffffff";
    pen.font = `900 26px ${heavy}`;
    pen.fillText(String(value), 904, y + 23);
  });
  pen.textAlign = "center";
}

export function paintFinal(
  pen: Pen,
  card: CardFacts,
  parts: Parts,
  figure: CanvasImageSource | null,
): void {
  const points = pointsOf(parts);
  const rank = rankOf(points);
  burst(pen, skies[rank], 71 + rank.charCodeAt(0));
  if (figure !== null) {
    pen.save();
    pen.shadowBlur = 60;
    pen.shadowColor = "rgb(20 4 30 / 0.75)";
    pen.shadowOffsetY = 20;
    pen.drawImage(figure, 330, 190, 700, 700);
    pen.restore();
  }
  crest(pen, 262, 430, 186, rank);
  // Dark behind the words, so they are read.
  const foot = pen.createLinearGradient(0, 690, 0, 870);
  foot.addColorStop(0, "rgb(8 4 16 / 0)");
  foot.addColorStop(1, "rgb(8 4 16 / 0.94)");
  pen.fillStyle = foot;
  pen.fillRect(0, 690, cardWide, cardHigh - 690);
  const head = pen.createLinearGradient(0, 40, 0, 230);
  head.addColorStop(0, "rgb(8 4 16 / 0.85)");
  head.addColorStop(1, "rgb(8 4 16 / 0)");
  pen.fillStyle = head;
  pen.fillRect(0, 0, cardWide, 230);
  named(pen);
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  // (Its seal goes under the ribbon: `seal/plate.ts`.)
  ribbon(pen, rankWords[rank], 694, 360);
  pen.fillStyle = "#ffe9c8";
  fitted(
    pen,
    `${dragonOf(card.dragon).name}: ${cardWords.final}`.toUpperCase(),
    middle,
    862,
    cardWide - 200,
    34,
    heavy,
  );
  const shine = pen.createLinearGradient(200, 0, 800, 0);
  ["#ffe9a0", "#ff9ad0", "#9ae8ff", "#b8ffb0", "#ffe9a0"].forEach((colour, k) =>
    shine.addColorStop(k / 4, colour),
  );
  pen.save();
  pen.shadowBlur = 34;
  pen.shadowColor = "#ff7ad8";
  pen.fillStyle = shine;
  fitted(
    pen,
    points.toLocaleString("en-US"),
    middle,
    958,
    cardWide - 240,
    124,
    heavy,
  );
  pen.restore();
  pen.fillStyle = "#d8cfe0";
  pen.font = `700 24px ${plain}`;
  pen.fillText(
    boardWords.outOf.replace("10,000", mostPoints.toLocaleString("en-US")),
    middle,
    1_008,
  );
  bars(pen, parts);
  playPill(pen);
  creditLines(pen, card.dragon, middle, 1_338, plain);
  // Two frames, gold in every colour.
  pen.lineWidth = 34;
  pen.strokeStyle = plated(pen, "iris", 0, 0, cardWide, cardHigh);
  plate(pen, 17, 17, cardWide - 34, cardHigh - 34, 56);
  pen.stroke();
  pen.lineWidth = 9;
  pen.strokeStyle = plated(pen, "gold", cardWide, 0, -cardWide, cardHigh);
  plate(pen, 40, 40, cardWide - 80, cardHigh - 80, 38);
  pen.stroke();
}
