import { Group, Mesh, SphereGeometry, Vector3 } from "three";

import { smooth } from "../body/profile.ts";
import { createBolts } from "../fx/bolts.ts";
import { createDial } from "../fx/dial.ts";
import { createMotes } from "../fx/motes.ts";
import { solidLight } from "../fx/solid-light.ts";
import { noise } from "../palette.ts";
import { bornAt, lampAt } from "./sparky.ts";

// The storm Sparky is before he is anybody: sparks flung round and round, lightning leaping between them, a skin of light that heaves; all
// of it drawn in to a point, and then a burst of light, and there he is.
const arcs = 9;

export function createStorm(): {
  readonly group: Group;
  update(since: number | null): void;
} {
  const group = new Group();
  group.position.copy(lampAt).setY(lampAt.y + 0.02);
  const flung = createMotes({
    colours: ["#ffd25a", "#ff8a3d", "#fff3cf", "#ff86c4"],
    count: 260,
    flow: "orbit",
    high: 0,
    seed: 1_213,
    size: 0.05,
    wide: 0.4,
  });
  const thrown = createMotes({
    colours: ["#ffe9b0", "#ffb52e", "#ff86c4", "#8fe0ff"],
    count: 150,
    flow: "burst",
    high: 0.5,
    seed: 414,
    size: 0.07,
    wide: 1.3,
  });
  const lightning = createBolts(arcs, { edge: "#ffb84a", wide: 0.012 });
  const skin = new Mesh(
    new SphereGeometry(1, 32, 22),
    solidLight("#ffd25a", "#ff6f3d", 0, 0.9),
  );
  const flash = createDial(0.42, 33.1, ["#ffd98a", "#ff9ad0"]);
  const stand = new Group();
  stand.add(flash.mesh);
  group.add(flung.points, thrown.points, lightning.mesh, skin, stand);
  const random = noise(5_077);
  const from = new Vector3();
  const to = new Vector3();
  const anywhere = (into: Vector3, far: number): Vector3 =>
    into
      .set(random() - 0.5, random() - 0.5, random() - 0.5)
      .normalize()
      .multiplyScalar(far);
  let leapt = -1;
  return {
    group,
    update(since) {
      group.visible = since !== null && since < bornAt + 1.6;
      if (since === null || !group.visible) return;
      // Wild at first, then smaller and tighter and faster until it goes.
      const drawn = smooth(0.9, bornAt, since);
      const wide = 0.42 * (1 - drawn) + 0.05;
      const alive = since < bornAt;
      flung.points.scale.setScalar(wide / 0.4);
      flung.points.rotation.y = since * (3 + drawn * 16);
      flung.points.rotation.x = Math.sin(since * 3) * 0.6;
      flung.show(alive ? Math.min(1, 0.3 + since) : 0);
      skin.visible = alive;
      skin.scale.setScalar(
        wide *
          (0.45 + 0.12 * Math.sin(since * 23) + 0.08 * Math.sin(since * 41)),
      );
      const beat = Math.floor(since * 13);
      if (beat !== leapt) {
        leapt = beat;
        for (let k = 0; k < arcs; k += 1)
          lightning.set(
            k,
            anywhere(from, wide * 0.25),
            anywhere(to, wide * (1 + random() * 0.8)),
            alive && random() > 0.3 ? 1 : 0,
          );
      }
      const after = Math.max(0, since - bornAt);
      thrown.show(alive ? 0 : 1, Math.min(1, after / 1.5));
      flash.show(
        alive ? 0 : smooth(0, 0.35, after),
        alive ? 0 : 1.6 * (1 - smooth(0.2, 1.4, after)),
      );
      stand.rotation.x = Math.PI / 2 - 0.6;
      stand.scale.setScalar(0.4 + after * 0.9);
    },
  };
}
