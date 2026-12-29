import { inlandAt, mountainAt, mountainFoot } from "./land.ts";
import { scatter } from "./scatter.ts";
import { avenueHalf, court, courts, type District, plaza } from "./town-map.ts";

// The buildings between and behind the districts' courts, that make a city of the town: streets of them, with alleys to walk between,
// glass towers behind Downtown, bright mid-rises on the Strip, low houses in pastel by the Waterfront, barns out by the Farmland, brick
// works and stacks in the Undercity, and none at all in the Parkland, which is woods. Where they stand is the same in every run.

export type Style = "barn" | "brick" | "glass" | "house" | "strip" | "works";
export interface Building {
  readonly d: number;
  readonly h: number;
  readonly style: Style;
  // How it is turned: its front looks this way (a yaw).
  readonly turn: number;
  readonly w: number;
  readonly x: number;
  readonly z: number;
  // From 0 to 1, for its colours.
  readonly own: number;
}

interface Look {
  readonly high: readonly [number, number];
  readonly share: number;
  readonly styles: readonly Style[];
  readonly wide: readonly [number, number];
}
const lookOf: Readonly<Record<District, Look>> = {
  downtown: {
    high: [16, 46],
    share: 1,
    styles: ["glass", "glass", "brick"],
    wide: [7, 9.4],
  },
  farmland: { high: [4.5, 6.5], share: 0.4, styles: ["barn"], wide: [7, 9.5] },
  parkland: { high: [0, 0], share: 0, styles: ["house"], wide: [1, 1] },
  strip: {
    high: [8, 20],
    share: 0.95,
    styles: ["strip", "strip", "glass"],
    wide: [7, 9.4],
  },
  undercity: {
    high: [7, 15],
    share: 0.9,
    styles: ["works", "brick"],
    wide: [7, 9.4],
  },
  waterfront: { high: [4.5, 9], share: 0.7, styles: ["house"], wide: [6, 8.5] },
};

const nearest = (x: number, z: number) =>
  courts.reduce((best, one) =>
    Math.hypot(x - one.x, z - one.z) < Math.hypot(x - best.x, z - best.z)
      ? one
      : best,
  );

// Whether a building so big can stand at a place: clear of the plaza, the avenues, every court and what stands round it, and the mountain.
function room(x: number, z: number, half: number): boolean {
  const out = Math.hypot(x, z);
  if (inlandAt(x, z) < half + 16) return false;
  if (out < plaza.edge + 3 + half) return false;
  if (Math.hypot(x - mountainAt.x, z - mountainAt.z) < mountainFoot + half + 2)
    return false;
  return courts.every((one) => {
    const far = Math.hypot(x - one.x, z - one.z);
    // Parks and pads reach further behind their courts than shops do.
    const wide = { farmland: 19, parkland: 26, waterfront: 20 };
    const behind = one.id in wide ? wide[one.id as keyof typeof wide] : 9.5;
    if (far < court.face + behind - 4 + half) return false;
    const along = x * Math.cos(one.angle) + z * Math.sin(one.angle);
    const side = Math.abs(-x * Math.sin(one.angle) + z * Math.cos(one.angle));
    return along < 0 || along > court.far || side > avenueHalf + 2.6 + half;
  });
}

function plan(): readonly Building[] {
  const out: Building[] = [];
  let n = 0;
  // Rings of lots, each ring's lots an even way apart, all facing in to town.
  for (const radius of [37, 48, 59, 70, 81, 92, 103]) {
    const lots = Math.floor((Math.PI * 2 * radius) / 11.4);
    for (let lot = 0; lot < lots; lot += 1) {
      n += 1;
      const angle = ((lot + (radius % 3) / 3) / lots) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const look = lookOf[nearest(x, z).id];
      if (scatter(n, 1) >= look.share) continue;
      const wide = (salt: number): number =>
        look.wide[0] + (look.wide[1] - look.wide[0]) * scatter(n, salt);
      const [w, d] = [wide(2), wide(3)];
      if (!room(x, z, Math.max(w, d) / 2)) continue;
      const high =
        look.high[0] + (look.high[1] - look.high[0]) * scatter(n, 4) ** 1.4;
      out.push({
        d,
        h: Math.round(high * 2) / 2,
        own: scatter(n, 5),
        style:
          look.styles[Math.floor(scatter(n, 6) * look.styles.length)] ??
          "house",
        turn: Math.atan2(-Math.cos(angle), -Math.sin(angle)),
        w,
        x,
        z,
      });
    }
  }
  return out;
}
export const buildings: readonly Building[] = plan();
