import type { Ink } from "./canvas.ts";

// TAPE-369's three little scenes, drawn small for the tape to smear (`vhs.ts`): the phantom runner, the ring clash and the static
// city, each on a synthwave grid under a striped sun.

const palette = {
  accent: "#ffd15c",
  grid: "#38f8ff",
  primary: "#38f8ff",
  secondary: "#ff3ea5",
  skyBot: "#290d3b",
  skyTop: "#120926",
  sun: "#ff3ea5",
} as const;

const stars = Array.from({ length: 48 }, (_, index) => ({
  size: index % 3 === 0 ? 2 : 1,
  twinkle: index * 0.7,
  x: ((index * 73) % 160) / 160,
  y: ((index * 41) % 62) / 120,
}));

const towers = Array.from({ length: 18 }, (_, index) => ({
  h: 18 + ((index * 19) % 34),
  lit: index * 17 + 5,
  w: 8 + (index % 4) * 3,
  x: index * 10,
}));

function backdrop(g: Ink, w: number, h: number, t: number): void {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, palette.skyTop);
  sky.addColorStop(0.58, palette.skyBot);
  sky.addColorStop(1, "#090710");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  for (const star of stars) {
    g.globalAlpha =
      (0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + star.twinkle))) * 0.7;
    g.fillStyle = palette.accent;
    g.fillRect(
      Math.floor(star.x * w),
      Math.floor(star.y * h),
      star.size,
      star.size,
    );
  }
  g.globalAlpha = 1;
  const horizon = Math.floor(h * 0.58);
  const radius = Math.max(10, Math.floor(Math.min(w, h) * 0.14));
  const sunX = Math.floor(w * 0.35);
  const sunY = horizon - Math.floor(h * 0.12);
  g.fillStyle = palette.sun;
  g.beginPath();
  g.arc(sunX, sunY, radius, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = palette.skyBot;
  for (let stripe = 1; stripe <= 5; stripe += 1)
    g.fillRect(
      sunX - radius,
      sunY + Math.floor((stripe * radius) / 6),
      radius * 2,
      Math.max(1, Math.floor(stripe * 0.7)),
    );
  g.fillStyle = "#08060f";
  g.fillRect(0, horizon, w, h - horizon);
  g.strokeStyle = palette.grid;
  g.lineWidth = 1;
  g.globalAlpha = 0.45;
  const scroll = (t * 28) % 14;
  for (let row = 0; row < 8; row += 1) {
    const y = Math.floor(
      horizon + ((row + scroll / 14) / 8) ** 1.75 * (h - horizon),
    );
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
  }
  for (let col = -8; col <= 8; col += 1) {
    g.beginPath();
    g.moveTo(w / 2 + col * 4, horizon);
    g.lineTo(w / 2 + col * 24, h);
    g.stroke();
  }
  g.globalAlpha = 1;
}

function runner(
  g: Ink,
  x: number,
  y: number,
  s: number,
  phase: number,
  ghost: boolean,
): void {
  const leg = Math.sin(phase) * 5 * s;
  const arm = Math.cos(phase) * 4 * s;
  const bob = Math.abs(Math.sin(phase)) * 2 * s;
  g.globalAlpha = ghost ? 0.42 : 1;
  const body = ghost ? palette.secondary : palette.primary;
  g.fillStyle = body;
  const headX = Math.round(x - 2 * s);
  const headY = Math.round(y - 16 * s - bob);
  g.fillRect(headX, headY, 4 * s, 4 * s);
  g.fillStyle = ghost ? palette.primary : palette.accent;
  g.fillRect(headX + s, headY + s, 2 * s, s);
  g.fillStyle = body;
  g.fillRect(Math.round(x - 2 * s), Math.round(y - 12 * s - bob), 4 * s, 7 * s);
  g.fillRect(
    Math.round(x - s),
    Math.round(y - 5 * s - bob),
    2 * s,
    Math.round(5 * s + leg),
  );
  g.fillRect(
    Math.round(x + s),
    Math.round(y - 5 * s - bob),
    2 * s,
    Math.round(5 * s - leg),
  );
  g.fillRect(
    Math.round(x - 3 * s),
    Math.round(y - 11 * s - bob),
    2 * s,
    Math.round(4 * s - arm),
  );
  g.fillRect(
    Math.round(x + 2 * s),
    Math.round(y - 11 * s - bob),
    2 * s,
    Math.round(4 * s + arm),
  );
  g.globalAlpha = 1;
}

export function scene(
  g: Ink,
  w: number,
  h: number,
  t: number,
  which: number,
): void {
  backdrop(g, w, h, t);
  const unit = Math.max(1, Math.floor(Math.min(w, h) / 72));
  if (which === 0) {
    const x = w * (0.25 + 0.5 * (0.5 + 0.35 * Math.sin(t * 0.9)));
    const y = Math.floor(h * 0.74);
    for (let echo = 3; echo >= 1; echo -= 1)
      runner(
        g,
        x - echo * 10 * unit,
        y + Math.sin(t * 9.5 - echo * 0.55) * 2 * unit,
        unit,
        t * 9.5 - echo * 0.55,
        true,
      );
    runner(g, x, y, unit, t * 9.5, false);
    return;
  }
  if (which === 1) {
    const y = Math.floor(h * 0.72);
    const left = w * 0.36 + Math.sin(t * 3.1) * 14 * unit;
    const right = w * 0.64 - Math.sin(t * 3.1) * 14 * unit;
    runner(g, left - 8 * unit, y, unit, t * 7.5 - 0.5, true);
    runner(g, right + 8 * unit, y, unit, t * 7.5 + Math.PI - 0.5, true);
    runner(g, left, y, unit, t * 7.5, false);
    runner(g, right, y, unit, t * 7.5 + Math.PI, false);
    const pulse = 3 + Math.sin(t * 18) * 3;
    const sx = Math.floor((left + right) / 2);
    const sy = y - 9 * unit;
    g.fillStyle = palette.accent;
    g.fillRect(Math.floor(sx - pulse), sy - 2, Math.ceil(pulse * 2), 4);
    g.fillRect(sx - 2, Math.floor(sy - pulse), 4, Math.ceil(pulse * 2));
    return;
  }
  const floor = Math.floor(h * 0.78);
  const span = w + 30 * unit;
  towers.forEach((tower, index) => {
    const x =
      Math.floor(
        (((tower.x * unit * 1.4 - t * 18 * unit) % span) + span) % span,
      ) -
      15 * unit;
    const height = Math.floor(tower.h * unit * 0.7);
    const width = Math.floor(tower.w * unit * 1.1);
    g.fillStyle = "#141024";
    g.fillRect(x, floor - height, width, height);
    g.fillStyle = index % 2 === 0 ? palette.primary : palette.secondary;
    g.globalAlpha = 0.55;
    for (let wy = floor - height + 4; wy < floor - 4; wy += 5)
      if ((wy + tower.lit) % 3 === 0)
        g.fillRect(x + 2, wy, Math.max(1, width - 4), 2);
    g.globalAlpha = 1;
  });
  const hx = w * (0.5 + Math.cos(t * 1.6) * 0.25);
  const hy = h * (0.46 + Math.sin(t * 2.8) * 0.08);
  g.fillStyle = palette.primary;
  g.fillRect(Math.floor(hx), Math.floor(hy), 12 * unit, 4 * unit);
  g.fillStyle = palette.accent;
  g.fillRect(
    Math.floor(hx + 2 * unit),
    Math.floor(hy + unit),
    4 * unit,
    2 * unit,
  );
}
