import { DoubleSide, MeshStandardMaterial } from "three";

import type { Look } from "../../roster/looks.ts";
import { lettering, paintedTexture } from "../canvas.ts";

// A wrestler's emblem, an original glyph in a ring of their colours (never anyone's logo): painted once a look, printed on the chest
// of a top that takes a print, and set in the face of their medallion when they have one.
const emblems = new Map<string, MeshStandardMaterial | null>();

export function emblemMaterial(look: Look): MeshStandardMaterial | null {
  const key = `${look.mark}|${look.colours.join("")}`;
  const known = emblems.get(key);
  if (known !== undefined) return known;
  const [, second, accent] = look.colours;
  const texture = paintedTexture(128, 128, (ink, width, height) => {
    ink.fillStyle = second;
    ink.beginPath();
    ink.arc(width / 2, height / 2, width * 0.44, 0, Math.PI * 2);
    ink.fill();
    ink.lineWidth = 7;
    ink.strokeStyle = accent;
    ink.stroke();
    lettering(
      ink,
      look.mark,
      width / 2,
      height / 2 + 3,
      look.mark.length > 2 ? 40 : 60,
      accent,
    );
  });
  const material =
    texture === null
      ? null
      : new MeshStandardMaterial({
          alphaTest: 0.5,
          map: texture,
          side: DoubleSide,
          metalness: 0.35,
          roughness: 0.4,
        });
  emblems.set(key, material);
  return material;
}
