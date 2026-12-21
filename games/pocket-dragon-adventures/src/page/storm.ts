// The title's storm, drawn on a canvas over the opening: real forked lightning (a jagged main bolt with branches, a white core in a blue
// glow, flickering) that strikes down at the title as it slams in and again after, lighting the sky; and, as the subtitle burns in, flame
// licking along its letters behind the burn and embers rising off it, glowing and drifting, long after. Page-only: it changes nothing in
// the run.
export interface Storm {
  // Draws the storm `t` seconds after the title came in.
  draw(t: number): void;
  clear(): void;
}

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  age: number;
  size: number;
}

// When each bolt strikes (seconds after the title), how long it flickers, and whether it is a big one aimed at the title.
const strikes: readonly { at: number; big: boolean }[] = [
  { at: 0.06, big: true },
  { at: 0.5, big: false },
  { at: 1.08, big: true },
  { at: 1.9, big: false },
  { at: 2.55, big: false },
];
const strikeSeconds = 0.32;
// The subtitle burns in from here, over this long (matching `opening-burn` in the stylesheet).
export const burnFrom = 1.5;
export const burnSeconds = 1.3;

// A seeded number for each strike, so its bolt keeps its shape while it flickers.
function seeded(seed: number): () => number {
  let value = Math.trunc(seed * 9_973) + 17;
  return () => {
    value = (Math.imul(value, 1_103_515_245) + 12_345) >>> 0;
    return (value >>> 8) / 16_777_216;
  };
}

function bolt(
  pen: CanvasRenderingContext2D,
  random: () => number,
  from: readonly [number, number],
  to: readonly [number, number],
  width: number,
  depth: number,
): void {
  const points: [number, number][] = [[from[0], from[1]]];
  const steps = 14;
  const span = Math.hypot(to[0] - from[0], to[1] - from[1]);
  for (let i = 1; i < steps; i += 1) {
    const k = i / steps;
    points.push([
      from[0] + (to[0] - from[0]) * k + (random() - 0.5) * span * 0.16,
      from[1] + (to[1] - from[1]) * k + (random() - 0.5) * span * 0.04,
    ]);
  }
  points.push([to[0], to[1]]);
  for (const [line, colour, blur] of [
    [width * 5, "rgb(120 170 255 / 0.25)", width * 10],
    [width * 2.2, "rgb(190 220 255 / 0.6)", width * 4],
    [width, "#ffffff", 0],
  ] as const) {
    pen.lineWidth = line;
    pen.strokeStyle = colour;
    pen.shadowColor = "#9fc8ff";
    pen.shadowBlur = blur;
    pen.beginPath();
    points.forEach(([x, y], i) =>
      i === 0 ? pen.moveTo(x, y) : pen.lineTo(x, y),
    );
    pen.stroke();
  }
  if (depth <= 0) return;
  for (let b = 0; b < 3; b += 1) {
    const start = points[3 + Math.floor(random() * (steps - 6))];
    if (start === undefined) continue;
    const reach = span * (0.18 + random() * 0.22);
    const angle = Math.PI / 2 + (random() - 0.5) * 1.6;
    bolt(
      pen,
      random,
      start,
      [start[0] + Math.cos(angle) * reach, start[1] + Math.sin(angle) * reach],
      width * 0.5,
      depth - 1,
    );
  }
}

export function createStorm(
  canvas: HTMLCanvasElement,
  title: HTMLElement,
  subtitle: HTMLElement,
): Storm {
  const pen = canvas.getContext("2d");
  const embers: Ember[] = [];
  let last = Number.NaN;
  const fit = (): void => {
    const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  };
  const boxOf = (element: HTMLElement) => {
    const outer = canvas.getBoundingClientRect();
    const inner = element.getBoundingClientRect();
    const sx = canvas.width / Math.max(1, outer.width);
    const sy = canvas.height / Math.max(1, outer.height);
    return {
      bottom: (inner.bottom - outer.top) * sy,
      left: (inner.left - outer.left) * sx,
      right: (inner.right - outer.left) * sx,
      top: (inner.top - outer.top) * sy,
    };
  };
  return {
    clear() {
      embers.length = 0;
      last = Number.NaN;
      pen?.clearRect(0, 0, canvas.width, canvas.height);
    },
    draw(t) {
      if (pen === null) return;
      fit();
      const dt = Number.isNaN(last) ? 0 : Math.max(0, Math.min(0.1, t - last));
      last = t;
      pen.clearRect(0, 0, canvas.width, canvas.height);
      pen.save();
      pen.globalCompositeOperation = "lighter";
      pen.lineCap = "round";
      pen.lineJoin = "round";
      const words = boxOf(title);
      const under = boxOf(subtitle);
      // The lightning.
      strikes.forEach((strike, index) => {
        const into = t - strike.at;
        if (into < 0 || into > strikeSeconds) return;
        const flicker = [1, 0.2, 0.9, 0.35, 0.7][Math.floor(into / 0.065)] ?? 0;
        const random = seeded(index + 1);
        const x = strike.big
          ? words.left + (words.right - words.left) * (0.3 + random() * 0.4)
          : canvas.width * (0.1 + random() * 0.8);
        const end: [number, number] = [
          x + (random() - 0.5) * canvas.width * 0.08,
          strike.big
            ? words.top + (words.bottom - words.top) * 0.4
            : canvas.height * (0.35 + random() * 0.3),
        ];
        pen.globalAlpha = flicker;
        pen.fillStyle = `rgb(170 200 255 / ${String(strike.big ? 0.22 : 0.1)})`;
        pen.fillRect(0, 0, canvas.width, canvas.height);
        bolt(
          pen,
          random,
          [x + (random() - 0.5) * canvas.width * 0.2, 0],
          end,
          Math.max(1.5, canvas.width / 520),
          2,
        );
      });
      pen.globalAlpha = 1;
      pen.shadowBlur = 0;
      // The subtitle burning in: flame along the burn's edge, then low flames dying along the letters.
      const burn = (t - burnFrom) / burnSeconds;
      const width = under.right - under.left;
      const height = under.bottom - under.top;
      if (burn > 0 && burn < 1.6) {
        const edge = under.left + width * Math.min(1, burn);
        const strength = burn < 1 ? 1 : 1 - (burn - 1) / 0.6;
        for (let k = 0; k < 9; k += 1) {
          const fx =
            burn < 1
              ? edge - (k / 9) * width * 0.12
              : under.left + (k / 8) * width;
          const lick =
            height * (0.7 + 0.5 * Math.sin(t * 23 + k * 1.7)) * strength;
          const flame = pen.createRadialGradient(
            fx,
            under.bottom,
            0,
            fx,
            under.bottom - lick * 0.4,
            lick,
          );
          flame.addColorStop(0, "rgb(255 240 180 / 0.9)");
          flame.addColorStop(0.35, "rgb(255 140 30 / 0.6)");
          flame.addColorStop(1, "rgb(200 40 0 / 0)");
          pen.fillStyle = flame;
          pen.beginPath();
          pen.ellipse(
            fx,
            under.bottom - lick * 0.45,
            lick * 0.35,
            lick * 0.8,
            0,
            0,
            Math.PI * 2,
          );
          pen.fill();
        }
        // Embers thrown off the burn.
        for (let k = 0; k < 4; k += 1)
          embers.push({
            age: 0,
            life: 1 + Math.random() * 1.4,
            size: (1.2 + Math.random() * 2.2) * Math.max(1, canvas.width / 900),
            vx: (Math.random() - 0.5) * 40,
            vy: -(40 + Math.random() * 70),
            x:
              burn < 1
                ? edge - Math.random() * width * 0.1
                : under.left + Math.random() * width,
            y: under.top + Math.random() * height,
          });
      } else if (burn >= 1.6 && Math.random() < 0.5)
        embers.push({
          age: 0,
          life: 1.4 + Math.random(),
          size: (1 + Math.random() * 1.6) * Math.max(1, canvas.width / 900),
          vx: (Math.random() - 0.5) * 20,
          vy: -(25 + Math.random() * 40),
          x: under.left + Math.random() * width,
          y: under.top + Math.random() * height,
        });
      for (let i = embers.length - 1; i >= 0; i -= 1) {
        const ember = embers[i];
        if (ember === undefined) continue;
        ember.age += dt;
        if (ember.age > ember.life) {
          embers.splice(i, 1);
          continue;
        }
        ember.vx += Math.sin(t * 3 + i) * 12 * dt;
        ember.x += ember.vx * dt;
        ember.y += ember.vy * dt;
        const k = 1 - ember.age / ember.life;
        const glow = pen.createRadialGradient(
          ember.x,
          ember.y,
          0,
          ember.x,
          ember.y,
          ember.size * 3,
        );
        glow.addColorStop(
          0,
          `rgb(255 ${String(Math.round(160 + 80 * k))} 90 / ${String(k)})`,
        );
        glow.addColorStop(1, "rgb(255 80 10 / 0)");
        pen.fillStyle = glow;
        pen.fillRect(
          ember.x - ember.size * 3,
          ember.y - ember.size * 3,
          ember.size * 6,
          ember.size * 6,
        );
      }
      if (embers.length > 400) embers.splice(0, embers.length - 400);
      pen.restore();
    },
  };
}
