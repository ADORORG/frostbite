import type { Look } from "../../roster/looks.ts";
import { ball, box, cone, pill, ring, tube } from "../shapes.ts";
import { alarmOf } from "./hat-alarm.ts";
import type { HeadPlan } from "./heads.ts";
import { type Kit, type Put, skullSpace } from "./kit.ts";
import { type Dress, shade } from "./palette.ts";

// What those who are not people wear on their heads, in the skull's space (a ball of radius 1, the face toward +z): caps, headbands, headsets,
// knits, horned helmets, crowns, and glasses set at the height of that kind's own eyes. (People's are made to measure: `real/hatter.ts`.)

const gold = "#f2c74a";

// Where a species' left eye sits in the skull's space, and how big it is there.
function eyeIn(plan: HeadPlan): {
  readonly at: readonly [number, number, number];
  readonly size: number;
} {
  const [cx, cy, cz] = plan.crown.centre;
  const [rx, ry, rz] = plan.crown.radii;
  const [sx, sy, sz] = plan.eyes.shift;
  return {
    at: [
      (0.031 + sx - cx) / rx,
      (0.075 + sy - cy) / ry,
      (0.075 + sz - cz) / rz,
    ],
    size: (0.0118 * plan.eyes.size) / rz,
  };
}

// Two lenses in front of the eyes on a bridge, with arms back to the ears: dark shades, or square blocky frames.
function lenses(
  put: Put,
  eye: ReturnType<typeof eyeIn>,
  kind: "shades" | "noggles",
  frame: string,
): void {
  const [x, y, z] = eye.at;
  const front = z + eye.size * 1.35;
  const r = eye.size * 1.45;
  for (const side of [1, -1]) {
    if (kind === "noggles") {
      put(
        box(),
        { colour: frame },
        { at: [side * x, y, front], size: [r * 2.4, r * 2, 0.08] },
      );
      put(
        box(),
        { colour: "#ffffff" },
        {
          at: [side * x - r * 0.3, y, front + 0.05],
          size: [r * 0.9, r * 1.5, 0.03],
        },
      );
      put(
        box(),
        { colour: "#111111" },
        {
          at: [side * x + r * 0.45, y, front + 0.05],
          size: [r * 0.9, r * 1.5, 0.03],
        },
      );
    } else {
      put(
        ball(1),
        { colour: "#121018", metal: 0.9 },
        { at: [side * x, y, front - 0.02], size: [r * 1.15, r * 0.9, 0.1] },
      );
      put(
        ring(),
        { colour: frame, metal: 0.8 },
        { at: [side * x, y, front], size: [r * 1.15, r * 0.92, r] },
      );
    }
    put(
      pill(),
      { colour: frame },
      {
        at: [side * (x + r * 1.1), y + 0.02, front - 0.45],
        size: [0.03, 0.22, 0.03],
        turn: [Math.PI / 2, 0, 0],
      },
    );
  }
  put(
    pill(),
    { colour: frame },
    {
      at: [0, y + r * 0.3, front],
      size: [0.035, x - r, 0.035],
      turn: [0, 0, Math.PI / 2],
    },
  );
}

function crown(put: Put): void {
  put(
    tube(),
    { colour: gold, metal: 1 },
    { at: [0, 1, -0.04], size: [0.78, 0.36, 0.78] },
  );
  for (let point = 0; point < 7; point += 1) {
    const a = (point / 7) * Math.PI * 2;
    const [x, z] = [Math.sin(a) * 0.78, Math.cos(a) * 0.78 - 0.04];
    put(
      cone(),
      { colour: gold, metal: 1 },
      { at: [x, 1.32, z], size: [0.1, 0.32, 0.1] },
    );
    put(
      ball(1),
      { colour: point % 2 === 0 ? "#e8304a" : "#4ad2ff", metal: 1, shine: 0.4 },
      { at: [x * 1.02, 1.05, z * 1.02], size: [0.07, 0.07, 0.07] },
    );
  }
}

export function gearOf(
  kit: Kit,
  plan: HeadPlan,
  gear: Look["gear"],
  dress: Dress,
): void {
  const put = kit.on(
    "head",
    skullSpace(kit.frame, plan.crown.centre, plan.crown.radii),
  );
  const { accent, dark, main, second } = dress;
  switch (gear) {
    case "shades":
    case "noggles":
      return lenses(
        put,
        eyeIn(plan),
        gear,
        gear === "noggles" ? "#d22209" : "#262626",
      );
    case "crown":
      return crown(put);
    case "cap":
      put(
        ball(2),
        { colour: main },
        { at: [0, 0.38, -0.02], size: [1.1, 0.78, 1.1] },
      );
      put(
        tube(),
        { colour: dark },
        { at: [0, 0.38, 0.72], size: [0.86, 0.06, 0.62], turn: [-0.12, 0, 0] },
      );
      return put(
        ball(1),
        { colour: gold, metal: 1 },
        { at: [0, 0.82, 0.86], size: [0.14, 0.14, 0.05] },
      );
    case "headband":
      return put(
        tube(),
        { colour: main },
        { at: [0, 0.4, 0], size: [1.07, 0.2, 1.07] },
      );
    case "headset":
      put(
        pill(),
        { colour: dark },
        {
          at: [0, 0.95, -0.05],
          size: [0.06, 0.95, 0.06],
          turn: [0, 0, Math.PI / 2],
        },
      );
      for (const side of [1, -1])
        put(
          tube(),
          { colour: dark },
          {
            at: [side * 1.02, 0, -0.05],
            size: [0.32, 0.14, 0.32],
            turn: [0, 0, Math.PI / 2],
          },
        );
      put(
        pill(),
        { colour: dark },
        {
          at: [0.75, -0.6, 0.55],
          size: [0.03, 0.32, 0.03],
          turn: [0.9, 0, 0.6],
        },
      );
      return put(
        ball(1),
        { colour: accent, shine: 0.6 },
        { at: [0.42, -0.85, 0.95], size: [0.09, 0.09, 0.09] },
      );
    case "knit":
    case "beanie": {
      const wool = gear === "knit" ? second : accent;
      put(
        ball(2),
        { colour: wool },
        { at: [0, 0.4, -0.04], size: [1.12, 0.88, 1.12] },
      );
      put(
        tube(),
        { colour: shade(wool, 0.8) },
        { at: [0, 0.14, 0], size: [1.12, 0.22, 1.12] },
      );
      if (gear === "beanie")
        put(
          ball(1),
          { colour: "#cfcac0" },
          { at: [0, 1.28, 0], size: [0.3, 0.3, 0.3] },
        );
      return;
    }
    case "viking":
      put(
        ball(2),
        { colour: main, metal: 0.45 },
        { at: [0, 0.22, -0.04], size: [1.16, 1.06, 1.16] },
      );
      for (const side of [1, -1])
        put(
          cone(),
          { colour: "#cabda0" },
          {
            at: [side * 1.15, 0.65, 0],
            size: [0.2, 0.8, 0.2],
            turn: [0, 0, -side * 0.9],
          },
        );
      return;
    case "alarm":
      return alarmOf(put, main);
    default:
      return;
  }
}
