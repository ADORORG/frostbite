import { Vector3 } from "three";

import { beamPhase, waveReach } from "../../rules/defu.ts";
import { defuMoment, spillMoment } from "../../rules/moments.ts";
import type { Lair, PlayState } from "../../rules/types.ts";
import type { Hero } from "../hero.ts";
import { inEncore } from "../../encore.ts";
import { balconyAt, giantBeats } from "./giant-beats.ts";
import { carried } from "./rescue.ts";
import { defuActs, defuBeats, readsAt, seenAt } from "./cinema.ts";
import type { Defu, Mood } from "./defu.ts";

// Where Defu is and what she is doing on any frame: reading high in her tower and seeing the dragon has got away; on the balcony by her
// rocket, turned to the dragon, stamping, burning, giving orders; and, at the last, afraid, and carried off over the wall (`rescue.ts`).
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
  defu.group.visible =
    (lair.stage === 3 && !inEncore(state)) || (film && moment === defuMoment);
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
    (lair.spilled
      ? "carried"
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
    // Afraid; and then away, hung between two of her own dragons, kicking.
    defu.group.position.copy(carried(s, time, chest));
    const up = Math.max(0, s - giantBeats.taken);
    if (up > 0) {
      const kick = Math.exp(-up * 0.25);
      defu.group.rotation.y = 0.5 * Math.sin(up * 1.3) * kick;
      defu.group.rotation.z = 0.16 * Math.sin(up * 5.2) * kick;
      defu.group.rotation.x = 0.12 * Math.sin(up * 6.7 + 1) * kick;
    } else defu.group.rotation.set(0, 0.3, 0);
    defu.group.visible = !inEncore(state) && s < giantBeats.gone;
  } else defu.group.rotation.set(0, defu.group.rotation.y, 0);
}
