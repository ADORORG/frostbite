import { Group, Mesh, Vector3 } from "three";

import {
  barkOf,
  leafLook,
  nature,
  shapesOf,
  swaying,
} from "../world/nature.ts";

// The great tree of the sky garden, grown in Blender: roots knotted together into a twisted trunk, light running up in the deep splits of
// its bark, and boughs hung with blossom that glows violet and rose and gold and lets its petals go.
export interface Tree {
  readonly group: Group;
  // The ends of its boughs, where petals fall from.
  readonly ends: readonly Vector3[];
}

export function buildTree(at: Vector3, amount: number): Tree {
  const group = new Group();
  group.position.copy(at);
  const wood = swaying(barkOf("GreatTree"), {
    tint: `
  totalEmissiveRadiance *= mix(vec3(0.62, 0.28, 1.0), vec3(0.18, 0.85, 1.0), 0.5 + 0.5 * sin(vOwn.y * 1.4 + vOwn.x)) * (0.30 + 1.9 * pow(max(0.5 + 0.5 * sin(vOwn.y * 1.8 - leafTime * 1.7), 0.0), 3.0));`,
  });
  const bloom = leafLook({
    sway: 0.03,
    tint: `
  float hue_ = 0.5 + 0.5 * sin(vOwn.x * 1.3 + 2.0 * sin(vOwn.z * 0.9 + vOwn.y));
  diffuseColor.rgb *= mix(vec3(0.74, 0.58, 1.12), mix(vec3(1.12, 0.62, 0.82), vec3(1.15, 0.98, 0.62), smoothstep(0.62, 0.95, hue_)), smoothstep(0.25, 0.6, hue_));
  totalEmissiveRadiance += diffuseColor.rgb * (0.20 + 0.06 * sin(leafTime * 1.3 + vOwn.x * 3.0));`,
  });
  void shapesOf("GreatTree").then((shapes) => {
    for (const [name, look] of [
      ["GreatTree", wood],
      ["GreatTreeLeaves", bloom],
    ] as const) {
      const shape = shapes.get(name);
      if (shape === undefined) continue;
      if (look === bloom)
        shape.setDrawRange(
          0,
          Math.round(
            ((shape.index?.count ?? 0) / 12) * Math.min(1, 0.4 + 0.6 * amount),
          ) * 12,
        );
      const part = new Mesh(shape, look);
      part.castShadow = true;
      part.receiveShadow = true;
      group.add(part);
    }
  });
  const ends = nature.ends.map(([x = 0, y = 0, z = 0]) =>
    new Vector3(x, y, z).add(at),
  );
  return { ends, group };
}
