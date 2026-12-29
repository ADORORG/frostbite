import type { HeroId } from "../rules/constants.ts";
import type { Speaker } from "../script/speech.ts";

// The faces beside the words: each of the family filmed once, close, when they first speak, and Sparky drawn.
export interface Faces {
  show(face: HTMLCanvasElement, who: Speaker): void;
}

// What they are called at home.
export const names: Readonly<Record<Speaker, string>> = {
  ali: "Daddy",
  heerah: "Mama",
  kai: "Kai",
  sparky: "Sparky",
  zora: "Zora",
};

// Sparky has no portrait to film: he is drawn, a smiling light in three rings.
export function drawSparky(pen: CanvasRenderingContext2D, size: number): void {
  const c = size / 2;
  pen.clearRect(0, 0, size, size);
  const glow = pen.createRadialGradient(c, c, 0, c, c, c);
  glow.addColorStop(0, "#fff3c4");
  glow.addColorStop(0.35, "#ffc23d");
  glow.addColorStop(1, "rgba(70, 30, 110, 0)");
  pen.fillStyle = glow;
  pen.fillRect(0, 0, size, size);
  pen.strokeStyle = "#ffe19a";
  pen.lineWidth = size * 0.018;
  for (let k = 0; k < 3; k += 1) {
    const lean = (k * Math.PI) / 3 + 0.3;
    pen.beginPath();
    pen.ellipse(c, c, size * 0.44, size * 0.16, lean, 0, Math.PI * 2);
    pen.stroke();
    pen.fillStyle = "#fffbe8";
    pen.beginPath();
    pen.arc(
      c + Math.cos(lean) * size * 0.44,
      c + Math.sin(lean) * size * 0.44,
      size * 0.03,
      0,
      Math.PI * 2,
    );
    pen.fill();
  }
  const ball = pen.createRadialGradient(
    c * 0.88,
    c * 0.82,
    0,
    c,
    c,
    size * 0.24,
  );
  ball.addColorStop(0, "#fffbe0");
  ball.addColorStop(1, "#ffb52a");
  pen.fillStyle = ball;
  pen.beginPath();
  pen.arc(c, c, size * 0.225, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = "#3a1c08";
  for (const s of [-1, 1]) {
    pen.beginPath();
    pen.ellipse(
      c + s * size * 0.078,
      c - size * 0.03,
      size * 0.026,
      size * 0.042,
      0,
      0,
      Math.PI * 2,
    );
    pen.fill();
  }
  pen.strokeStyle = "#3a1c08";
  pen.lineCap = "round";
  pen.beginPath();
  pen.arc(c, c + size * 0.02, size * 0.095, 0.25, Math.PI - 0.25);
  pen.stroke();
}

export function createFaces(
  faceOf: (hero: HeroId) => HTMLCanvasElement | null,
): Faces {
  const filmed = new Map<HeroId, HTMLCanvasElement>();
  return {
    show(face, who) {
      const pen = face.getContext("2d");
      if (pen === null) return;
      if (who === "sparky") {
        drawSparky(pen, face.width);
        return;
      }
      const known = filmed.get(who) ?? faceOf(who);
      pen.clearRect(0, 0, face.width, face.height);
      if (known === null) return;
      filmed.set(who, known);
      pen.drawImage(known, 0, 0, face.width, face.height);
    },
  };
}
