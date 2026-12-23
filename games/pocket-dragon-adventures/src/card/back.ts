import { cardWords } from "../script/cards.ts";
import { cardHigh, cardWide } from "./size.ts";
import { type Pen, plate, plated } from "./metals.ts";

// The back of every card, the same for all: dragon scales in the dark, and a ring of old gold with an egg in it.
export function paintBack(pen: Pen): void {
  pen.fillStyle = "#12090f";
  pen.fillRect(0, 0, cardWide, cardHigh);
  const [step, high] = [74, 46];
  // From the foot up, so each row lies over the one below it.
  for (let row = Math.ceil(cardHigh / high) + 1; row >= -2; row -= 1)
    for (let k = -1; k * step < cardWide + step; k += 1) {
      const x = k * step + (row % 2 === 0 ? 0 : step / 2);
      const y = row * high;
      const near = Math.max(
        0,
        1 - Math.hypot(x - cardWide / 2, y - cardHigh / 2) / 760,
      );
      const scale = pen.createLinearGradient(x, y, x, y + 84);
      scale.addColorStop(
        0,
        `rgb(${String(Math.round(34 + 120 * near))} ${String(Math.round(16 + 34 * near))} ${String(Math.round(30 + 20 * near))})`,
      );
      scale.addColorStop(1, "#1a0c16");
      pen.fillStyle = scale;
      pen.beginPath();
      pen.moveTo(x - step / 2, y);
      pen.quadraticCurveTo(x - step / 2, y + 60, x, y + 84);
      pen.quadraticCurveTo(x + step / 2, y + 60, x + step / 2, y);
      pen.closePath();
      pen.fill();
      pen.strokeStyle = "rgb(255 190 110 / 0.16)";
      pen.lineWidth = 2;
      pen.stroke();
    }
  pen.lineWidth = 26;
  pen.strokeStyle = plated(pen, "gold", 0, 0, cardWide, cardHigh);
  plate(pen, 26, 26, cardWide - 52, cardHigh - 52, 52);
  pen.stroke();
  const [cx, cy] = [cardWide / 2, cardHigh / 2];
  pen.save();
  pen.shadowBlur = 70;
  pen.shadowColor = "#ff9a3a";
  pen.fillStyle = "#1d0d12";
  pen.beginPath();
  pen.arc(cx, cy, 262, 0, Math.PI * 2);
  pen.fill();
  pen.restore();
  pen.strokeStyle = plated(pen, "gold", cx - 262, cy - 262, 524, 524);
  pen.lineWidth = 20;
  pen.stroke();
  // The egg, and light coming out of its cracks.
  const shell = pen.createRadialGradient(cx - 40, cy - 70, 10, cx, cy, 190);
  shell.addColorStop(0, "#ffe9b8");
  shell.addColorStop(0.45, "#ff7a3a");
  shell.addColorStop(1, "#6a1030");
  pen.save();
  pen.shadowBlur = 60;
  pen.shadowColor = "#ff5a8a";
  pen.fillStyle = shell;
  pen.beginPath();
  pen.moveTo(cx, cy - 176);
  pen.bezierCurveTo(cx + 104, cy - 176, cx + 146, cy + 20, cx + 124, cy + 84);
  pen.bezierCurveTo(cx + 96, cy + 168, cx - 96, cy + 168, cx - 124, cy + 84);
  pen.bezierCurveTo(cx - 146, cy + 20, cx - 104, cy - 176, cx, cy - 176);
  pen.fill();
  pen.shadowBlur = 24;
  pen.shadowColor = "#7af0ff";
  pen.strokeStyle = "#d8fbff";
  pen.lineWidth = 9;
  pen.lineJoin = "round";
  pen.beginPath();
  for (const [k, [x, y]] of [
    [-126, 8],
    [-78, -30],
    [-44, 16],
    [2, -34],
    [38, 12],
    [84, -26],
    [126, 10],
  ].entries())
    if (k === 0) pen.moveTo(cx + (x ?? 0), cy + (y ?? 0));
    else pen.lineTo(cx + (x ?? 0), cy + (y ?? 0));
  pen.stroke();
  pen.restore();
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = plated(pen, "gold", 200, 1_120, 600, 90);
  pen.font = "900 62px 'Arial Black', Impact, system-ui, sans-serif";
  pen.fillText(cardWords.game[0].toUpperCase(), cx, 1_140);
  pen.font = "800 34px 'Arial Black', Impact, system-ui, sans-serif";
  pen.fillText(cardWords.game[2].toUpperCase(), cx, 1_200);
}
