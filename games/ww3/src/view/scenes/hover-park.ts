import {
  CapsuleGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
  Vector2,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { bowlAt, rider } from "../../world/regulars.ts";
import { clay, glow } from "../clay.ts";
import { noiseGlsl } from "../noise-glsl.ts";
import { pick } from "../../world/pick.ts";

// The Hover Park on the Waterfront's east side: a smooth concrete bowl with a glowing lip, a ramp and a rail beside it, and three riders
// on hoverboards carving round the bowl, rising up its walls and dropping back in.

// When a game of H.O.V.E.R. was last on screen (seconds): the park's own riders clear the bowl for it.
export const bowlSession = { at: -9 };
export const bowlFree = (time: number): boolean => time - bowlSession.at > 0.5;

// The bowl's concrete: poured in slabs and worn shiny where they ride, a band of blue tiles under the lip, and a mural right round its
// outside, waves rolling under a striped sun.
function bowlPaint(): MeshStandardMaterial {
  const made = new MeshStandardMaterial({ roughness: 0.6, side: DoubleSide });
  made.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAt;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvAt = position;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\n${noiseGlsl}\nvarying vec3 vAt;`,
      )
      .replace(
        "#include <color_fragment>",
        `float far = length(vAt.xz);
         float way = atan(vAt.z, vAt.x);
         vec3 poured = vec3(0.4, 0.4, 0.42) * (0.78 + 0.3 * cloudy(vAt.xz * 1.3) + 0.12 * noiseOf(vAt.xz * 24.0));
         poured *= 1.0 - 0.35 * lineAt(way * 6.0, 6.2832 * 0.5, 0.03 * 6.0 / max(far, 0.6));
         // Where the boards have been.
         poured *= 1.0 - 0.22 * smoothstep(0.55, 0.8, noiseOf(vec2(way * 5.0, far * 3.0)));
         vec2 tile = vec2(way * 36.0, far * 6.0);
         vec3 tiles = mix(vec3(0.02, 0.2, 0.34), vec3(0.03, 0.42, 0.5), rnd(floor(tile + 0.5))) * (1.0 - 0.5 * max(lineAt(tile.x + 0.5, 1.0, 0.1), lineAt(tile.y + 0.5, 1.0, 0.1)));
         poured = mix(poured, tiles, band(far, 5.72, 0.32));
         float up = clamp(vAt.y / 1.9, 0.0, 1.0);
         float along = way * 6.0;
         vec3 mural = mix(vec3(1.0, 0.34, 0.2), vec3(0.42, 0.1, 0.45), up);
         float sunny = length(vec2((fract(way * 0.7958) - 0.5) * 7.9, vAt.y - 0.75));
         mural = mix(mural, vec3(1.0, 0.72, 0.16), under(sunny, 0.85) * (1.0 - step(0.62, fract(vAt.y * 4.2)) * step(vAt.y, 0.95)));
         mural = mix(mural, vec3(0.02, 0.45, 0.5), under(vAt.y, 0.68 + 0.16 * sin(along * 1.5) + 0.05 * sin(along * 4.0)));
         mural = mix(mural, vec3(0.9, 0.92, 0.88), band(vAt.y, 0.68 + 0.16 * sin(along * 1.5) + 0.05 * sin(along * 4.0), 0.06));
         mural = mix(mural, vec3(0.02, 0.17, 0.33), under(vAt.y, 0.36 + 0.13 * sin(along * 1.9 + 2.0)));
         mural *= 0.72 + 0.25 * cloudy(vec2(along * 2.0, vAt.y * 3.0));
         diffuseColor.rgb = mix(poured, mural, step(6.2, far));`,
      );
  };
  made.customProgramCacheKey = () => "bowl";
  return made;
}

export function createHoverPark(): {
  readonly group: Group;
  update(time: number): void;
} {
  const group = new Group();
  const [x, z] = bowlAt;
  group.position.set(x, 0, z);
  // The bowl: a lathed dish standing on the ground, its walls curving up to a lip and down outside.
  const profile = [
    ...[0, 1, 2, 3, 4, 5, 6].map(
      (step) => new Vector2(0.01 + step, 0.05 + (step / 6) ** 2 * 1.9),
    ),
    new Vector2(6.5, 1.75),
    new Vector2(6.8, 0),
  ];
  const concrete = bowlPaint();
  const bowl = new Mesh(new LatheGeometry(profile, 48), concrete);
  bowl.receiveShadow = true;
  const lip = new Mesh(new TorusGeometry(6, 0.12, 8, 64), glow("#7ff0e0", 0.8));
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 1.97;
  const ramp = new Mesh(
    new RoundedBoxGeometry(3, 1.4, 4, 3, 0.3),
    clay("#7a7a88", { prints: 0.1 }),
  );
  ramp.position.set(8.4, 0.4, -2);
  ramp.rotation.x = -0.32;
  const rail = new Mesh(
    new CapsuleGeometry(0.07, 5, 4, 8),
    glow("#ff7ab0", 1.4),
  );
  rail.rotation.x = Math.PI / 2;
  rail.position.set(8.4, 0.9, 3.4);
  group.add(bowl, lip, ramp, rail);
  // The riders' boards; the riders themselves are drawn with everybody else (`townsfolk.ts`).
  const boards = [0, 1, 2].map((at) => {
    const board = new Mesh(
      new CapsuleGeometry(0.22, 0.8, 4, 10),
      glow(pick(["#7ff0e0", "#f2c74a", "#ff7ab0"], at), 1.2),
    );
    board.rotation.order = "YXZ";
    board.scale.z = 0.25;
    group.add(board);
    return board;
  });
  return {
    group,
    update(time) {
      const free = bowlFree(time);
      boards.forEach((board, at) => {
        const on = rider(at, time);
        board.visible = free;
        board.position.set(on.x - x, on.y - 0.06, on.z - z);
        board.rotation.set(Math.PI / 2, on.yaw, on.lean);
      });
    },
  };
}
