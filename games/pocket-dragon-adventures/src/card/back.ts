import { cardWords } from "../script/cards.ts";
import baked from "./data/back.json" with { type: "json" };
import { type Pen, plate, plated } from "./metals.ts";
import { cardHigh, cardWide } from "./size.ts";

// The back of every card, the same for all: Defu's dragon heart medallion, the one she wears, hung on its gold chain over dragon scales, with
// the heart alight in its talons; a frame of gold; and the game's name. The medallion is the game's own model, filmed once, close.
let art: HTMLImageElement | null = null;
// The picture, once the browser has read it; asked for as soon as there may be cards.
export function backArt(): HTMLImageElement | null {
  if (art === null) {
    art = new Image();
    art.src = baked.back;
  }
  return art.complete && art.naturalWidth > 0 ? art : null;
}
// Told once it has been read, if it has not been yet.
export function whenBackRead(then: () => void): void {
  if (backArt() === null) art?.addEventListener("load", then, { once: true });
}

export function paintBack(pen: Pen, picture: CanvasImageSource | null): void {
  pen.fillStyle = "#0d1418";
  pen.fillRect(0, 0, cardWide, cardHigh);
  if (picture !== null) pen.drawImage(picture, 0, 0, cardWide, cardHigh);
  // Dark behind the name, so it is read.
  const foot = pen.createLinearGradient(0, 1_080, 0, cardHigh);
  foot.addColorStop(0, "rgb(6 4 12 / 0)");
  foot.addColorStop(0.5, "rgb(6 4 12 / 0.82)");
  foot.addColorStop(1, "rgb(6 4 12 / 0.95)");
  pen.fillStyle = foot;
  pen.fillRect(0, 1_080, cardWide, cardHigh - 1_080);
  pen.lineWidth = 26;
  pen.strokeStyle = plated(pen, "gold", 0, 0, cardWide, cardHigh);
  plate(pen, 26, 26, cardWide - 52, cardHigh - 52, 52);
  pen.stroke();
  pen.lineWidth = 5;
  pen.strokeStyle = plated(pen, "gold", cardWide, 0, -cardWide, cardHigh);
  plate(pen, 52, 52, cardWide - 104, cardHigh - 104, 34);
  pen.stroke();
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.save();
  pen.shadowBlur = 26;
  pen.shadowColor = "#ff7a2a";
  pen.fillStyle = plated(pen, "gold", 200, 1_190, 600, 110);
  pen.font = "900 74px 'Arial Black', Impact, system-ui, sans-serif";
  pen.fillText(cardWords.game[0].toUpperCase(), cardWide / 2, 1_222);
  pen.font = "800 38px 'Arial Black', Impact, system-ui, sans-serif";
  pen.fillText(cardWords.game[2].toUpperCase(), cardWide / 2, 1_290);
  pen.restore();
}
