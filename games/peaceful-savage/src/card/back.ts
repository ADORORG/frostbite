import { cardCopy } from "../script/cards.ts";
import { noise } from "../view/palette.ts";
import {
  cardHigh,
  cardWide,
  gilded,
  heavy,
  type Pen,
  plate,
  plated,
} from "./metals.ts";

// The back of every card, the same for all: the roof of the Savage house, scale over scale of plum and bronze; on it a great medallion of
// gold, and in the medallion the ancestor tree grown out of a keyhole of light.
function scales(pen: Pen): void {
  const roll = noise(97);
  const [wide, high] = [96, 74];
  for (let row = Math.ceil(cardHigh / high) + 1; row >= -1; row -= 1)
    for (let col = -1; col <= cardWide / wide + 1; col += 1) {
      const x = (col + (row % 2 === 0 ? 0 : 0.5)) * wide;
      const y = row * high;
      const tint = roll();
      const shade = pen.createLinearGradient(0, y, 0, y + high * 1.5);
      shade.addColorStop(0, tint > 0.6 ? "#2a1052" : "#3a1030");
      shade.addColorStop(1, tint > 0.3 ? "#7a3a5a" : "#8a4a2a");
      pen.fillStyle = shade;
      pen.strokeStyle = "rgb(226 160 80 / 0.55)";
      pen.lineWidth = 3;
      pen.beginPath();
      pen.moveTo(x - wide / 2, y);
      pen.lineTo(x - wide / 2, y + high * 0.7);
      pen.quadraticCurveTo(
        x - wide * 0.42,
        y + high * 1.36,
        x,
        y + high * 1.42,
      );
      pen.quadraticCurveTo(
        x + wide * 0.42,
        y + high * 1.36,
        x + wide / 2,
        y + high * 0.7,
      );
      pen.lineTo(x + wide / 2, y);
      pen.closePath();
      pen.fill();
      pen.stroke();
    }
}

function medallion(pen: Pen, x: number, y: number, r: number): void {
  const round = (size: number): void => {
    pen.beginPath();
    pen.arc(x, y, size, 0, Math.PI * 2);
  };
  pen.save();
  pen.shadowBlur = 80;
  pen.shadowColor = "#ffb03a";
  pen.fillStyle = plated(pen, "gold", x - r, y - r, r * 2, r * 2);
  round(r);
  pen.fill();
  pen.shadowBlur = 0;
  pen.fillStyle = plated(pen, "gold", x + r, y - r, -r * 2, r * 2);
  round(r * 0.9);
  pen.fill();
  const deep = pen.createRadialGradient(x, y, 20, x, y, r * 0.84);
  deep.addColorStop(0, "#ff9a2e");
  deep.addColorStop(0.35, "#8a2a5a");
  deep.addColorStop(1, "#170a36");
  pen.fillStyle = deep;
  round(r * 0.83);
  pen.fill();
  // A band of beads.
  for (let k = 0; k < 48; k += 1) {
    const a = (k / 48) * Math.PI * 2;
    pen.fillStyle = k % 4 === 0 ? "#3ad8c4" : "#fff0b0";
    pen.beginPath();
    pen.arc(
      x + Math.cos(a) * r * 0.955,
      y + Math.sin(a) * r * 0.955,
      k % 4 === 0 ? 8 : 5,
      0,
      Math.PI * 2,
    );
    pen.fill();
  }
  round(r * 0.82);
  pen.clip();
  const roll = noise(41);
  pen.lineCap = "round";
  pen.strokeStyle = plated(pen, "gold", x - r, y - r, r * 2, r * 2);
  pen.shadowBlur = 16;
  pen.shadowColor = "#ffc24a";
  const grow = (
    px: number,
    py: number,
    way: number,
    long: number,
    thick: number,
    left: number,
  ): void => {
    let [ax, ay, a] = [px, py, way];
    pen.lineWidth = thick;
    pen.beginPath();
    pen.moveTo(ax, ay);
    for (let k = 0; k < 5; k += 1) {
      a += (roll() - 0.5) * 0.26;
      ax += (Math.cos(a) * long) / 5;
      ay += (Math.sin(a) * long) / 5;
      pen.lineTo(ax, ay);
    }
    pen.stroke();
    if (left === 0) {
      pen.fillStyle = roll() > 0.4 ? "#ffd86a" : "#3ad8c4";
      pen.beginPath();
      pen.arc(ax, ay, 6 + roll() * 5, 0, Math.PI * 2);
      pen.fill();
      return;
    }
    for (const lean of [-0.5, 0.48])
      grow(ax, ay, a + lean, long * 0.78, thick * 0.66, left - 1);
  };
  for (const lean of [-0.8, 0, 0.8])
    grow(x, y - r * 0.02, -Math.PI / 2 + lean, r * 0.3, 15, 4);
  for (const lean of [-0.9, -0.3, 0.3, 0.9])
    grow(x, y + r * 0.42, Math.PI / 2 + lean, r * 0.2, 11, 2);
  // The keyhole.
  pen.shadowBlur = 60;
  pen.shadowColor = "#ffe08a";
  pen.fillStyle = "#fff6d0";
  pen.beginPath();
  pen.arc(x, y + r * 0.04, r * 0.125, 0, Math.PI * 2);
  pen.fill();
  pen.beginPath();
  pen.moveTo(x - r * 0.05, y + r * 0.1);
  pen.lineTo(x + r * 0.05, y + r * 0.1);
  pen.lineTo(x + r * 0.1, y + r * 0.45);
  pen.lineTo(x - r * 0.1, y + r * 0.45);
  pen.closePath();
  pen.fill();
  pen.restore();
}

export function paintBack(pen: Pen): void {
  scales(pen);
  const dim = pen.createRadialGradient(500, 610, 260, 500, 610, 900);
  dim.addColorStop(0, "rgb(8 2 20 / 0)");
  dim.addColorStop(1, "rgb(8 2 20 / 0.86)");
  pen.fillStyle = dim;
  pen.fillRect(0, 0, cardWide, cardHigh);
  medallion(pen, cardWide / 2, 610, 372);
  pen.lineWidth = 26;
  pen.strokeStyle = plated(pen, "gold", 0, 0, cardWide, cardHigh);
  plate(pen, 24, 24, cardWide - 48, cardHigh - 48, 50);
  pen.stroke();
  pen.lineWidth = 5;
  pen.strokeStyle = plated(pen, "iris", cardWide, 0, -cardWide, cardHigh);
  plate(pen, 52, 52, cardWide - 104, cardHigh - 104, 34);
  pen.stroke();
  pen.textAlign = "center";
  pen.save();
  pen.shadowBlur = 26;
  pen.shadowColor = "#ff9a2a";
  pen.fillStyle = gilded(pen, 1_176, 68);
  pen.font = `900 68px ${heavy}`;
  pen.fillText(cardCopy.game, cardWide / 2, 1_176);
  pen.fillStyle = gilded(pen, 1_234, 34);
  pen.font = `800 34px ${heavy}`;
  pen.fillText(cardCopy.name, cardWide / 2, 1_234);
  pen.restore();
}
