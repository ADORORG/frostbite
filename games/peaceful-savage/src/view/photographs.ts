import type { HeroId } from "../rules/constants.ts";
import { type PhotoFind, photoFinds } from "../script/finds.ts";
import { sheetOf } from "./close-up/leaves.ts";
import { type Pen, scenes } from "./photo-scenes.ts";
import { hangPhoto } from "./world/photo-wall.ts";

// The family's photographs, taken of the family themselves: each of them filmed alone, as for a card, then set together before a painted
// place, with the light and the grain of an old print. They hang on the wall of the hall and are held up close from there.
export interface Photographs {
  // Takes every one and hangs it on the wall, resting between, so the page goes on answering.
  hang(rest: () => Promise<void>): Promise<void>;
  of(find: PhotoFind): HTMLCanvasElement | null;
}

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
