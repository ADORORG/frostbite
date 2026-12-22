import defu from "./data/defu-face.json" with { type: "json" };
import elder from "./data/elder-face.json" with { type: "json" };
import glitchy from "./data/glitchy-face.json" with { type: "json" };

// Those who speak besides the player's own dragon: what they are called, their three syllables, what is heard as they begin, and their
// faces, as the bubble shows them: pictures of their own models in the game.
export const speakers = {
  defu: {
    begins: "defu",
    face: defu.face,
    name: "Defu",
    voice: ["defuA", "defuC", "defuB"],
  },
  elder: {
    begins: "elder",
    face: elder.face,
    name: "The Ancient One",
    voice: ["elderA", "elderC", "elderB"],
  },
  glitchy: {
    begins: "glitch",
    face: glitchy.face,
    name: "Glitchy",
    voice: ["glitchA", "glitchC", "glitchB"],
  },
} as const;

const pictures = new Map<string, HTMLImageElement>();

export function drawFace(
  pen: CanvasRenderingContext2D,
  size: number,
  who: keyof typeof speakers,
): void {
  const { face: source } = speakers[who];
  const face = pictures.get(who) ?? new Image();
  pictures.set(who, face);
  const draw = (): void => pen.drawImage(face, 0, 0, size, size);
  if (face.src === "") {
    face.addEventListener("load", draw, { once: true });
    face.src = source;
  } else if (face.complete) draw();
}
