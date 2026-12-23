import { Group, Vector3 } from "three";

import { type CreationId, creations } from "../../rules/create.ts";
import { stepsOf } from "../../rules/moment.ts";
import type { PlayState } from "../../rules/types.ts";
import { hologram, type Made } from "./hologram.ts";
import { masterpiece } from "./masterpiece.ts";
import { groundAt } from "./meadow.ts";
import { relic } from "./relic.ts";
import { song } from "./song.ts";

// What the family makes and keeps, where each was made: Kai's tower of light over his bench, Zora's masterpiece on an easel in the meadow,
// Mama's song winding round where she stood by the tree, and Daddy's relic floating free over his desk. Each grows step by step with its
// moment, and once made it stays, alive with light.
export interface Creations {
  readonly group: Group;
  update(state: PlayState, time: number): void;
}

const placed = (at: { readonly x: number; readonly z: number }): Vector3 => {
  const [x, z] = [at.x / 1000, at.z / 1000];
  return new Vector3(x, z < 0 ? groundAt(x, z) : 0, z);
};

export const makers: Readonly<Record<CreationId, () => Made>> = {
  hologram,
  masterpiece,
  release: relic,
  song,
};

export function buildCreations(): Creations {
  const group = new Group();
  const shown = creations.map((creation) => {
    const made = makers[creation.id]();
    made.group.position.copy(placed(creation.at));
    group.add(made.group);
    // It grows smoothly from one step of the moment to the next.
    return { creation, grown: { value: 0 }, made };
  });
  let last = 0;
  return {
    group,
    update(state, time) {
      const dt = Math.max(0, Math.min(0.1, time - last));
      last = time;
      const moment = state.moment;
      for (const { creation, grown, made } of shown) {
        const done = state.made.includes(creation.hero);
        const goal = done
          ? 1
          : moment !== null && moment.kind === creation.id
            ? moment.step / Math.max(1, stepsOf(moment).length)
            : 0;
        grown.value =
          goal === 0
            ? 0
            : Math.min(goal, grown.value + Math.max(dt * 0.35, 0.002));
        made.show(grown.value, time);
      }
    },
  };
}
