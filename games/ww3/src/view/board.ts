import { CapsuleGeometry, Group, Mesh, TorusGeometry } from "three";

import { standsAt } from "./chase.ts";
import { clay, glow } from "./clay.ts";
import type { Scene3 } from "./scene3.ts";

// The player's hoverboard in town: a rounded deck with a glowing ring under it, riding under their feet when they ride (K, or on the
// way somewhere by tap-to-walk), bobbing a little.

export function createBoard(): {
  readonly group: Group;
  update(now: Scene3, time: number): void;
} {
  const group = new Group();
  const deck = new Mesh(
    new CapsuleGeometry(0.28, 1.1, 6, 14),
    clay("#2a2a3a", { prints: 0.05 }),
  );
  deck.rotation.x = Math.PI / 2;
  deck.scale.y = 1;
  deck.scale.z = 0.22;
  const halo = new Mesh(
    new TorusGeometry(0.45, 0.06, 6, 28),
    glow("#7ff0e0", 2.2),
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.1;
  halo.scale.set(1, 1.9, 1);
  group.add(deck, halo);
  group.visible = false;
  return {
    group,
    update(now, time) {
      const walker = now.kind === "town" ? now.walker : undefined;
      group.visible = walker?.board === true;
      if (walker === undefined) return;
      const floor = standsAt(walker, 1.75);
      group.position.set(
        walker.x,
        floor + 0.16 + Math.sin(time * 4) * 0.03,
        walker.z,
      );
      group.rotation.y = walker.yaw;
    },
  };
}
