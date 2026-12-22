import { DoubleSide, Group, Mesh, Vector3 } from "three";

import { butterflyAt } from "../beast/antics.ts";
import { heroScale } from "../hero.ts";
import { bakedLook } from "../world/baked.ts";
import { nature, shapesOf, swaying } from "../world/nature.ts";

// A swallow-tailed butterfly of the Depths, modelled in Blender: scaled, veined wings that shine blue from inside, with eyes on them and a
// dark border of white dots; a furred body, clubbed feelers and folded legs. Its fore wings lead each beat and its hind wings follow; its
// body rises as they fall; and every so often it holds them out and glides.
export interface Flier {
  readonly group: Group;
  // Moves its wings: `seed` keeps two of them from beating together.
  beat(time: number, seed?: number): void;
}

export function butterflyModel(): Flier {
  const group = new Group();
  const body = new Group();
  group.add(body);
  const wings = swaying(
    bakedLook(nature.butterfly.wings, { side: DoubleSide }),
    {
      tint: "totalEmissiveRadiance *= diffuseColor.rgb * 1.5;",
    },
  );
  const [fore, hind] = [
    [new Group(), new Group()],
    [new Group(), new Group()],
  ] as const;
  for (const pair of [fore, hind]) {
    pair[1].scale.x = -1;
    body.add(...pair);
  }
  void shapesOf("butterfly").then((shapes) => {
    const [foreWing, hindWing, middle] = ["ForeWing", "HindWing", "Body"].map(
      (name) => shapes.get(name),
    );
    for (const side of [0, 1] as const) {
      fore[side].add(new Mesh(foreWing, wings));
      hind[side].add(new Mesh(hindWing, wings));
    }
    body.add(new Mesh(middle, bakedLook(nature.butterfly.body)));
    body.traverse((part) => {
      part.castShadow = part instanceof Mesh;
    });
  });
  return {
    beat(time, seed = 0) {
      const glide = Math.max(
        0,
        Math.min(1, 6 * Math.sin(time * 0.83 + seed * 2.1) - 4.6),
      );
      const turn = time * 41 + seed * 1.7;
      const wing = (late: number, far: number): number =>
        (0.34 + far * Math.sin(turn - late)) * (1 - glide) + 0.3 * glide;
      const [up, after] = [wing(0, 1.02), wing(0.55, 0.86)];
      fore[0].rotation.z = up;
      fore[1].rotation.z = -up;
      hind[0].rotation.z = after;
      hind[1].rotation.z = -after;
      body.position.y = -0.09 * Math.sin(turn - 0.35) * (1 - glide);
      body.rotation.x =
        -0.32 + 0.1 * Math.sin(turn + 0.8) * (1 - glide) + 0.2 * glide;
    },
    group,
  };
}

// The one the dragon chases in one of its idles, round the dragon's head on the same path its eyes follow.
export interface Butterfly {
  readonly group: Group;
  // Shows it at `t` (0 to 1) through the chase, round a dragon at `at` facing `yaw`; hides it when t is null.
  update(t: number | null, at: Vector3, yaw: number, time: number): void;
}

export function createButterfly(): Butterfly {
  const { beat, group } = butterflyModel();
  group.name = "butterfly";
  group.visible = false;
  const local = new Vector3();
  const next = new Vector3();
  const up = new Vector3(0, 1, 0);
  return {
    group,
    update(t, at, yaw, time) {
      group.visible = t !== null;
      if (t === null) return;
      butterflyAt(t, local)
        .multiplyScalar(heroScale)
        .applyAxisAngle(up, Math.PI - yaw);
      butterflyAt(Math.min(1, t + 0.012), next)
        .multiplyScalar(heroScale)
        .applyAxisAngle(up, Math.PI - yaw)
        .sub(local);
      // Never straight: it tumbles about its path.
      local.x += 0.03 * Math.sin(time * 5.3);
      local.y += 0.035 * Math.sin(time * 7.1);
      group.position.copy(at).add(local);
      group.rotation.set(
        0,
        Math.atan2(next.x, next.z),
        0.35 * Math.sin(time * 3.7),
      );
      beat(time);
      group.scale.setScalar(0.15 * heroScale);
    },
  };
}
