import { clock } from "../card/front.ts";
import { readPlate } from "../card/seal/plate.ts";
import { type Sealed, sealedAs } from "../card/seal/sealed.ts";
import { timeSaid } from "../card/seal/won.ts";
import { lettersOf } from "../card/seal/code.ts";
import { cardHigh, cardWide } from "../card/size.ts";
import { registerWords } from "../script/register.ts";
import { dragonOf } from "../view/dragons/catalog.ts";
import { element } from "./elements.ts";

// The check of a card, on the leaderboard: give it a saved picture, and it says what the seal under it says, whatever has been done to the rest of the
// picture. Where the picture is too worn to read, the code can be typed.
export function saidOf(card: Sealed, title: string): string {
  const { at, device, run } = card.won;
  const number = (value: number): string => value.toLocaleString("en-US");
  const stood = [
    ...(card.points > 0 ? [`final score ${number(card.points)}`] : []),
    `score ${number(card.score)}`,
    `time ${clock(card.seconds)}`,
    `shards ${number(card.shards)}`,
    `$DUN ${number(card.dun)}`,
  ]
    .join(", ")
    .replace(/^./u, (letter) => letter.toUpperCase());
  return `Real card: ${title}, won by ${dragonOf(card.dragon).name} on ${timeSaid(at)} UTC, on a ${device}. ${stood}. Player ${lettersOf(card.owner, 4)}, run ${lettersOf(run, 5)}, copy ${String(card.copy)}. ${registerWords.truth}`;
}

async function sealedOn(picture: Blob): Promise<Sealed | null> {
  const image = await createImageBitmap(picture);
  const canvas = document.createElement("canvas");
  canvas.width = cardWide;
  canvas.height = cardHigh;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (pen === null) return null;
  pen.imageSmoothingQuality = "high";
  // (It may come back from a friend smaller than it was sent.)
  pen.drawImage(image, 0, 0, cardWide, cardHigh);
  image.close();
  return readPlate(pen.getImageData(0, 0, cardWide, cardHigh));
}

export function attachCheck(titleOf: (id: string) => string): void {
  const ask = element("check-ask", "button");
  const file = element("check-file", "input");
  const code = element("check-code", "input");
  const said = element("check-said", "p");
  ask.textContent = registerWords.ask;
  code.setAttribute("aria-label", registerWords.code);
  const say = (words: string, real?: boolean): void => {
    said.hidden = false;
    said.textContent = words;
    if (real === undefined) delete said.dataset.real;
    else said.dataset.real = String(real);
  };
  const tell = (card: Sealed | null, otherwise: string): void => {
    code.hidden = card !== null;
    if (card === null) say(otherwise, false);
    else say(saidOf(card, titleOf(card.card)), true);
  };
  ask.addEventListener("click", () => file.click());
  file.addEventListener("change", () => {
    const picture = file.files?.[0];
    // (So that the same picture can be given again.)
    file.value = "";
    if (picture === undefined) return;
    say(registerWords.looking);
    void sealedOn(picture)
      .catch(() => null)
      .then((card) => tell(card, registerWords.broken));
  });
  code.addEventListener("change", () => {
    if (code.value.trim() !== "")
      tell(sealedAs(code.value), registerWords.none);
  });
}
