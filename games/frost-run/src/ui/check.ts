import { leads } from "../rules/leads.ts";
import { milestones } from "../rules/milestones.ts";
import { heroWords, words } from "../words.ts";
import { lettersOf } from "./seal/code.ts";
import { cardSize, readPlate } from "./seal/plate.ts";
import { type Entry, timeSaid } from "./seal/sealed.ts";

// The check of a card: give it a saved picture and it says what the seal under it says, whatever has been done to the rest of the picture.
export function saidOf(entry: Entry): string {
  const title =
    milestones.find(({ id }) => id === entry.card)?.name ?? entry.card;
  const lead = leads[entry.lead];
  const hero = lead === undefined ? "" : heroWords[lead.id].name;
  return [
    `Real card: ${title}, won by ${hero}`,
    `${words.roundOf(entry.round)}, ${String(entry.score)} pts`,
    `${timeSaid(entry.at)} UTC on a ${entry.device}`,
    `run ${lettersOf(entry.run, 5)}, copy ${String(entry.copy)}`,
  ].join(" · ");
}

export async function checkPicture(picture: Blob): Promise<string | null> {
  try {
    const image = await createImageBitmap(picture);
    const canvas = document.createElement("canvas");
    canvas.width = cardSize.wide;
    canvas.height = cardSize.high;
    const pen = canvas.getContext("2d", { willReadFrequently: true });
    if (pen === null) return null;
    // (It may come back from a friend smaller than it was sent.)
    pen.imageSmoothingQuality = "high";
    pen.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const entry = readPlate(
      pen.getImageData(0, 0, canvas.width, canvas.height),
    );
    return entry === null ? null : saidOf(entry);
  } catch {
    return null;
  }
}
