import { Vector3 } from "three";

import { beamPhase, waveReach } from "../../rules/defu.ts";
import { defuMoment, spillMoment } from "../../rules/moments.ts";
import type { Lair, PlayState } from "../../rules/types.ts";
import type { Hero } from "../hero.ts";
import { defuActs, defuBeats, readsAt, seenAt } from "./cinema.ts";
import { balconyAt } from "./climb-film.ts";
import type { Defu, Mood } from "./defu.ts";

// Where Defu is and what she is doing on any frame: reading high in her tower and seeing the dragon has got away; on the balcony by her
// rocket, turned to the dragon, stamping, burning, giving orders; and away over the wall at the last.
const chest = new Vector3();

export function direct(
  defu: Defu,
  draw: {
    readonly dt: number;
    readonly hero: Hero;
    readonly state: PlayState;
    readonly time: number;
  },
  lair: Lair,
  film: boolean,
  s: number,
): void {
  const { dt, hero, state, time } = draw;
  const { moment } = state;
  defu.group.visible = lair.stage === 3 || (film && moment === defuMoment);
  if (!defu.group.visible) return;
  const acts = film ? defuActs(state, s) : null;
  if (moment === defuMoment && film) {
    defu.group.position.copy(readsAt);
    defu.group.scale.setScalar(1);
    defu.group.rotation.y = 0;
    defu.update(
      time,
      dt,
      acts?.mood ?? "calm",
      acts?.speaking ?? false,
      s > defuBeats.see && s < defuBeats.command ? seenAt : undefined,
    );
    return;
  }
  defu.group.position.copy(balconyAt);
  defu.group.scale.setScalar(1.18);
  chest.copy(hero.at).setY(0.7);
  defu.group.rotation.y =
    Math.atan2(chest.x - balconyAt.x, chest.z - balconyAt.z) * 0.7;
  const wave = waveReach(lair, state.world);
  const phase = beamPhase(lair, state.world);
  const mood: Mood =
    acts?.mood ??
    (state.ended && lair.spilled
      ? "fleeing"
      : wave === 0
        ? "stamping"
        : phase === "burning"
          ? "raging"
          : phase !== null
            ? "commanding"
            : "calm");
  defu.update(
    time,
    dt,
    mood,
    acts?.speaking ?? false,
    moment === spillMoment && film ? undefined : chest,
  );
  if (moment === spillMoment) {
    // Off she goes, over the wall.
    const gone = Math.max(0, s - 12.2);
    defu.group.position.x -= gone * gone * 1.6;
    defu.group.position.y += gone * gone * 2.4;
    defu.group.position.z -= gone * gone * 2;
    defu.group.visible = gone < 2.6;
  }
}
