import type { IdleNow } from "../idling.ts";
import { layClip } from "./clips.ts";
import { createFlow } from "./flow.ts";
import { createLife } from "./life.ts";
import { createPlanted } from "./plant.ts";
import type { BeastRig } from "./rig.ts";

// A dragon at rest, put together: the official sitting idle and whatever plays over it are laid on the pose it is in, its own life goes on
// over them, the whole of it moves with follow-through, and its paws stay where the pose had them. It eases in as the dragon comes to
// rest and out again when it is off.
export interface IdlePlayer {
  // Call after the pose is put on the rig, every frame; `idle` null when it is not idling.
  apply(rig: BeastRig, idle: IdleNow | null, dt: number): void;
}

// How quickly the follow-through comes in as it comes to rest, and lets go when it is off (shares a second).
const comes = 3;
const goes = 9;

export function createIdlePlayer(seed: number): IdlePlayer {
  const flow = createFlow();
  const life = createLife(seed);
  const planted = createPlanted();
  let amount = 0;
  let playing: BeastRig | null = null;
  return {
    apply(rig, idle, dt) {
      if (playing !== rig) flow.rest();
      playing = rig;
      amount = Math.max(
        0,
        Math.min(1, amount + (idle === null ? -goes : comes) * dt),
      );
      if (idle !== null) {
        layClip(rig, "Sit_Idle", idle.base, idle.weight);
        if (idle.over !== null)
          layClip(
            rig,
            idle.over.name,
            idle.over.time,
            idle.over.weight * idle.weight,
          );
      }
      const doing = idle?.antic?.weight ?? 0;
      const over = (idle?.over?.weight ?? 0) * (1 - doing);
      if (amount <= 0) {
        flow.rest();
        return;
      }
      rig.root.updateMatrixWorld(true);
      planted.note(rig);
      // While it plays something it keeps its mind on that: less of the drifting, none of the looking about.
      const busy = Math.max(doing, over);
      life.apply(rig, dt, amount * (1 - 0.6 * busy), 1 - busy, 1 - busy);
      flow.apply(rig, dt, amount);
      planted.hold(rig);
    },
  };
}
