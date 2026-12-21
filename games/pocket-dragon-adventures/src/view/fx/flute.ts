import { Group, type Vector3 } from "three";

import { ticksPerSecond } from "../../rules/constants.ts";
import { momentOf, momentTicks } from "../../rules/moments.ts";
import type { PlayState } from "../../rules/types.ts";
import { ease } from "../beast/stance.ts";
import { flutePiece } from "../world/relics.ts";

// The flute coming together, while its moment plays: its four pieces wheel in over the dragon's head, closing in as they turn, then line up
// end to end into one Dragon Flute that hangs there glowing and sinks into the dragon.
export interface FluteMaking {
  readonly group: Group;
  update(state: PlayState, alpha: number, hero: Vector3): void;
}

const seconds = (momentTicks[3] ?? 75) / ticksPerSecond;

export function createFluteMaking(): FluteMaking {
  const group = new Group();
  group.name = "flute-making";
  const pieces = [0, 1, 2, 3].map((index) => {
    const piece = flutePiece(index);
    group.add(piece);
    return piece;
  });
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
      const gather = ease(k / 0.55);
      const join = ease((k - 0.55) / 0.25);
      const sink = ease((k - 0.85) / 0.15);
      group.position.set(hero.x, hero.y + 1.35 - 0.8 * sink, hero.z);
      group.scale.setScalar(1.2 * (1 - 0.8 * sink));
      group.rotation.y = k * 5;
      pieces.forEach((piece, index) => {
        const round = (index * Math.PI) / 2 + k * 9;
        const reach = 0.55 * (1 - gather);
        // Lined up along one tilted line once joined: mouthpiece, body, stops, then the bell.
        const along = (index - 1.5) * 0.2 * join;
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
