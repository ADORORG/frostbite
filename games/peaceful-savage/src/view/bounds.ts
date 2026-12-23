import { box } from "../rules/geometry.ts";
import { field, shell, ways } from "../rules/layout.ts";

// What the camera stays inside: the house's walls, and the hedge round the meadow (beyond it are the trees).
// What the camera may not look through: the walls, the field's edge, and the wall over each doorway (a body walks under an arch; the
// camera stays on the body's side of it).
const arches = [
  box(-3_100, 2_400, -2_900, 3_800),
  box(-3_100, 9_600, -2_900, 11_000),
  box(2_900, 2_400, 3_100, 3_800),
  box(2_900, 9_600, 3_100, 11_000),
  ...ways,
];
// What the camera keeps clear of: the walls, and the trunks of the ancestor tree and the swing's tree.
export const bounds = [...shell, ...field, ...arches];
export const trunks = [
  box(-750, 5_250, 750, 6_750),
  box(11_550, -7_350, 12_250, -6_650),
];
