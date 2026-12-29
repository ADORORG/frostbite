import { homes, type Home } from "../rules/fighter-types.ts";
import { pick } from "./pick.ts";
import type { Solid } from "./solids.ts";
import {
  aroundCourt,
  court,
  frontAngle,
  frontOf,
  fronts,
  gymSigns,
} from "./town-map.ts";

// What is solid at each front: the body of a shop or gym behind its door, the walls of each home, the Hover Park's bowl, the practice
// rings, the shuttle. In a front's own space, as it is drawn: x across it, z out toward the middle of its court.

// How wide and deep a shop is, and how far behind the line of the fronts its face stands.
export const shop = { back: 0.2, deep: 7.4, wide: 7.6 } as const;

// Blocks as x, z, width, depth, height; rounds as x, z, across, height.
type Part =
  | readonly [number, number, number, number, number]
  | readonly [number, number, number, number];
const homeParts: Readonly<Record<Home, readonly Part[]>> = {
  badlands: [
    [0, -3.6, 6.2, 3],
    [-6, -5, 3, 1.1],
    [6.5, -2.5, 2, 0.8],
    [-2.5, -8, 4.2, 1.5],
    [4, -1, 0.7, 3],
    [-4.4, -2, 0.7, 3.7],
    [5.6, -5, 0.7, 2.5],
  ],
  exchange: [[0, -4.4, 6.8, 6.6, 28]],
  falls: [
    [0, -3.3, 7, 4.9, 4.4],
    [4.8, -4.2, 2.5, 7],
    [-9, -11, 9, 3, 11],
    [-3.7, 0.1, 2.8, 1.4, 1.1],
    [3.4, 0.6, 1.8, 1, 1.1],
  ],
  foundry: [
    [0, -3.4, 6.2, 5.2, 9],
    [4, -5, 1.1, 11],
  ],
  genesis: [[0, -2.6, 8.2, 2.7]],
  harbor: [[0, -5.2, 2.3, 7.8, 2.6]],
  hype: [[0, -2.7, 6, 3.8, 7]],
  isles: [
    [0, -3.8, 4, 2.6],
    [-4, -2, 0.4, 5],
    [4.4, -4.6, 0.4, 5],
  ],
  social: [
    [2.6, -3.4, 0.3, 3],
    [1.3, -1.1, 0.3, 3],
    [-1.3, -1.1, 0.3, 3],
    [-2.6, -3.4, 0.3, 3],
    [-1.3, -5.7, 0.3, 3],
    [1.3, -5.7, 0.3, 3],
    [-2.4, 1.1, 2.6, 0.5, 1.1],
  ],
  strip: [
    [0, -2.5, 9, 3.4, 3],
    [5.6, 0.2, 0.4, 7],
  ],
  swamp: [[0, -4.2, 4, 4.4, 4]],
  undercity: [[3.4, -1, 1.8, 1, 1]],
  wilds: [
    [0, -3.6, 5.6, 4.1, 4],
    [4, -0.6, 2.6, 2.2],
    [-6, -6, 0.5, 4],
    [-4, -9, 0.5, 4],
    [6, -7, 0.5, 4],
    [3, -10, 0.5, 4],
    [-8, -2, 0.5, 4],
    [-2.6, 1.2, 0.7, 0.8],
  ],
};

export function frontSolids(): Solid[] {
  return fronts.flatMap((front, at): Solid[] => {
    const angle = frontAngle(at);
    const turn = Math.atan2(-Math.cos(angle), -Math.sin(angle));
    // From the front's own space, whose middle is at `radius` from the court's.
    const put = (part: Part, radius: number): Solid => {
      const [ox, oz] = aroundCourt(front.court, angle, radius);
      const [px, pz, wide] = part;
      const x = ox + px * Math.cos(turn) + pz * Math.sin(turn);
      const z = oz - px * Math.sin(turn) + pz * Math.cos(turn);
      return part.length === 4
        ? { r: wide / 2, top: part[3], x, z }
        : { d: part[3] / 2, top: part[4], turn, w: wide / 2, x, z };
    };
    if (front.kind === "home")
      return homeParts[pick(homes, front.which)].map((part) =>
        put(part, court.face),
      );
    if (front.kind === "store" || front.kind === "gym") {
      // The Dance Studio's front is all glass; it is as solid as the rest.
      const high = front.kind === "gym" && front.which === gymSigns.length - 1;
      return [
        put(
          [0, -shop.back - shop.deep / 2, shop.wide, shop.deep, high ? 7 : 8],
          court.face,
        ),
      ];
    }
    if (front.kind === "shuttle")
      return [put([0, 0, 3.4, 10], court.face + 1.5)];
    if (front.kind === "trail" || front.kind === "metro")
      return [-1, 1].map((side) =>
        put([side * 2.1, -0.4, 1.1, 4.6], court.face),
      );
    if (at === frontOf("park", 2))
      return [put([0, 0, 13.2, 1.6], court.face + 11)];
    if (at === frontOf("park", 1))
      return [put([0, 0, 13, 1.6], court.face + 9)];
    return [];
  });
}
