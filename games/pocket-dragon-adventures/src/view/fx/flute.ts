import { Group, type Vector3 } from "three";

import { ticksPerSecond } from "../../rules/constants.ts";
import { momentOf, momentTicks } from "../../rules/moments.ts";
import type { PlayState } from "../../rules/types.ts";
import { ease } from "../beast/stance.ts";
import { fluteMiddles, loadTreasures } from "../treasures/load.ts";
import { fluteLight } from "../treasures/looks.ts";
import { halo } from "../world/relics.ts";

// The flute coming together, while its moment plays: its four pieces wheel in over the dragon's head, closing in as they turn, then line up
// end to end into one Dragon Flute that flares and hangs there turning, its writing alight.
export interface FluteMaking {
  readonly group: Group;
  update(state: PlayState, alpha: number, hero: Vector3): void;
}

const seconds = (momentTicks[3] ?? 75) / ticksPerSecond;

export function createFluteMaking(): FluteMaking {
  const group = new Group();
  group.name = "flute-making";
  const pieces = fluteMiddles.map(() => {
    const piece = new Group();
    group.add(piece);
    return piece;
  });
  void loadTreasures().then((treasures) =>
    (["Flute0", "Flute1", "Flute2", "Flute3"] as const).forEach((name, k) => {
      const shape = treasures.copy(name);
      shape.position.y -= fluteMiddles[k] ?? 0;
      pieces[k]?.add(shape);
    }),
  );
  const glow = halo("#ffcf6a");
  group.add(glow);
  group.visible = false;
  return {
    group,
    update(state, alpha, hero) {
      group.visible = momentOf(state) === "flute";
      if (!group.visible) return;
      const k = Math.min(
        1,
        (state.tick - state.momentAt + alpha) / ticksPerSecond / seconds,
      );
      const gather = ease(k / 0.45);
      const join = ease((k - 0.42) / 0.22);
      // Whole, it flares, and comes round slowly until the picture cuts to what is written along it.
      const flash = k < 0.62 ? 0 : Math.exp(-(k - 0.62) * 9);
      fluteLight.value = Math.max(0, Math.min(1, (k - 0.62) / 0.3));
      glow.scale.setScalar(0.7 + 1.5 * join + 2.4 * flash);
      glow.material.opacity = 0.25 + 0.2 * join + 0.55 * flash;
      group.position.set(hero.x, hero.y + 1.3, hero.z);
      group.rotation.y = 5 * ease(k / 0.75) + k * 0.8;
      pieces.forEach((piece, index) => {
        const round = (index * Math.PI) / 2 + k * 9;
        const reach = 0.55 * (1 - gather);
        // End to end along one line once joined: mouthpiece, body, stops, then the bell.
        const along = -((fluteMiddles[index] ?? 0) - 0.6) * join;
        piece.position.set(
          Math.cos(round) * reach * (1 - join) + along,
          Math.sin(k * 14 + index) * 0.05 * (1 - join),
          Math.sin(round) * reach * (1 - join),
        );
        piece.rotation.set(
          0,
          0,
          0.9 + (Math.PI / 2 - 0.9) * join + (1 - join) * k * 6,
        );
      });
    },
  };
}
