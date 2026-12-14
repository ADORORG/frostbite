import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  PlaneGeometry,
} from "three";

import { paintByUv, smooth } from "../dragon/paint.ts";
import { type Kit, solid, turned } from "./kit.ts";

// The Depths' great furniture: iron braziers on carved stone, and the rune stones with their glowing glyphs.
// The glyphs carved in a rune stone: rows of angular marks and circles, glowing.
function glyphPicture(
  size: number,
  seed: number,
): ReturnType<typeof paintByUv> {
  return paintByUv(
    size,
    size * 2,
    (u, v) => {
      const row = Math.floor(v * 7);
      const col = Math.floor(u * 3);
      const cu = (u * 3) % 1;
      const cv = (v * 7) % 1;
      const pick =
        Math.abs(Math.sin((row * 7 + col * 3 + seed) * 12.9898) * 43758.5) % 1;
      let ink: number;
      if (pick < 0.33)
        ink =
          1 -
          smooth(0.05, 0.09, Math.abs(Math.hypot(cu - 0.5, cv - 0.5) - 0.28));
      else if (pick < 0.66)
        ink = Math.max(
          1 - smooth(0.04, 0.08, Math.abs(cu - 0.5)),
          1 - smooth(0.04, 0.08, Math.abs(cv - cu)),
        );
      else
        ink = Math.max(
          1 - smooth(0.04, 0.08, Math.abs(cv - 0.25)),
          1 - smooth(0.04, 0.08, Math.abs(cu - 1 + cv)),
        );
      ink *=
        smooth(0.08, 0.15, cu) *
        smooth(0.08, 0.15, 1 - cu) *
        smooth(0.08, 0.15, cv) *
        smooth(0.08, 0.15, 1 - cv);
      const level = 0.04 + ink * 0.96;
      return [level, level, level];
    },
    false,
  );
}

export function brazier(kit: Kit): {
  readonly group: Group;
  readonly coals: Mesh;
} {
  const group = new Group();
  group.add(
    solid(
      [
        turned(
          [
            [0.001, 0],
            [0.32, 0],
            [0.32, 0.08],
            [0.2, 0.14],
            [0.16, 0.7],
            [0.22, 0.76],
            [0.001, 0.76],
          ],
          18,
        ),
      ],
      kit.stone,
    ),
  );
  group.add(
    solid(
      [
        turned(
          [
            [0.001, 0.74],
            [0.18, 0.74],
            [0.42, 0.9],
            [0.46, 1.06],
            [0.4, 1.06],
            [0.36, 0.95],
            [0.001, 0.86],
          ],
          20,
        ),
      ],
      kit.iron,
    ),
  );
  const coals = solid(
    [new CylinderGeometry(0.36, 0.3, 0.08, 16).translate(0, 0.96, 0)],
    kit.coals.clone(),
    false,
  );
  group.add(coals);
  return { coals, group };
}

export function runeStone(
  kit: Kit,
  seed: number,
): { readonly group: Group; readonly glyphs: Mesh } {
  const group = new Group();
  const slab = new BoxGeometry(0.62, 1.7, 0.32, 2, 4, 1).translate(0, 0.85, 0);
  const position = slab.getAttribute("position");
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i);
    const taper = 1 - (y / 1.7) * 0.18;
    position.setX(i, position.getX(i) * taper);
  }
  slab.computeVertexNormals();
  const cap = new BoxGeometry(0.7, 0.12, 0.38).translate(0, 1.76, 0);
  group.add(
    solid(
      [slab, cap, new BoxGeometry(0.8, 0.14, 0.5).translate(0, 0.07, 0)],
      kit.darkStone,
    ),
  );
  const material = kit.rune.clone();
  material.emissiveMap = glyphPicture(128, seed);
  material.map = material.emissiveMap;
  const glyphs = new Mesh(new PlaneGeometry(0.46, 1.2), material);
  glyphs.position.set(0, 0.88, 0.162);
  const back = glyphs.clone();
  back.rotation.y = Math.PI;
  back.position.z = -0.162;
  group.add(glyphs, back);
  return { glyphs, group };
}
