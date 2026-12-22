import baked from "./data/defu-face.json" with { type: "json" };

// Defu's face, as the bubble shows it when it is she who speaks: a picture of her own model in the game.
let picture: HTMLImageElement | null = null;

export function drawDefu(pen: CanvasRenderingContext2D, size: number): void {
  picture ??= new Image();
  const face = picture;
  const draw = (): void => pen.drawImage(face, 0, 0, size, size);
  if (face.src === "") {
    face.addEventListener("load", draw, { once: true });
    face.src = baked.face;
  } else if (face.complete) draw();
}
