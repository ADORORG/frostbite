// Writes the lines the ancestor tree grows along, for build.py: node --experimental-strip-types art/tree/limbs.mts > limbs.json
import { noise } from "../../src/view/palette.ts";
import { growTree } from "../../src/view/world/limbs.ts";
import { treeSeed } from "../../src/view/world/limbs.ts";

const { limbs } = growTree(noise(treeSeed));
process.stdout.write(
  JSON.stringify(
    limbs.map(({ points, thick, thins }) => ({
      points: points.map((p) => p.toArray()),
      thick,
      thins,
    })),
  ),
);
