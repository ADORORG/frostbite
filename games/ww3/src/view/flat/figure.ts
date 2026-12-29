import type { Wrestler } from "../../roster/index.ts";

// A wrestler drawn flat, from the front, in their own colours: a head with their hair, a body, arms and legs that swing as they go, and
// a mark on the chest. Enough to tell who is who and what they are doing where the picture cannot be had in three dimensions.

export type Pose =
  "dance" | "down" | "held" | "sit" | "stand" | "strike" | "up" | "walk";

export interface Figure {
  readonly wrestler: Wrestler;
  readonly pose: Pose;
  // Which way they face across the screen (-1 left, 1 right).
  readonly way: number;
  // How tall, in dots; and where in the pose's movement they are (seconds).
  readonly tall: number;
  readonly time: number;
}

// Each arm (out from the shoulder, down) and each leg (out from the hip), as shares of their height.
interface Limbs {
  readonly arms: readonly [
    readonly [number, number],
    readonly [number, number],
  ];
  readonly legs: readonly [number, number];
}

export function limbsOf(pose: Pose, way: number, time: number): Limbs {
  const swing = Math.sin(time * 9);
  if (pose === "walk")
    return {
      arms: [
        [-0.13, 0.3 + swing * 0.05],
        [0.13, 0.3 - swing * 0.05],
      ],
      legs: [-0.06 + swing * 0.1, 0.06 - swing * 0.1],
    };
  if (pose === "strike") {
    const out: readonly [number, number] = [way * 0.36, 0.02];
    const back: readonly [number, number] = [-way * 0.14, 0.16];
    return { arms: way < 0 ? [out, back] : [back, out], legs: [-0.12, 0.12] };
  }
  if (pose === "up" || pose === "held")
    return {
      arms: [
        [-0.16, -0.3],
        [0.16, -0.3],
      ],
      legs: [-0.1, 0.1],
    };
  if (pose === "dance")
    return {
      arms: [
        [-0.24, 0.1 + swing * 0.28],
        [0.24, 0.1 - swing * 0.28],
      ],
      legs: [-0.1 + swing * 0.05, 0.1 + swing * 0.05],
    };
  const breath = Math.sin(time * 2) * 0.008;
  return {
    arms: [
      [-0.12, 0.31 + breath],
      [0.12, 0.31 + breath],
    ],
    legs: pose === "sit" ? [-0.22, 0.22] : [-0.07, 0.07],
  };
}

// Draws them standing on (x, y).
export function drawFigure(
  ink: CanvasRenderingContext2D,
  x: number,
  y: number,
  { pose, tall, time, way, wrestler }: Figure,
): void {
  const { colours, hair, hairColour, skin } = wrestler.look;
  const [main, second, accent] = colours;
  const { arms, legs } = limbsOf(pose, way, time);
  ink.save();
  ink.translate(x, y);
  ink.fillStyle = "rgba(0, 0, 0, 0.35)";
  ink.beginPath();
  ink.ellipse(0, 0, tall * 0.26, tall * 0.07, 0, 0, Math.PI * 2);
  ink.fill();
  // On their back: the same person, laid along the floor.
  if (pose === "down") {
    ink.translate(-way * tall * 0.4, -tall * 0.08);
    ink.rotate((way * Math.PI) / 2);
  }
  ink.scale(tall, tall);
  if (pose === "sit") ink.translate(0, 0.24);
  ink.lineCap = "round";
  const limb = (
    colour: string,
    wide: number,
    from: readonly [number, number],
    to: readonly [number, number],
  ): void => {
    ink.strokeStyle = colour;
    ink.lineWidth = wide;
    ink.beginPath();
    ink.moveTo(...from);
    ink.lineTo(...to);
    ink.stroke();
  };
  legs.forEach((out, side) => {
    const hip = side === 0 ? -0.055 : 0.055;
    const foot = pose === "sit" ? -0.26 : -0.03;
    limb(second, 0.095, [hip, -0.46], [hip + out, foot]);
    limb(accent, 0.1, [hip + out, foot], [hip + out + way * 0.03, foot]);
  });
  ink.fillStyle = main;
  ink.beginPath();
  ink.moveTo(-0.155, -0.79);
  ink.lineTo(0.155, -0.79);
  ink.lineTo(0.1, -0.44);
  ink.lineTo(-0.1, -0.44);
  ink.closePath();
  ink.fill();
  limb(accent, 0.035, [-0.095, -0.47], [0.095, -0.47]);
  arms.forEach(([out, down], side) => {
    const shoulder = side === 0 ? -0.155 : 0.155;
    limb(skin, 0.075, [shoulder, -0.765], [shoulder + out, -0.765 + down]);
  });
  ink.fillStyle = hairColour;
  if (hair !== "none") {
    ink.beginPath();
    ink.arc(0, -0.915, 0.105, 0, Math.PI * 2);
    ink.fill();
  }
  head(ink, -0.89, 0.088, wrestler, way);
  ink.restore();
}

// The front of a head, its middle at (0, y): skin, brow, eyes looking the way they face, and a mouth.
function head(
  ink: CanvasRenderingContext2D,
  y: number,
  size: number,
  { look }: Wrestler,
  way: number,
): void {
  ink.fillStyle = look.skin;
  ink.beginPath();
  ink.ellipse(0, y, size * 0.92, size * 1.05, 0, 0, Math.PI * 2);
  ink.fill();
  for (const side of [-1, 1]) {
    const x = side * size * 0.38 + way * size * 0.08;
    ink.fillStyle = "#fbf6ea";
    ink.beginPath();
    ink.ellipse(x, y - size * 0.1, size * 0.21, size * 0.14, 0, 0, Math.PI * 2);
    ink.fill();
    ink.fillStyle = "#1a1018";
    ink.beginPath();
    ink.arc(x + way * size * 0.07, y - size * 0.1, size * 0.1, 0, Math.PI * 2);
    ink.fill();
  }
  ink.strokeStyle = "rgba(40, 12, 16, 0.75)";
  ink.lineWidth = size * 0.1;
  ink.beginPath();
  ink.arc(
    way * size * 0.05,
    y + size * 0.24,
    size * 0.32,
    0.25,
    Math.PI - 0.25,
  );
  ink.stroke();
}

// A wrestler's face on a square of canvas, for the speaking box.
export function drawFace(into: HTMLCanvasElement, wrestler: Wrestler): void {
  const ink = into.getContext("2d");
  if (ink === null) return;
  const size = into.width;
  ink.save();
  ink.clearRect(0, 0, size, into.height);
  ink.fillStyle = wrestler.look.colours[0];
  ink.fillRect(0, 0, size, into.height);
  ink.scale(size, size);
  ink.translate(0.5, 0);
  ink.fillStyle = wrestler.look.hairColour;
  ink.beginPath();
  ink.arc(0, 0.47, 0.36, 0, Math.PI * 2);
  ink.fill();
  head(ink, 0.56, 0.3, wrestler, 0);
  ink.restore();
}
